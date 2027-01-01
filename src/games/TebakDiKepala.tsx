import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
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
  subscribeFullscreenChange,
} from '../utils/fullscreen';
import {
  applyTebakAnswer,
  createInitialTebakTurnState,
  undoLastTebakAnswer,
  type TebakTurnState,
} from '../utils/tebakLogic';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { GameSetupShell } from '../components/GameSetupShell';
import { TactileButton } from '../components/TactileButton';
import { useRuleDeck } from '../components/RuleFlashcards';

type Phase = 'SETUP' | 'HANDOFF' | 'CALIBRATE' | 'COUNTDOWN' | 'PLAYING' | 'TURN_DONE';
type TimerOption = 60 | 90 | 120 | 0; // 0 = Tanpa Timer

const TIMER_OPTIONS: readonly { value: TimerOption; label: string }[] = [
  { value: 60, label: '60 dtk' },
  { value: 90, label: '90 dtk' },
  { value: 120, label: '120 dtk' },
  { value: 0, label: 'Bebas' },
];

const INITIAL_TURN_STATE: TebakTurnState = createInitialTebakTurnState(false);

export const TebakDiKepala: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  selectedPackIds,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const { state } = useSession();
  const invertTilt = state.settings.invertTilt;
  const customPacks = state.customPacks;

  const [phase, setPhase] = useState<Phase>('SETUP');
  const ruleDeck = useRuleDeck('tebak_di_kepala');
  const [timerSetting, setTimerSetting] = useState<TimerOption>(60);
  const [turnStep, setTurnStep] = useState<number>(0); // 0, 1, 2
  const [deck, setDeck] = useState<PromptCard[]>([]);
  const [turnState, setTurnState] = useState<TebakTurnState>(INITIAL_TURN_STATE);
  const [countdown, setCountdown] = useState<number>(3);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [baselineZ, setBaselineZ] = useState<number>(0);
  const [baselineBeta, setBaselineBeta] = useState<number>(0);
  const [, setSensorSource] = useState<SensorSource>('none');
  const [, setSensorActive] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<'BENAR' | 'LEWAT' | null>(null);
  const [, setPermissionNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [fsHint, setFsHint] = useState<string | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const cardTiltRef = useRef<HTMLDivElement | null>(null);
  const tiltGlowLeftRef = useRef<HTMLDivElement | null>(null);
  const tiltGlowRightRef = useRef<HTMLDivElement | null>(null);
  const sensorActiveRef = useRef<boolean>(false);
  const feedbackActiveRef = useRef<boolean>(false);
  const lastAnswerAtRef = useRef<number>(0);
  const usedCardIdsRef = useRef<Set<string>>(new Set());
  const handleAnswerRef = useRef<(dir: 'BENAR' | 'LEWAT') => void>(() => undefined);

  const guesserIdx = ((turnOffset + turnStep) % 3) as PlayerIndex;
  const guesser = players[guesserIdx];
  const currentCard = deck[turnState.cardIndex % Math.max(1, deck.length)];

  useEffect(() => {
    const unsubFs = subscribeFullscreenChange((active) => {
      setIsFullscreen(active);
    });
    return () => {
      unsubFs();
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
      cardTiltRef.current.style.transform = `perspective(800px) translate3d(0, ${n * 22}px, 0) rotateX(${-n * 14}deg)`;
    }
    if (tiltGlowLeftRef.current) {
      tiltGlowLeftRef.current.style.opacity = n < -0.1 ? String(Math.min(1, (-n - 0.1) * 1.2)) : '0';
    }
    if (tiltGlowRightRef.current) {
      tiltGlowRightRef.current.style.opacity = n > 0.1 ? String(Math.min(1, (n - 0.1) * 1.2)) : '0';
    }
  }, []);

  const buildTurnDeck = useCallback(
    (pIdx: PlayerIndex): PromptCard[] => {
      const preferSD = ageAssistEnabled && players[pIdx].ageTier === 'SD';
      const all = getFilteredWords(selectedPackIds, difficultyFilter, customPacks, preferSD);
      const fresh = all.filter((c) => !usedCardIdsRef.current.has(c.id));
      return fresh.length >= 6 ? fresh : all;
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
      setFsHint('Putar lanskap');
    }
  };

  const handleStart = async () => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    const perm = await requestMotionPermission();
    if (perm === 'denied') {
      setPermissionNotice(
        'Mode sentuh'
      );
    } else if (perm === 'unsupported') {
      setPermissionNotice(
        'Mode sentuh'
      );
    } else {
      setPermissionNotice(null);
    }

    usedCardIdsRef.current.clear();
    const firstIsSD = ageAssistEnabled && players[turnOffset].ageTier === 'SD';
    setTurnState(createInitialTebakTurnState(firstIsSD));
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
    soundEngine.play('tick', { haptic: false });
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
      setPhase('TURN_DONE');
      return;
    }
    if (timeLeft <= 5) {
      soundEngine.play('tick', { haptic: false });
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
      const now = Date.now();
      if (now - lastAnswerAtRef.current < 260) return;
      lastAnswerAtRef.current = now;
      soundEngine.unlockAudio();

      usedCardIdsRef.current.add(currentCard.id);
      feedbackActiveRef.current = true;
      setFeedback(dir);
      applyTiltVisuals(dir === 'BENAR' ? 0.85 : -0.85);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackActiveRef.current = false;
        setFeedback(null);
        if (!sensorActiveRef.current) {
          applyTiltVisuals(0);
        }
      }, 480);

      soundEngine.play(dir === 'BENAR' ? 'correct' : 'skip');
      const label =
        dir === 'BENAR'
          ? `${guesser.name}: ${currentCard.display}${turnState.streak + 1 >= 3 ? ' (+1)' : ''}`
          : `${guesser.name}: ${currentCard.display} (${turnState.graceSkipsLeft > 0 ? 'Lewat Gratis' : 'Lewat -1'})`;

      setTurnState((prev) => applyTebakAnswer(prev, dir, guesserIdx, label));
    },
    [phase, isPaused, currentCard, guesserIdx, guesser.name, applyTiltVisuals]
  );

  const handleUndo = () => {
    if (!turnState.lastEntry) return;
    soundEngine.play('tap');
    setTurnState((prev) => undoLastTebakAnswer(prev));
  };

  useEffect(() => {
    handleAnswerRef.current = handleAnswer;
  }, [handleAnswer]);

  // Live tilt sensor subscription (stable across cards so hysteresis & motion visuals never reset mid-turn)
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
        if (!feedbackActiveRef.current) {
          applyTiltVisuals(meta?.normalized ?? 0);
        }
      },
      onTrigger: (dir) => {
        handleAnswerRef.current(dir);
      },
    });
    return () => {
      unsubscribe();
      applyTiltVisuals(0);
    };
  }, [phase, isPaused, baselineZ, baselineBeta, invertTilt, applyTiltVisuals]);

  // Desktop keyboard fallback (ArrowLeft = LEWAT, ArrowRight = BENAR)
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleAnswer('LEWAT');
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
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
      exitFullscreenAndUnlock().catch(() => undefined);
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
    const nextIsSD = ageAssistEnabled && players[nextGuesser].ageTier === 'SD';
    setTurnStep(nextStep);
    setDeck(buildTurnDeck(nextGuesser));
    setTurnState((prev) => ({
      ...prev,
      cardIndex: 0,
      turnCorrect: 0,
      turnSkip: 0,
      streak: 0,
      bestStreak: 0,
      graceSkipsLeft: nextIsSD ? 2 : 1,
      streakBonusCount: 0,
      lastEntry: null,
    }));
    setPhase('HANDOFF');
  };

  if (phase === 'SETUP') {
    return (
      <GameSetupShell
        gameId="tebak_di_kepala"
        title="Tebak di Kepala"
        icon={<Smartphone className="w-7 h-7" />}
        iconBg="#0072B2"
        iconLip="#005586"
        onStart={handleStart}
        ruleDeck={ruleDeck}
      >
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
      </GameSetupShell>
    );
  }

  if (phase === 'HANDOFF') {
    return (
      <PrivacyHandoff
        player={guesser}
        subtitle={`Giliran ${turnStep + 1}/3`}
        warningText="Pegang di dahi."
        buttonLabel={`Siap, ${guesser.name}!`}
        onUnlock={() => { void requestMotionPermission(); setPhase('CALIBRATE'); }}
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
        <h2 className="mb-card-title text-[#1A2238]">Kalibrasi...</h2>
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
          <div className="w-full max-w-xs rounded-2xl bg-[#FFFBF2] border-2 border-[#E5DCCB] px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold text-[#1A2238]">
            <span>🔥 {turnState.bestStreak}</span>
            <span className="text-[#007354] tabular-nums">
              +{turnState.streakBonusCount}
            </span>
          </div>
          <TactileButton variant="primary" onClick={handleFinishTurn} className="w-full max-w-sm">
            {turnStep + 1 >= 3 ? 'Rekap' : 'Lanjut'}
          </TactileButton>
        </div>
      </div>
    );
  }

  const isUrgent = timerSetting > 0 && timeLeft <= 10;
  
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
              {timeLeft}d
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('roundOver');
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

      {/* Stretch Zone (Center): Responsive landscape split (LEWAT | Card | BENAR) or portrait stack */}
      <div className="flex-1 flex flex-col landscape:grid landscape:grid-cols-[120px_1fr_120px] landscape:items-stretch justify-center gap-2.5 landscape:gap-3 min-h-[180px] landscape:min-h-0 overflow-hidden">
        {/* Landscape Left Flank: LEWAT */}
        <div className="hidden landscape:flex flex-col">
          <TactileButton
            variant="warn"
            size="lg"
            onClick={() => handleAnswer('LEWAT')}
            className="w-full flex-1 flex-col gap-1.5 text-sm"
          >
            <SkipForward className="w-6 h-6" />
            LEWAT
          </TactileButton>
        </div>

        <div className={`flex-1 flex flex-col justify-center gap-2 min-w-0 ${feedback ? 'mb-card-feedback' : ''}`}>
        <div
          ref={cardTiltRef}
          className="relative overflow-hidden flex-1 mb-surface p-5 landscape:p-3 flex flex-col items-center justify-center text-center gap-2 will-change-transform"
        >
          <div
            ref={tiltGlowLeftRef}
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#E69F00]/55 via-[#E69F00]/15 to-transparent pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          />
          <div
            ref={tiltGlowRightRef}
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#009E73]/55 via-[#009E73]/15 to-transparent pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          />
          {feedback && (
            <div
              aria-live="assertive"
              className={`absolute inset-0 z-10 flex items-center justify-center font-black text-4xl sm:text-5xl tracking-tight mb-pop-in ${
                feedback === 'BENAR'
                  ? 'bg-[#009E73] text-white'
                  : 'bg-[#E69F00] text-[#1A2238]'
              }`}
            >
              {feedback === 'BENAR' ? 'BENAR!' : 'LEWAT!'}
            </div>
          )}

          {turnState.streak >= 2 && (
            <span className="absolute top-3 right-3 rounded-lg bg-[#D55E00] text-white px-2 py-0.5 text-xs font-black tabular-nums">
              🔥 ×{turnState.streak}
            </span>
          )}
          <span className="relative text-5xl leading-none" aria-hidden="true">
            {currentCard?.emoji ?? '✨'}
          </span>
          <div className="relative mb-prompt-huge text-[#1A2238]">
            {currentCard?.display ?? '-'}
          </div>
          <div className="relative text-xs font-bold text-[#64748B]">
            {currentCard?.category}
          </div>
        </div>
        </div>

        {/* Landscape Right Flank: BENAR */}
        <div className="hidden landscape:flex flex-col">
          <TactileButton
            variant="correct"
            size="lg"
            onClick={() => handleAnswer('BENAR')}
            className="w-full flex-1 flex-col gap-1.5 text-sm"
          >
            <Check className="w-6 h-6" />
            BENAR
          </TactileButton>
        </div>
      </div>

      {/* Natural Thumb Zone (Bottom): portrait big buttons + Undo */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3 landscape:hidden">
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
                setPhase('TURN_DONE');
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs font-bold text-[#4A5568] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Selesai
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
