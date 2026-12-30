import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Play, RotateCcw, SkipForward, Smartphone } from 'lucide-react';
import type { MiniGameProps, PlayerIndex, PromptCard } from '../types/game';
import { useSession } from '../state/sessionStore';
import { getFilteredWords } from '../data/packs';
import { soundEngine } from '../audio/soundEngine';
import {
  acquireWakeLockController,
  calibrateBaselineZ,
  requestMotionPermission,
  subscribeTilt,
} from '../utils/sensors';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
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
  const { state } = useSession();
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
  const [feedback, setFeedback] = useState<'BENAR' | 'LEWAT' | null>(null);
  const [rawScores, setRawScores] = useState<[number, number, number]>([0, 0, 0]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [turnCorrect, setTurnCorrect] = useState<number>(0);
  const [turnSkip, setTurnSkip] = useState<number>(0);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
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
      setPermissionNotice('Sensor miring belum diizinkan — gunakan tombol besar LEWAT / BENAR di layar.');
    } else if (perm === 'unsupported') {
      setPermissionNotice('Perangkat tanpa sensor gerak — gunakan tombol besar LEWAT / BENAR di layar.');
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
    setPhase('HANDOFF');
  };

  // 1-second "Siap di Dahi" baseline calibration
  useEffect(() => {
    if (phase !== 'CALIBRATE' || isPaused) return;
    let cancelled = false;
    const cal = calibrateBaselineZ(1000);
    cal.promise.then((z) => {
      if (cancelled) return;
      setBaselineZ(z);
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
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 320);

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
    [phase, isPaused, currentCard, guesserIdx, guesser.name]
  );

  // Tilt sensor subscription
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) return;
    const unsubscribe = subscribeTilt({
      baselineZ,
      invertTilt,
      onTrigger: (dir) => {
        handleAnswer(dir);
      },
    });
    return () => {
      unsubscribe();
    };
  }, [phase, isPaused, baselineZ, invertTilt, handleAnswer]);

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
      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0072B2] text-white flex items-center justify-center shadow-[0_4px_0_#005586]">
            <Smartphone className="w-9 h-9" />
          </div>
          <h1 className="mb-card-title text-[#1A2238]">Tebak di Kepala</h1>
          <p className="mb-body text-[#4A5568] max-w-md">
            1 pemain menempel HP di dahi, 2 teman memberi petunjuk. Angguk untuk{' '}
            <strong className="text-[#009E73]">Benar</strong>, dongak untuk{' '}
            <strong className="text-[#D55E00]">Lewat</strong>, atau ketuk tombol besar!
          </p>

          <div className="flex flex-col items-center gap-2 w-full max-w-sm">
            <span className="text-xs font-extrabold uppercase tracking-wide text-[#4A5568]">
              Pilih Timer per Pemain
            </span>
            <div className="grid grid-cols-2 gap-2 w-full">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    soundEngine.play('tap');
                    setTimerSetting(opt.value);
                  }}
                  className={`min-h-[48px] rounded-xl font-extrabold text-sm border-2 transition-colors ${
                    timerSetting === opt.value
                      ? 'bg-[#1A2238] border-[#1A2238] text-white'
                      : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#4A5568]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <TactileButton variant="primary" onClick={handleStart} className="w-full max-w-sm mt-1">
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
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-6">
        <PlayerBadge player={guesser} showScore={false} />
        <h2 className="mb-card-title text-[#1A2238]">Siap di Dahi...</h2>
        <p className="mb-body text-[#4A5568] max-w-xs">
          Tahan posisi HP lurus sebentar untuk kalibrasi sensor.
        </p>
      </div>
    );
  }

  if (phase === 'COUNTDOWN') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 p-6">
        <PlayerBadge player={guesser} showScore={false} />
        <div className="mb-countdown text-[#0072B2]">{countdown > 0 ? countdown : 'MULAI!'}</div>
      </div>
    );
  }

  if (phase === 'TURN_DONE') {
    return (
      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <PlayerBadge player={guesser} showScore={false} />
          <h2 className="mb-card-title text-[#1A2238]">Giliran Selesai!</h2>
          <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
            <div className="rounded-2xl bg-[#009E73]/15 border-2 border-[#009E73] p-4">
              <div className="text-3xl font-black text-[#007354] tabular-nums">{turnCorrect}</div>
              <div className="text-xs font-extrabold text-[#1A2238]">Benar (+1)</div>
            </div>
            <div className="rounded-2xl bg-[#E69F00]/15 border-2 border-[#E69F00] p-4">
              <div className="text-3xl font-black text-[#B57D00] tabular-nums">{turnSkip}</div>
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

  return (
    <div
      className={`flex-1 flex flex-col justify-between gap-4 rounded-3xl p-2 transition-colors ${
        feedback === 'BENAR'
          ? 'bg-[#009E73]/25'
          : feedback === 'LEWAT'
          ? 'bg-[#E69F00]/25'
          : ''
      }`}
    >
      {/* Top status row */}
      <div className="flex items-center justify-between gap-2">
        <PlayerBadge player={guesser} showScore={false} compact />
        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-[#009E73] text-[#1A2238] px-3 py-1.5 text-sm font-black tabular-nums">
            ✓ {turnCorrect}
          </span>
          {timerSetting > 0 ? (
            <span
              className={`rounded-xl px-3 py-1.5 text-sm font-black tabular-nums ${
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
              className="rounded-xl bg-[#1A2238] text-white px-3 py-1.5 text-xs font-extrabold"
            >
              Selesai Giliran
            </button>
          )}
        </div>
      </div>

      {/* Giant forehead prompt */}
      <div className="flex-1 mb-surface p-6 flex flex-col items-center justify-center text-center gap-3 min-h-[220px]">
        <span className="text-5xl leading-none" aria-hidden="true">
          {currentCard?.emoji ?? '✨'}
        </span>
        <div className="mb-prompt-huge text-[#1A2238]">{currentCard?.display ?? '-'}</div>
        <div className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
          {currentCard?.category} · {currentCard?.ageTier}
        </div>
        {permissionNotice && (
          <p className="text-xs font-bold text-[#4A5568] max-w-xs mt-1">{permissionNotice}</p>
        )}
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
          className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[#4A5568] py-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Akhiri giliran lebih cepat
        </button>
      )}
    </div>
  );
};
