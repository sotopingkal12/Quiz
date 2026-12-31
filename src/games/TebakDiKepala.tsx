import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  SkipForward,
  Smartphone,
  Undo2,
} from 'lucide-react';
import type { MiniGameProps, PlayerIndex, PromptCard } from '../types/game';
import { useSession } from '../state/sessionStore';
import { getFilteredWords } from '../data/packs';
import { soundEngine } from '../audio/soundEngine';
import {
  calibrateBaseline,
  requestMotionPermission,
  subscribeTilt,
  type SensorSource,
} from '../utils/sensors';
import {
  enterFullscreenLandscape,
  exitFullscreenAndUnlock,
  isFullscreenActive,
  isFullscreenSupported,
} from '../utils/fullscreen';
import {
  applyTebakAnswer,
  undoLastTebakAnswer,
  type TebakTurnState,
} from '../utils/tebakLogic';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { SensorTester } from '../components/SensorTester';
import { TactileButton } from '../components/TactileButton';

type Phase = 'SETUP' | 'HANDOFF' | 'CALIBRATE' | 'COUNTDOWN' | 'PLAYING' | 'TURN_DONE';
type TimerOption = 60 | 90 | 120 | 0; // 0 = Tanpa Timer

const TIMER_OPTIONS: readonly { value: TimerOption; label: string }[] = [
  { value: 60, label: '60 dtk' },
  { value: 90, label: '90 dtk' },
  { value: 120, label: '120 dtk' },
  { value: 0, label: 'Bebas' },
];

const INITIAL_TURN_STATE: TebakTurnState = {
  cardIndex: 0,
  turnCorrect: 0,
  turnSkip: 0,
  rawScores: [0, 0, 0],
  validActions: [0, 0, 0],
  highlights: [],
  lastEntry: null,
};

