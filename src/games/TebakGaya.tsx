import React, { useEffect, useRef, useState } from 'react';
import { Eye, SkipForward, Users } from 'lucide-react';
import type { AgeTier, MiniGameProps, PlayerIndex } from '../types/game';
import { useSession } from '../state/sessionStore';
import { getFilteredWords } from '../data/packs';
import { shuffleArray } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { TactileButton } from '../components/TactileButton';
import { useRuleDeck } from '../components/RuleFlashcards';
import { GameSetupShell } from '../components/GameSetupShell';

type Phase = 'SETUP' | 'HANDOFF' | 'ACTOR_REVEAL' | 'ACTING';
type TimerOption = 60 | 90 | 120 | 0;

interface CharadeCard {
  id: string;
  display: string;
  emoji: string;
  category: string;
  ageTier: AgeTier;
}

const TIMER_OPTIONS: readonly { value: TimerOption; label: string }[] = [
  { value: 60, label: '60 dtk' },
  { value: 90, label: '90 dtk' },
  { value: 120, label: '120 dtk' },
  { value: 0, label: 'Bebas' },
];

const TOTAL_SCENES = 6; // 2 actor turns per player

// 24 built-in funny Indonesian pantomime actions
const PANTOMIME_CARDS: readonly CharadeCard[] = [
  { id: 'pm-01', display: 'Memancing Ikan Besar', emoji: '🎣', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-02', display: 'Menggoreng Kerupuk', emoji: '🍳', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-03', display: 'Main Bulu Tangkis', emoji: '🏸', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-04', display: 'Menyikat Gigi', emoji: '🪥', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-05', display: 'Makan Bakso Kepedasan', emoji: '🌶️', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-06', display: 'Naik Sepeda Tanjakan', emoji: '🚲', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-07', display: 'Mengelap Kaca Tinggi', emoji: '🧽', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-08', display: 'Meniup Balon Raksasa', emoji: '🎈', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-09', display: 'Mencuci Piring Licin', emoji: '🍽️', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-10', display: 'Menari seperti Robot', emoji: '🤖', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-11', display: 'Menyiram Bunga Layu', emoji: '🌻', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-12', display: 'Berjalan di Atas Es Licin', emoji: '🧊', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-13', display: 'Menjadi Kiper Tangkap Bola', emoji: '🧤', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-14', display: 'Mencari Kaus Kaki Hilang', emoji: '🧦', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-15', display: 'Menyetir Bus Besar', emoji: '🚌', category: 'Pantomim', ageTier: 'SD' },
  { id: 'pm-16', display: 'Memakai Sepatu Kesempitan', emoji: '👟', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-17', display: 'Membuka Toples Macet', emoji: '🫙', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-18', display: 'Bermain Gitar Konser', emoji: '🎸', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-19', display: 'Menggambar di Kanvas', emoji: '🎨', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-20', display: 'Memotret Hewan Liar', emoji: '📷', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-21', display: 'Menjadi Dirigen Orkestra', emoji: '🎼', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-22', display: 'Menghindari Kecoak Terbang', emoji: '🏃', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-23', display: 'Mendayung Perahu Deras', emoji: '🚣', category: 'Pantomim', ageTier: 'SMP' },
  { id: 'pm-24', display: 'Berjalan Melawan Angin Kencang', emoji: '🌬️', category: 'Pantomim', ageTier: 'SMP' },
];

export const TebakGaya: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  selectedPackIds,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const { state } = useSession();
  const customPacks = state.customPacks;

  const [phase, setPhase] = useState<Phase>('SETUP');
  const ruleDeck = useRuleDeck('tebak_gaya');
  const [timerSetting, setTimerSetting] = useState<TimerOption>(60);
  const [sceneIdx, setSceneIdx] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [isPeeking, setIsPeeking] = useState<boolean>(false);
  const [freeSkipUsed, setFreeSkipUsed] = useState<boolean>(false);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [currentCard, setCurrentCard] = useState<CharadeCard>(PANTOMIME_CARDS[0]);
  const [rawScores, setRawScores] = useState<[number, number, number]>([0, 0, 0]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);

  const actorIdx = ((turnOffset + sceneIdx) % 3) as PlayerIndex;
  const actor = players[actorIdx];
  const guessers = ([0, 1, 2] as PlayerIndex[]).filter((i) => i !== actorIdx);

  const pickCardForActor = (pIdx: PlayerIndex, excludeIds: string[]): CharadeCard => {
    const preferSD = ageAssistEnabled && players[pIdx].ageTier === 'SD';
    const wordCards: CharadeCard[] = getFilteredWords(
      selectedPackIds,
      difficultyFilter,
      customPacks,
      preferSD
    ).map((c) => ({
      id: c.id,
      display: c.display,
      emoji: c.emoji,
      category: c.category,
      ageTier: c.ageTier,
    }));

    const unusedPanto = PANTOMIME_CARDS.filter((c) => !excludeIds.includes(c.id));
    const unusedWords = wordCards.filter((c) => !excludeIds.includes(c.id));
    const usePanto = unusedPanto.length > 0 && (unusedWords.length === 0 || Math.random() < 0.5);
    const chosenPool = usePanto
      ? unusedPanto
      : unusedWords.length > 0
      ? unusedWords
      : [...PANTOMIME_CARDS, ...wordCards];
    if (preferSD) {
      const sdPool = chosenPool.filter((c) => c.ageTier === 'SD');
      if (sdPool.length > 0) return shuffleArray(sdPool)[0];
    }
    return shuffleArray(chosenPool)[0];
  };

  const advanceSceneRef = useRef<(guesserIdx: PlayerIndex | null, note?: string) => void>(() => undefined);

  // Timer countdown during ACTING phase with final-10s urgency cues
  useEffect(() => {
    if (phase !== 'ACTING' || isPaused || timerSetting === 0) return;
    if (timeLeft <= 0) {
      soundEngine.play('roundOver');
      advanceSceneRef.current(null, 'Waktu habis');
      return;
    }
    if (timeLeft === 10) {
      soundEngine.play('tick');
    } else if (timeLeft <= 5) {
      soundEngine.play('tick', { haptic: false });
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, isPaused, timeLeft, timerSetting]);

  const handleStart = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tick', { go: true });
    const first = pickCardForActor(turnOffset, []);
    setCurrentCard(first);
    setUsedIds([first.id]);
    setRawScores([0, 0, 0]);
    setValidActions([0, 0, 0]);
    setHighlights([]);
    setSceneIdx(0);
    setFreeSkipUsed(false);
    setIsPeeking(false);
    setTimeLeft(timerSetting);
    setPhase('HANDOFF');
  };

  const advanceScene = (guesserIdx: PlayerIndex | null, note?: string) => {
    const nextScores: [number, number, number] = [...rawScores];
    const nextActions: [number, number, number] = [...validActions];
    if (guesserIdx !== null) {
      nextActions[actorIdx] += 1;
    }

    let label = `Adegan ${sceneIdx + 1}: ${currentCard.display}`;
    let status: 'correct' | 'skip' = 'skip';

    if (guesserIdx !== null) {
      soundEngine.play('correct');
      nextScores[guesserIdx] += 2;
      nextScores[actorIdx] += 1;
      nextActions[guesserIdx] += 1;
      label += ` · ${players[guesserIdx].name} (+2) & ${actor.name} (+1)`;
      status = 'correct';
    } else {
      soundEngine.play('skip');
      label += ` · ${note || 'Lewat'}`;
    }

    const nextHighlights = [...highlights, { label, status }];
    setRawScores(nextScores);
    setValidActions(nextActions);
    setHighlights(nextHighlights);
    setIsPeeking(false);

    if (sceneIdx + 1 >= TOTAL_SCENES) {
      onRoundComplete({
        gameId: 'tebak_gaya',
        mode: 'COMPETITIVE',
        rawScores: nextScores,
        validActions: nextActions,
        summary: `Permainan Tebak Gaya selesai (${TOTAL_SCENES} adegan)!`,
        highlights: nextHighlights,
      });
      return;
    }

    const nextSceneIdx = sceneIdx + 1;
    const nextActor = ((turnOffset + nextSceneIdx) % 3) as PlayerIndex;
    const nextCard = pickCardForActor(nextActor, usedIds);
    setSceneIdx(nextSceneIdx);
    setCurrentCard(nextCard);
    setUsedIds((prev) => [...prev, nextCard.id]);
    setFreeSkipUsed(false);
    setTimeLeft(timerSetting);
    setPhase('HANDOFF');
  };

  advanceSceneRef.current = advanceScene;

  const handleFreeSwapSD = () => {
    if (!ageAssistEnabled || actor.ageTier !== 'SD' || freeSkipUsed) return;
    soundEngine.play('tap');
    setFreeSkipUsed(true);
    const replacement = pickCardForActor(actorIdx, usedIds);
    setCurrentCard(replacement);
    setUsedIds((prev) => [...prev, replacement.id]);
  };

  const handleActorSkip = () => {
    advanceScene(null, 'Lewat');
  };

  if (phase === 'SETUP') {
    return (
      <GameSetupShell
        gameId="tebak_gaya"
        title="Tebak Gaya"
        icon={<Users className="w-7 h-7" />}
        iconBg="#D55E00"
        iconLip="#A34800"
        onStart={handleStart}
        ruleDeck={ruleDeck}
      >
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
      </GameSetupShell>
    );
  }

  if (phase === 'HANDOFF') {
    return (
      <PrivacyHandoff
        player={actor}
        subtitle={`Aktor · ${sceneIdx + 1}/${TOTAL_SCENES}`}
        warningText="Jangan intip!"
        onUnlock={() => setPhase('ACTOR_REVEAL')}
      />
    );
  }

  if (phase === 'ACTOR_REVEAL') {
    const canFreeSkip = ageAssistEnabled && actor.ageTier === 'SD' && !freeSkipUsed;
    return (
      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <PlayerBadge player={actor} showScore={false} />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
            {currentCard.category} · {currentCard.ageTier}
          </span>
          <span className="text-6xl leading-none" aria-hidden="true">
            {currentCard.emoji}
          </span>
          <div className="mb-prompt-huge text-[#1A2238]">{currentCard.display}</div>


          <div className="w-full max-w-sm flex flex-col gap-2.5">
            <TactileButton
              variant="correct"
              onClick={() => {
                soundEngine.play('tick', { go: true });
                setTimeLeft(timerSetting);
                setPhase('ACTING');
              }}
              className="w-full"
            >
              Mulai Akting
            </TactileButton>
            {canFreeSkip && (
              <TactileButton variant="warn" onClick={handleFreeSwapSD} className="w-full">
                Ganti (SD)
              </TactileButton>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <PlayerBadge player={actor} showScore={false} compact />
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-[#4A5568]">
            Adegan {sceneIdx + 1}/{TOTAL_SCENES}
          </span>
          {timerSetting > 0 && (
            <span
              className={`rounded-xl px-3 py-1.5 text-sm font-black tabular-nums ${
                timeLeft <= 10 ? 'bg-[#D55E00] text-white' : 'bg-[#1A2238] text-white'
              }`}
            >
              {timeLeft} dtk
            </span>
          )}
        </div>
      </div>

      {/* Hidden card curtain with hold-to-peek */}
      <div className="flex-1 mb-surface p-6 flex flex-col items-center justify-center text-center gap-4 min-h-[220px]">
        {isPeeking ? (
          <>
            <span className="text-5xl leading-none" aria-hidden="true">
              {currentCard.emoji}
            </span>
            <div className="mb-card-title text-[#1A2238]">{currentCard.display}</div>
          </>
        ) : (
          <>
            <h2 className="mb-card-title text-[#D55E00]">Peragakan!</h2>
          </>
        )}

        <button
          type="button"
          onPointerDown={() => setIsPeeking(true)}
          onPointerUp={() => setIsPeeking(false)}
          onPointerCancel={() => setIsPeeking(false)}
          onPointerLeave={() => setIsPeeking(false)}
          onContextMenu={(e) => e.preventDefault()}
          className="privacy-handoff-hold min-h-[48px] px-4 rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] text-sm font-extrabold text-[#1A2238] inline-flex items-center gap-2"
        >
          <Eye className="w-4 h-4" />
          {isPeeking ? 'Lepas' : 'Tahan untuk Intip'}
        </button>
      </div>

      {/* 2 big guesser buttons + Skip */}
      <div className="flex flex-col gap-2.5 pb-1">
        <span className="text-xs font-extrabold uppercase tracking-wide text-center text-[#4A5568]">
          Siapa benar?
        </span>
        <div className="grid grid-cols-2 gap-3">
          {guessers.map((gIdx) => {
            const g = players[gIdx];
            return (
              <TactileButton
                key={g.id}
                variant="custom"
                fillColor={g.color}
                lipColor={g.lipColor}
                textColor={g.textColor}
                size="lg"
                onClick={() => advanceScene(gIdx)}
                className="w-full"
              >
                <span aria-hidden="true">{g.symbol}</span>
                <span className="truncate">{g.name}</span>
              </TactileButton>
            );
          })}
        </div>
        <TactileButton variant="neutral" onClick={handleActorSkip} className="w-full">
          <SkipForward className="w-5 h-5" />
          Lewat
        </TactileButton>
      </div>
    </div>
  );
};
