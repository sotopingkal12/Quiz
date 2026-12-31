import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Compass,
  Play,
  RotateCcw,
  SkipForward,
  Smartphone,
} from 'lucide-react';
import type { MiniGameProps, PlayerIndex, PromptCard } from '../types/game';
import { useSession } from '../state/sessionStore';
import { getFilteredWords } from '../data/packs';
import { soundEngine } from '../audio/soundEngine';
import {
  acquireWakeLockController,
  calibrateBaseline,
  requestMotionPermission,
  subscribeTilt,
  type SensorSource,
} from '../utils/sensors';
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
  { value: 0, label: 'Tanpa Timer' },
];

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
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(3);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [baselineZ, setBaselineZ] = useState<number>(0);
  const [baselineBeta, setBaselineBeta] = useState<number>(0);
  const [sensorSource, setSensorSource] = useState<SensorSource>('none');
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<'BENAR' | 'LEWAT' | null>(null);
  const [rawScores, setRawScores] = useState<[number, number, number]>([0, 0, 0]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [turnCorrect, setTurnCorrect] = useState<number>(0);
  const [turnSkip, setTurnSkip] = useState<number>(0);
  const [highlights, setHighlights] = useState<
    { label: string; status: 'correct' | 'skip' | 'info' }[]
  >([]);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const cardTiltRef = useRef<HTMLDivElement | null>(null);
  const gaugeMarkerRef = useRef<HTMLDivElement | null>(null);
  const tiltGlowLeftRef = useRef<HTMLDivElement | null>(null);
  const tiltGlowRightRef = useRef<HTMLDivElement | null>(null);
  const sensorActiveRef = useRef<boolean>(false);

  const guesserIdx = ((turnOffset + turnStep) % 3) as PlayerIndex;
  const guesser = players[guesserIdx];
  const currentCard = deck[cardIndex % Math.max(1, deck.length)];

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Wake Lock strictly during active playing/calibration/countdown phases
  useEffect(() => {
    if (phase !== 'CALIBRATE' && phase !== 'COUNTDOWN' && phase !== 'PLAYING') return;
    if (isPaused) return;
    const release = acquireWakeLockController();
    return () => {
      release();
    };
  }, [phase, isPaused]);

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

  const handleStart = async () => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    const perm = await requestMotionPermission();
    if (perm === 'denied') {
      setPermissionNotice(
        'Sensor belum aktif di perangkat ini — pakai tombol besar LEWAT / BENAR atau panah ← / →.'
      );
    } else if (perm === 'unsupported') {
      setPermissionNotice(
        'Perangkat tanpa sensor gerak — pakai tombol besar LEWAT / BENAR atau panah ← / →.'
      );
    } else {
      setPermissionNotice(null);
    }

    setRawScores([0, 0, 0]);
    setValidActions([0, 0, 0]);
    setHighlights([]);
    setTurnStep(0);
    setDeck(buildTurnDeck(turnOffset));
    setCardIndex(0);
    setTurnCorrect(0);
    setTurnSkip(0);
    setSensorActive(false);
    sensorActiveRef.current = false;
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

  // Turn timer
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused || timerSetting === 0) return;
    if (timeLeft <= 0) {
      soundEngine.play('roundOver');
      setPhase('TURN_DONE');
      return;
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
      // Brief visual card nudge matching button/keyboard tap too
      applyTiltVisuals(dir === 'BENAR' ? 0.85 : -0.85);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        applyTiltVisuals(0);
      }, 280);

      if (dir === 'BENAR') {
        soundEngine.play('correct');
        setTurnCorrect((c) => c + 1);
        setRawScores((prev) => {
          const next: [number, number, number] = [...prev];
          next[guesserIdx] += 1;
          return next;
        });
        setHighlights((prev) => [
          ...prev,
          { label: `${guesser.name}: ${currentCard.display}`, status: 'correct' },
        ]);
      } else {
        soundEngine.play('skip');
        setTurnSkip((s) => s + 1);
        setHighlights((prev) => [
          ...prev,
          { label: `${guesser.name}: ${currentCard.display} (Lewat)`, status: 'skip' },
        ]);
      }

      setValidActions((prev) => {
        const next: [number, number, number] = [...prev];
        next[guesserIdx] += 1;
        return next;
      });
      setCardIndex((i) => i + 1);
    },
    [phase, isPaused, currentCard, guesserIdx, guesser.name, applyTiltVisuals]
  );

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
        rawScores,
        validActions,
        summary: `Putaran Tebak di Kepala selesai! Total ${rawScores[0] + rawScores[1] + rawScores[2]} kata tertebak.`,
        highlights,
      });
      return;
    }
    const nextStep = turnStep + 1;
    const nextGuesser = ((turnOffset + nextStep) % 3) as PlayerIndex;
    setTurnStep(nextStep);
    setDeck(buildTurnDeck(nextGuesser));
    setCardIndex(0);
    setTurnCorrect(0);
    setTurnSkip(0);
    setPhase('HANDOFF');
  };

  if (phase === 'SETUP') {
    return (
      <div className="flex-1 flex flex-col justify-center gap-4 mb-pop-in">
        <div className="mb-surface p-5 sm:p-6 flex flex-col gap-5">
          {/* Header */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="w-16 h-16 rounded-2xl bg-[#0072B2] text-white flex items-center justify-center shadow-[inset_0_2px_0_rgba(255,255,255,0.25),0_4px_0_#005586]">
              <Smartphone className="w-9 h-9" />
            </div>
            <h1 className="mb-card-title text-[#1A2238]">Tebak di Kepala</h1>
            <p className="mb-body text-[#4A5568] max-w-md">
              Tempel HP di dahi. Teman memberi petunjuk, kamu tinggal miringkan kepala!
            </p>
          </div>

          {/* Crisp directional gesture legend */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#E69F00]/16 px-3.5 py-3 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E69F00] text-[#1A2238] flex items-center justify-center shrink-0 shadow-[0_2px_0_#B57D00]">
                <ArrowUp className="w-5 h-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-sm font-black text-[#1A2238]">Dongak</div>
                <div className="text-xs font-bold text-[#8A5F00]">LEWAT · Panah ←</div>
              </div>
            </div>
            <div className="rounded-2xl bg-[#009E73]/16 px-3.5 py-3 flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#009E73] text-[#1A2238] flex items-center justify-center shrink-0 shadow-[0_2px_0_#007354]">
                <ArrowDown className="w-5 h-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-sm font-black text-[#1A2238]">Angguk</div>
                <div className="text-xs font-bold text-[#005E44]">BENAR · Panah →</div>
              </div>
            </div>
          </div>

          {/* Live Sensor Tester & Calibration */}
          <SensorTester
            invertTilt={invertTilt}
            onToggleInvert={() =>
              dispatch({ type: 'UPDATE_SETTINGS', patch: { invertTilt: !invertTilt } })
            }
          />

          {/* Timer selector */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-black text-[#1A2238]">Timer per Pemain</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={timerSetting === opt.value}
                  onClick={() => {
                    soundEngine.play('tap');
                    setTimerSetting(opt.value);
                  }}
                  className={`min-h-[46px] rounded-xl font-extrabold text-sm whitespace-nowrap transition-colors ${
                    timerSetting === opt.value
                      ? 'bg-[#1A2238] text-white shadow-[0_3px_0_#0D1322]'
                      : 'bg-[#F6EFE2] text-[#4A5568] hover:bg-[#EFE6D4]'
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
              <div className="text-3xl font-black text-[#007354] tabular-nums">{turnCorrect}</div>
              <div className="text-xs font-extrabold text-[#1A2238]">Benar (+1)</div>
            </div>
            <div className="rounded-2xl bg-[#E69F00]/18 p-4">
              <div className="text-3xl font-black text-[#8A5F00] tabular-nums">{turnSkip}</div>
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

  const sensorModeLabel = sensorActive
    ? sensorSource === 'orientation'
      ? 'Sensor Orientasi Aktif'
      : 'Sensor Gerak Aktif'
    : 'Mode Sentuh & Panah ← →';

  return (
    <div
      className={`flex-1 flex flex-col justify-between gap-3.5 rounded-3xl p-3 sm:p-4 transition-colors ${
        feedback === 'BENAR'
          ? 'bg-[#009E73]/22'
          : feedback === 'LEWAT'
          ? 'bg-[#E69F00]/22'
          : ''
      }`}
    >
      {/* Top status row */}
      <div className="flex items-center justify-between gap-2">
        <PlayerBadge player={guesser} showScore={false} compact />
        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded-xl bg-[#009E73] text-[#1A2238] px-3 py-2 text-sm font-black tabular-nums shadow-[0_3px_0_#007354]">
            ✓ {turnCorrect}
          </span>
          {timerSetting > 0 ? (
            <span
              className={`rounded-xl px-3 py-2 text-sm font-black tabular-nums shadow-[0_3px_0_rgba(0,0,0,0.2)] ${
                timeLeft <= 10 ? 'bg-[#D55E00] text-white' : 'bg-[#1A2238] text-white'
              }`}
            >
              {timeLeft} dtk
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('roundOver');
                setPhase('TURN_DONE');
              }}
              className="min-h-[40px] rounded-xl bg-[#1A2238] text-white px-3.5 text-xs font-extrabold whitespace-nowrap shadow-[0_3px_0_#0D1322]"
            >
              Selesai Giliran
            </button>
          )}
        </div>
      </div>

      {/* Giant forehead prompt card with real-time tilt transform & directional glow */}
      <div className="flex-1 flex flex-col justify-center gap-2.5 min-h-[240px]">
        <div
          ref={cardTiltRef}
          className={`relative overflow-hidden flex-1 mb-surface p-6 flex flex-col items-center justify-center text-center gap-3 transition-transform duration-75 will-change-transform ${
            feedback ? 'mb-card-feedback' : ''
          }`}
        >
          {/* Left amber tilt glow */}
          <div
            ref={tiltGlowLeftRef}
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#E69F00]/40 via-[#E69F00]/10 to-transparent pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          />
          {/* Right emerald tilt glow */}
          <div
            ref={tiltGlowRightRef}
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#009E73]/40 via-[#009E73]/10 to-transparent pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          />

          <span className="relative text-5xl sm:text-6xl leading-none" aria-hidden="true">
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

          <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#4A5568]">
            {sensorActive && sensorSource === 'orientation' ? (
              <Compass className="w-3.5 h-3.5 text-[#007354]" />
            ) : (
              <Smartphone
                className={`w-3.5 h-3.5 ${sensorActive ? 'text-[#007354]' : 'text-[#64748B]'}`}
              />
            )}
            <span>{permissionNotice ?? sensorModeLabel}</span>
          </div>
        </div>
      </div>

      {/* Mandatory large left/right tap fallback buttons */}
      <div className="grid grid-cols-2 gap-3 pb-1">
        <TactileButton
          variant="warn"
          size="lg"
          onClick={() => handleAnswer('LEWAT')}
          className="w-full"
        >
          <SkipForward className="w-6 h-6" />
          LEWAT
        </TactileButton>
        <TactileButton
          variant="correct"
          size="lg"
          onClick={() => handleAnswer('BENAR')}
          className="w-full"
        >
          <Check className="w-6 h-6" />
          BENAR
        </TactileButton>
      </div>

      {timerSetting > 0 && (
        <button
          type="button"
          onClick={() => {
            soundEngine.play('roundOver');
            setPhase('TURN_DONE');
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] text-xs font-bold text-[#4A5568] hover:text-[#1A2238] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Akhiri giliran lebih cepat
        </button>
      )}
    </div>
  );
};