export const TebakDiKepala: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  selectedPackIds,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const { state, dispatch } = useSession();
  const invertTilt = state.settings.invertTilt;
  const customPacks = state.customPacks;

  const [phase, setPhase] = useState<Phase>('SETUP');
  const [timerSetting, setTimerSetting] = useState<TimerOption>(60);
  const [turnStep, setTurnStep] = useState<number>(0); // 0, 1, 2
  const [deck, setDeck] = useState<PromptCard[]>([]);
  const [turnState, setTurnState] = useState<TebakTurnState>(INITIAL_TURN_STATE);
  const [countdown, setCountdown] = useState<number>(3);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [baselineZ, setBaselineZ] = useState<number>(0);
  const [baselineBeta, setBaselineBeta] = useState<number>(0);
  const [sensorSource, setSensorSource] = useState<SensorSource>('none');
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<'BENAR' | 'LEWAT' | null>(null);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [fsHint, setFsHint] = useState<string | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const cardTiltRef = useRef<HTMLDivElement | null>(null);
  const gaugeMarkerRef = useRef<HTMLDivElement | null>(null);
  const tiltGlowLeftRef = useRef<HTMLDivElement | null>(null);
  const tiltGlowRightRef = useRef<HTMLDivElement | null>(null);
  const sensorActiveRef = useRef<boolean>(false);

  const guesserIdx = ((turnOffset + turnStep) % 3) as PlayerIndex;
  const guesser = players[guesserIdx];
  const currentCard = deck[turnState.cardIndex % Math.max(1, deck.length)];

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(isFullscreenActive());
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      // Restore portrait/exit fullscreen cleanly when leaving Tebak di Kepala
      exitFullscreenAndUnlock().catch(() => undefined);
    };
  }, []);

  const applyTiltVisuals = useCallback((normalized: number) => {
    const n = Math.max(-1, Math.min(1, normalized));
    if (cardTiltRef.current) {
      cardTiltRef.current.style.transform = `translate3d(${n * 18}px, ${Math.abs(n) * -4}px, 0) rotate(${n * 6}deg)`;
    }
    if (gaugeMarkerRef.current) {
      gaugeMarkerRef.current.style.transform = `translate3d(${n * 46}%, -50%, 0)`;
    }
    if (tiltGlowLeftRef.current) {
      tiltGlowLeftRef.current.style.opacity = n < -0.1 ? String(Math.min(1, (-n - 0.1) * 1.15)) : '0';
    }
    if (tiltGlowRightRef.current) {
      tiltGlowRightRef.current.style.opacity = n > 0.1 ? String(Math.min(1, (n - 0.1) * 1.15)) : '0';
    }
  }, []);

  const buildTurnDeck = useCallback(
    (pIdx: PlayerIndex): PromptCard[] => {
      const preferSD = ageAssistEnabled && players[pIdx].ageTier === 'SD';
      return getFilteredWords(selectedPackIds, difficultyFilter, customPacks, preferSD);
    },
    [ageAssistEnabled, players, selectedPackIds, difficultyFilter, customPacks]
  );

  const handleToggleFullscreen = async () => {
    soundEngine.play('tap');
    setFsHint(null);
    if (isFullscreenActive()) {
      await exitFullscreenAndUnlock();
      setIsFullscreen(false);
      return;
    }
    const res = await enterFullscreenLandscape();
    setIsFullscreen(res.fullscreen);
    if (!res.orientationLocked) {
      setFsHint('Putar HP ke posisi mendatar (lanskap) agar kata terlihat paling lebar di dahi.');
    }
  };

  const handleStart = async () => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    const perm = await requestMotionPermission();
    if (perm === 'denied') {
      setPermissionNotice(
        'Sensor belum aktif di perangkat ini — pakai tombol besar LEWAT / BENAR.'
      );
    } else if (perm === 'unsupported') {
      setPermissionNotice(
        'Perangkat tanpa sensor gerak — pakai tombol besar LEWAT / BENAR.'
      );
    } else {
      setPermissionNotice(null);
    }

    setTurnState(INITIAL_TURN_STATE);
    setTurnStep(0);
    setDeck(buildTurnDeck(turnOffset));
    setSensorActive(false);
    sensorActiveRef.current = false;
    setFsHint(null);
    setPhase('HANDOFF');
  };

  // 1-second "Siap di Dahi" baseline calibration (motion z + orientation beta fallback)
  useEffect(() => {
    if (phase !== 'CALIBRATE' || isPaused) return;
    let cancelled = false;
    const cal = calibrateBaseline(1000);
    cal.promise.then((res) => {
      if (cancelled) return;
      setBaselineZ(res.baselineZ);
      setBaselineBeta(res.baselineBeta);
      setSensorSource(res.source);
      setCountdown(3);
      setPhase('COUNTDOWN');
    });
    return () => {
      cancelled = true;
      cal.cancel();
    };
  }, [phase, isPaused]);

  // 3-2-1 countdown
  useEffect(() => {
    if (phase !== 'COUNTDOWN' || isPaused) return;
    if (countdown <= 0) {
      soundEngine.play('tick', { go: true });
      setTimeLeft(timerSetting);
      setPhase('PLAYING');
      return;
    }
    soundEngine.play('tick');
    const id = window.setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 900);
    return () => window.clearTimeout(id);
  }, [phase, countdown, isPaused, timerSetting]);

  // Turn timer with final-10-seconds audio + haptic escalation
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused || timerSetting === 0) return;
    if (timeLeft <= 0) {
      soundEngine.play('roundOver');
      exitFullscreenAndUnlock().catch(() => undefined);
      setPhase('TURN_DONE');
      return;
    }
    if (timeLeft <= 5) {
      soundEngine.play('tick');
    } else if (timeLeft === 10) {
      soundEngine.play('tick');
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, isPaused, timeLeft, timerSetting]);

  const handleAnswer = useCallback(
    (dir: 'BENAR' | 'LEWAT') => {
      if (phase !== 'PLAYING' || isPaused || !currentCard) return;
      soundEngine.unlockAudio();

      setFeedback(dir);
      applyTiltVisuals(dir === 'BENAR' ? 0.85 : -0.85);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        applyTiltVisuals(0);
      }, 280);

      soundEngine.play(dir === 'BENAR' ? 'correct' : 'skip');
      const label =
        dir === 'BENAR'
          ? `${guesser.name}: ${currentCard.display}`
          : `${guesser.name}: ${currentCard.display} (Lewat)`;

      setTurnState((prev) => applyTebakAnswer(prev, dir, guesserIdx, label));
    },
    [phase, isPaused, currentCard, guesserIdx, guesser.name, applyTiltVisuals]
  );

  const handleUndo = () => {
    if (!turnState.lastEntry) return;
    soundEngine.play('tap');
    setTurnState((prev) => undoLastTebakAnswer(prev));
  };

  // Live tilt sensor subscription with direct ref-driven 60Hz card & gauge feedback
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) return;
    sensorActiveRef.current = false;
    setSensorActive(false);

    const unsubscribe = subscribeTilt({
      baselineZ,
      baselineBeta,
      invertTilt,
      onSourceChange: (src) => {
        setSensorSource(src);
      },
      onSample: (_delta, meta) => {
        if (!sensorActiveRef.current) {
          sensorActiveRef.current = true;
          setSensorActive(true);
        }
        applyTiltVisuals(meta?.normalized ?? 0);
      },
      onTrigger: (dir) => {
        handleAnswer(dir);
      },
    });
    return () => {
      unsubscribe();
      applyTiltVisuals(0);
    };
  }, [phase, isPaused, baselineZ, baselineBeta, invertTilt, handleAnswer, applyTiltVisuals]);

  // Desktop keyboard fallback (ArrowLeft = LEWAT, ArrowRight = BENAR)
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleAnswer('LEWAT');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleAnswer('BENAR');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, isPaused, handleAnswer]);

  const handleFinishTurn = () => {
    soundEngine.play('tap');
    if (turnStep + 1 >= 3) {
      onRoundComplete({
        gameId: 'tebak_di_kepala',
        mode: 'COMPETITIVE',
        rawScores: turnState.rawScores,
        validActions: turnState.validActions,
        summary: `Putaran Tebak di Kepala selesai! Total ${
          turnState.rawScores[0] + turnState.rawScores[1] + turnState.rawScores[2]
        } kata tertebak.`,
        highlights: turnState.highlights,
      });
      return;
    }
    const nextStep = turnStep + 1;
    const nextGuesser = ((turnOffset + nextStep) % 3) as PlayerIndex;
    setTurnStep(nextStep);
    setDeck(buildTurnDeck(nextGuesser));
    setTurnState((prev) => ({
      ...prev,
      cardIndex: 0,
      turnCorrect: 0,
      turnSkip: 0,
      lastEntry: null,
    }));
    setPhase('HANDOFF');
  };

  if (phase === 'SETUP') {
    return (
      <div className="flex-1 flex flex-col justify-center gap-4 mb-pop-in">
        <div className="mb-surface p-4 sm:p-5 flex flex-col gap-4">
          {/* Header */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-14 h-14 rounded-2xl bg-[#0072B2] text-white flex items-center justify-center shadow-[inset_0_2px_0_rgba(255,255,255,0.25),0_4px_0_#005586]">
              <Smartphone className="w-8 h-8" />
            </div>
            <h1 className="mb-card-title text-[#1A2238]">Tebak di Kepala</h1>
            <p className="text-xs sm:text-sm font-semibold text-[#4A5568] max-w-sm">
              Tempel HP di dahi. Teman memberi petunjuk, kamu tinggal angguk atau dongak!
            </p>
          </div>

          {/* Crisp directional gesture legend */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#E69F00]/16 px-3 py-2.5 flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#E69F00] text-[#1A2238] flex items-center justify-center shrink-0 shadow-[0_2px_0_#B57D00]">
                <ArrowUp className="w-5 h-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-black text-[#1A2238]">Dongak</div>
                <div className="text-[11px] font-bold text-[#8A5F00]">LEWAT</div>
              </div>
            </div>
            <div className="rounded-2xl bg-[#009E73]/16 px-3 py-2.5 flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#009E73] text-[#1A2238] flex items-center justify-center shrink-0 shadow-[0_2px_0_#007354]">
                <ArrowDown className="w-5 h-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-black text-[#1A2238]">Angguk</div>
                <div className="text-[11px] font-bold text-[#005E44]">BENAR (+1)</div>
              </div>
            </div>
          </div>

          {/* Live Sensor Tester & Calibration */}
          <SensorTester
            compact
            invertTilt={invertTilt}
            onToggleInvert={() =>
              dispatch({ type: 'UPDATE_SETTINGS', patch: { invertTilt: !invertTilt } })
            }
          />

          {/* Timer selector (MD3 48px touch targets) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-black text-[#1A2238]">Timer per Pemain</span>
            <div className="grid grid-cols-4 gap-2">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={timerSetting === opt.value}
                  onClick={() => {
                    soundEngine.play('tap');
                    setTimerSetting(opt.value);
                  }}
                  className={`min-h-[48px] rounded-xl font-extrabold text-xs whitespace-nowrap transition-colors ${
                    timerSetting === opt.value
                      ? 'bg-[#1A2238] text-white shadow-[0_3px_0_#0D1322]'
                      : 'bg-[#F6EFE2] text-[#4A5568]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <TactileButton variant="primary" size="lg" onClick={handleStart} className="w-full">
            <Play className="w-5 h-5" />
            Mulai Tebak di Kepala
          </TactileButton>
        </div>
      </div>
    );
  }

  if (phase === 'HANDOFF') {
    return (
      <PrivacyHandoff
        player={guesser}
        subtitle={`Giliran ${turnStep + 1} / 3 · Tempel HP menghadap teman!`}
        warningText="Saat layar mulai, pegang HP di dahi agar kamu tidak melihat katanya."
        buttonLabel={`Siap, ${guesser.name}!`}
        onUnlock={() => setPhase('CALIBRATE')}
      />
    );
  }

  if (phase === 'CALIBRATE') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 p-6 mb-pop-in">
        <PlayerBadge player={guesser} showScore={false} />
        <div className="relative w-32 h-32 flex items-center justify-center">
          <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#E5DCCB" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="#0072B2"
              strokeWidth="8"
              strokeLinecap="round"
              className="mb-cal-ring"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-2xl bg-[#0072B2] text-white flex items-center justify-center shadow-[0_4px_0_#005586]">
              <Smartphone className="w-8 h-8" />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="mb-card-title text-[#1A2238]">Siap di Dahi...</h2>
          <p className="mb-body text-[#4A5568] max-w-xs">
            Tahan HP lurus sebentar agar posisi netral sensor tercatat akurat.
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'COUNTDOWN') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-6">
        <PlayerBadge player={guesser} showScore={false} />
        <div className="mb-countdown text-[#0072B2] mb-pop-in">
          {countdown > 0 ? countdown : 'MULAI!'}
        </div>
      </div>
    );
  }

  if (phase === 'TURN_DONE') {
    return (
      <div className="flex-1 flex flex-col justify-center gap-5 mb-pop-in">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <PlayerBadge player={guesser} showScore={false} />
          <h2 className="mb-card-title text-[#1A2238]">Giliran Selesai!</h2>
          <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
            <div className="rounded-2xl bg-[#009E73]/16 p-4">
              <div className="text-3xl font-black text-[#007354] tabular-nums">
                {turnState.turnCorrect}
              </div>
              <div className="text-xs font-extrabold text-[#1A2238]">Benar (+1)</div>
            </div>
            <div className="rounded-2xl bg-[#E69F00]/18 p-4">
              <div className="text-3xl font-black text-[#8A5F00] tabular-nums">
                {turnState.turnSkip}
              </div>
              <div className="text-xs font-extrabold text-[#1A2238]">Lewat</div>
            </div>
          </div>
          <TactileButton variant="primary" onClick={handleFinishTurn} className="w-full max-w-sm">
            {turnStep + 1 >= 3 ? 'Lihat Rekap Ronde' : 'Lanjut Pemain Berikutnya'}
          </TactileButton>
        </div>
      </div>
    );
  }

  const isUrgent = timerSetting > 0 && timeLeft <= 10;
  const sensorModeLabel = sensorActive
    ? sensorSource === 'orientation'
      ? 'Sensor Orientasi Aktif'
      : 'Sensor Gerak Aktif'
    : 'Mode Sentuh (Ketuk Tombol Besar)';

  return (
    <div
      className={`flex-1 flex flex-col justify-between gap-3 rounded-3xl p-2.5 sm:p-3.5 transition-colors ${
        feedback === 'BENAR'
          ? 'bg-[#009E73]/28'
          : feedback === 'LEWAT'
          ? 'bg-[#E69F00]/28'
          : isUrgent
          ? 'bg-[#D55E00]/10'
          : ''
      }`}
    >
      {/* Hard Zone (Top): passive turn info + optional Fullscreen/Landscape toggle */}
      <div className="flex items-center justify-between gap-2">
        <PlayerBadge player={guesser} showScore={false} compact />
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="rounded-xl bg-[#009E73] text-[#1A2238] px-2.5 py-2 text-sm font-black tabular-nums shadow-[0_3px_0_#007354]">
            ✓ {turnState.turnCorrect}
          </span>
          {timerSetting > 0 ? (
            <span
              className={`rounded-xl px-2.5 py-2 text-sm font-black tabular-nums shadow-[0_3px_0_rgba(0,0,0,0.2)] ${
                isUrgent
                  ? 'bg-[#D55E00] text-white mb-urgent-pulse'
                  : 'bg-[#1A2238] text-white'
              }`}
            >
              {timeLeft} dtk
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('roundOver');
                exitFullscreenAndUnlock().catch(() => undefined);
                setPhase('TURN_DONE');
              }}
              className="min-h-[44px] rounded-xl bg-[#1A2238] text-white px-3 text-xs font-extrabold whitespace-nowrap shadow-[0_3px_0_#0D1322]"
            >
              Selesai
            </button>
          )}
          {isFullscreenSupported() && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh Lanskap'}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white border-2 border-[#E5DCCB] text-[#1A2238] flex items-center justify-center shadow-[0_3px_0_#D6CBB6]"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {fsHint && (
        <p className="text-[11px] font-bold text-[#005586] text-center px-2">{fsHint}</p>
      )}

      {/* Stretch Zone (Center): Giant forehead prompt card with real-time tilt transform */}
      <div className="flex-1 flex flex-col justify-center gap-2.5 min-h-[210px]">
        <div
          ref={cardTiltRef}
          className={`relative overflow-hidden flex-1 mb-surface p-5 flex flex-col items-center justify-center text-center gap-2.5 transition-transform duration-75 will-change-transform ${
            feedback ? 'mb-card-feedback' : ''
          }`}
        >
          <div
            ref={tiltGlowLeftRef}
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#E69F00]/45 via-[#E69F00]/12 to-transparent pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          />
          <div
            ref={tiltGlowRightRef}
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#009E73]/45 via-[#009E73]/12 to-transparent pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          />

          <span className="relative text-5xl leading-none" aria-hidden="true">
            {currentCard?.emoji ?? '✨'}
          </span>
          <div className="relative mb-prompt-huge text-[#1A2238]">
            {currentCard?.display ?? '-'}
          </div>
          <div className="relative text-xs font-bold text-[#64748B]">
            {currentCard?.category} · {currentCard?.ageTier}
          </div>
        </div>

        {/* Live slim tilt-meter gauge bar */}
        <div className="flex flex-col gap-1">
          <div className="relative h-7 rounded-xl bg-white border-2 border-[#E5DCCB] overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-[24%] bg-[#E69F00]/22" />
            <div className="absolute inset-y-0 right-0 w-[24%] bg-[#009E73]/22" />
            <div
              aria-hidden="true"
              className="absolute inset-y-1 left-1/2 w-[2px] -translate-x-1/2 bg-[#CBD5E1]"
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                ref={gaugeMarkerRef}
                className="w-full h-full relative transition-transform duration-75 will-change-transform"
                style={{ transform: 'translate3d(0%, -50%, 0)', top: '50%' }}
              >
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#0072B2] border-2 border-white shadow-sm" />
              </div>
            </div>
            <div className="absolute inset-x-2 inset-y-0 flex items-center justify-between pointer-events-none text-[10px] font-black">
              <span className="text-[#8A5F00]">← LEWAT</span>
              <span className="text-[#005E44]">BENAR →</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#4A5568] text-center px-1">
            {sensorActive && sensorSource === 'orientation' ? (
              <Compass className="w-3.5 h-3.5 text-[#007354] shrink-0" />
            ) : (
              <Smartphone
                className={`w-3.5 h-3.5 shrink-0 ${sensorActive ? 'text-[#007354]' : 'text-[#64748B]'}`}
              />
            )}
            <span>{permissionNotice ?? sensorModeLabel}</span>
          </div>
        </div>
      </div>

      {/* Natural Thumb Zone (Bottom): huge symmetric buttons + 1-step Undo */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3">
          <TactileButton
            variant="warn"
            size="lg"
            onClick={() => handleAnswer('LEWAT')}
            className="w-full min-h-[72px]"
          >
            <SkipForward className="w-6 h-6" />
            LEWAT
          </TactileButton>
          <TactileButton
            variant="correct"
            size="lg"
            onClick={() => handleAnswer('BENAR')}
            className="w-full min-h-[72px]"
          >
            <Check className="w-6 h-6" />
            BENAR
          </TactileButton>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!turnState.lastEntry}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-xs font-extrabold text-[#1A2238] bg-white/80 border border-[#E5DCCB] disabled:opacity-40 whitespace-nowrap"
          >
            <Undo2 className="w-4 h-4" />
            Urungkan
          </button>

          {timerSetting > 0 && (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('roundOver');
                exitFullscreenAndUnlock().catch(() => undefined);
                setPhase('TURN_DONE');
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-bold text-[#4A5568] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Akhiri giliran
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
