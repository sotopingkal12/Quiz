import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, HelpCircle, SkipForward, Sparkles } from 'lucide-react';
import type { MiniGameProps, PlayerIndex, PromptCard } from '../types/game';
import { useSession } from '../state/sessionStore';
import { getFilteredWords } from '../data/packs';
import {
  getLetterPool,
  getNextSmartHintIndex,
  hasIndonesianVowel,
  isSingleIndonesianWord,
  normalizeIdAffix,
  scrambleWord,
  shuffleArray,
} from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { ClueMicBar } from '../components/ClueMicBar';
import { TactileButton } from '../components/TactileButton';
import { useRuleDeck } from '../components/RuleFlashcards';
import { GameSetupShell } from '../components/GameSetupShell';

type SubMode = 'ABC' | 'SCRAMBLE' | 'ABCD';
type Phase = 'SETUP' | 'PLAYING';

const ABC_CATEGORIES: readonly string[] = [
  'Hewan & Satwa',
  'Makanan & Jajanan',
  'Benda di Rumah',
  'Benda di Sekolah',
  'Buah & Sayuran',
  'Tempat Wisata',
];

const ABC_ROUNDS = 3;
const QUIZ_ROUNDS = 6; // 2 questions per player

export const AbcLimaDasar: React.FC<MiniGameProps> = ({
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

  const [subMode, setSubMode] = useState<SubMode>('ABC');
  const [phase, setPhase] = useState<Phase>('SETUP');
  const ruleDeck = useRuleDeck('abc_lima_dasar');

  // Shared scores
  const [rawScores, setRawScores] = useState<[number, number, number]>([0, 0, 0]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);

  // Sub-mode A: ABC 5 Dasar
  const [abcRound, setAbcRound] = useState<number>(0);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [currentLetter, setCurrentLetter] = useState<string>('A');
  const [abcCategories, setAbcCategories] = useState<string[]>([...ABC_CATEGORIES]);
  const [currentCategory, setCurrentCategory] = useState<string>(ABC_CATEGORIES[0]);
  const [abcTimeLeft, setAbcTimeLeft] = useState<number>(15);
  const quizTimeoutRef = useRef<number | null>(null);
  const [lockedWords, setLockedWords] = useState<string[]>([]);
  const [lockedOwners, setLockedOwners] = useState<PlayerIndex[]>([]);
  const [abcNotice, setAbcNotice] = useState<string | null>(null);

  // Sub-mode B: Acak Huruf / ABCD
  const [quizDeck, setQuizDeck] = useState<PromptCard[]>([]);
  const [quizStep, setQuizStep] = useState<number>(0);
  const [scrambledText, setScrambledText] = useState<string>('');
  const [tilePool, setTilePool] = useState<{ id: number; ch: string; used: boolean }[]>([]);
  const [typedOrder, setTypedOrder] = useState<number[]>([]);
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);
  const [freeHintUsed, setFreeHintUsed] = useState<boolean>(false);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [shuffledChoices, setShuffledChoices] = useState<string[]>([]);

  const activePlayerIdx = (
    subMode === 'ABC'
      ? (turnOffset + turnIndex) % 3
      : (turnOffset + quizStep) % 3
  ) as PlayerIndex;
  const activePlayer = players[activePlayerIdx];
  const currentCard = quizDeck[quizStep % Math.max(1, quizDeck.length)];

  const pickLetterForRound = (roundNum: number): string => {
    const pIdx = ((turnOffset + roundNum) % 3) as PlayerIndex;
    const pool = getLetterPool(
      ageAssistEnabled ? players[pIdx].ageTier : difficultyFilter === 'SMP' ? 'SMP' : 'SD'
    );
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const prepareQuizCard = (card: PromptCard) => {
    const target = card.word.toUpperCase().replace(/[^A-Z]/g, '');
    const scrambled = scrambleWord(target);
    setScrambledText(scrambled);
    setTilePool(Array.from(scrambled).map((ch, id) => ({ id, ch, used: false })));
    setTypedOrder([]);
    setRevealedIndices([]);
    setFreeHintUsed(false);
    setQuizFeedback(null);
    setShuffledChoices(shuffleArray(card.choices));
  };

  const handleStart = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tick', { go: true });
    setRawScores([0, 0, 0]);
    setValidActions([0, 0, 0]);
    setHighlights([]);

    if (subMode === 'ABC') {
      const cats = shuffleArray(ABC_CATEGORIES);
      setAbcCategories(cats);
      setAbcRound(0);
      setTurnIndex(0);
      setCurrentLetter(pickLetterForRound(0));
      setCurrentCategory(cats[0]);
      setLockedWords([]);
      setLockedOwners([]);
      setAbcNotice(null);
      const firstP = players[turnOffset];
      setAbcTimeLeft(ageAssistEnabled && firstP.ageTier === 'SD' ? 18 : 12);
    } else {
      const cards = getFilteredWords(selectedPackIds, difficultyFilter, customPacks, false);
      const selected = cards.slice(0, QUIZ_ROUNDS);
      setQuizDeck(selected);
      setQuizStep(0);
      if (selected[0]) prepareQuizCard(selected[0]);
    }
    setPhase('PLAYING');
  };

  // --- Sub-mode A handlers ---
  const handleAbcWordSubmit = (word: string) => {
    const cleaned = word.trim();
    const lettersOnly = cleaned.replace(/[^a-zA-Z]/g, '');
    if (!isSingleIndonesianWord(cleaned) || lettersOnly.length < 3 || !hasIndonesianVowel(lettersOnly)) {
      soundEngine.play('wrong');
      return { accepted: false, message: '1 kata (≥3 huruf)' };
    }
    if (!cleaned.toUpperCase().startsWith(currentLetter)) {
      soundEngine.play('wrong');
      return { accepted: false, message: `Awal: ${currentLetter}` };
    }
    const norm = normalizeIdAffix(cleaned);
    if (lockedWords.some((w) => normalizeIdAffix(w) === norm)) {
      return { accepted: false, duplicate: true, message: 'Sudah disebut!' };
    }

    const owner = activePlayerIdx;
    setLockedWords((prev) => [...prev, cleaned]);
    setLockedOwners((prev) => [...prev, owner]);
    setRawScores((prev) => {
      const next: [number, number, number] = [...prev];
      next[owner] += 1;
      return next;
    });
    setValidActions((prev) => {
      const next: [number, number, number] = [...prev];
      next[owner] += 1;
      return next;
    });
    setHighlights((prev) => [
      ...prev,
      { label: `${players[owner].name} (${currentLetter}): ${cleaned}`, status: 'correct' },
    ]);
    setAbcNotice('+1 Sah');
    const nextIdx = turnIndex + 1;
    const nextP = players[((turnOffset + nextIdx) % 3) as PlayerIndex];
    setAbcTimeLeft(ageAssistEnabled && nextP.ageTier === 'SD' ? 18 : 12);
    setTurnIndex(nextIdx);
    return { accepted: true };
  };

  const handleAbcUndoLast = () => {
    if (lockedWords.length === 0) return;
    const lastOwner = lockedOwners[lockedOwners.length - 1];
    setLockedWords((prev) => prev.slice(0, -1));
    setLockedOwners((prev) => prev.slice(0, -1));
    setRawScores((prev) => {
      const next: [number, number, number] = [...prev];
      next[lastOwner] = Math.max(0, next[lastOwner] - 1);
      return next;
    });
    setValidActions((prev) => {
      const next: [number, number, number] = [...prev];
      next[lastOwner] = Math.max(0, next[lastOwner] - 1);
      return next;
    });
    setHighlights((prev) => prev.slice(0, -1));
    setTurnIndex((t) => Math.max(0, t - 1));
    setAbcNotice('Kata terakhir dibatalkan.');
  };

  const handleAbcNextRound = () => {
    soundEngine.play('roundOver');
    if (abcRound + 1 >= ABC_ROUNDS) {
      onRoundComplete({
        gameId: 'abc_lima_dasar',
        mode: 'COMPETITIVE',
        rawScores,
        validActions,
        summary: `Permainan ABC 5 Dasar selesai (${ABC_ROUNDS} huruf)! Total ${rawScores[0] + rawScores[1] + rawScores[2]} kata sah.`,
        highlights,
      });
      return;
    }
    const nextRound = abcRound + 1;
    setAbcRound(nextRound);
    setCurrentLetter(pickLetterForRound(nextRound));
    setCurrentCategory(abcCategories[nextRound % abcCategories.length] ?? ABC_CATEGORIES[0]);
    const nextStarter = ((turnOffset + nextRound) % 3) as PlayerIndex;
    setTurnIndex(nextRound);
    setAbcTimeLeft(ageAssistEnabled && players[nextStarter].ageTier === 'SD' ? 18 : 12);
    setLockedWords([]);
    setLockedOwners([]);
    setAbcNotice(null);
  };

  // --- Sub-mode B handlers ---
  const targetClean = useMemo(
    () => (currentCard ? currentCard.word.toUpperCase().replace(/[^A-Z]/g, '') : ''),
    [currentCard]
  );

  const builtWord = typedOrder.map((tileId) => tilePool[tileId]?.ch ?? '').join('');

  useEffect(() => {
    return () => {
      if (quizTimeoutRef.current !== null) {
        window.clearTimeout(quizTimeoutRef.current);
      }
    };
  }, []);

  // Per-turn timer for ABC mode (prevents stalling)
  useEffect(() => {
    if (phase !== 'PLAYING' || subMode !== 'ABC' || isPaused) return;
    if (abcTimeLeft <= 0) {
      soundEngine.play('skip');
      const nextIdx = turnIndex + 1;
      const nextP = players[((turnOffset + nextIdx) % 3) as PlayerIndex];
      setAbcNotice('Waktu habis');
      setTurnIndex(nextIdx);
      setAbcTimeLeft(ageAssistEnabled && nextP.ageTier === 'SD' ? 18 : 12);
      return;
    }
    if (abcTimeLeft <= 3) {
      soundEngine.play('tick', { haptic: false });
    }
    const id = window.setTimeout(() => {
      setAbcTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, subMode, isPaused, abcTimeLeft, turnIndex, turnOffset, players, ageAssistEnabled]);

  const advanceQuiz = (pointsDelta: number, status: 'correct' | 'skip', note: string) => {
    if (!currentCard) return;
    const nextScores: [number, number, number] = [...rawScores];
    nextScores[activePlayerIdx] += pointsDelta;
    const nextActions: [number, number, number] = [...validActions];
    if (status === 'correct') {
      nextActions[activePlayerIdx] += 1;
    }
    const nextHighlights = [
      ...highlights,
      { label: `${activePlayer.name}: ${currentCard.display} · ${note}`, status },
    ];

    setRawScores(nextScores);
    setValidActions(nextActions);
    setHighlights(nextHighlights);

    if (quizTimeoutRef.current !== null) {
      window.clearTimeout(quizTimeoutRef.current);
    }
    quizTimeoutRef.current = window.setTimeout(() => {
      if (quizStep + 1 >= quizDeck.length) {
        onRoundComplete({
          gameId: 'abc_lima_dasar',
          mode: 'COMPETITIVE',
          rawScores: nextScores,
          validActions: nextActions,
          summary: `${subMode === 'SCRAMBLE' ? 'Acak Huruf' : 'Kuis ABCD'} selesai (${quizDeck.length} soal)!`,
          highlights: nextHighlights,
        });
        return;
      }
      const nextStep = quizStep + 1;
      setQuizStep(nextStep);
      prepareQuizCard(quizDeck[nextStep]);
    }, 550);
  };

  const handleTileTap = (tileId: number) => {
    if (quizFeedback) return;
    soundEngine.play('tap');
    const tile = tilePool[tileId];
    if (!tile || tile.used) return;
    const nextPool = tilePool.map((t) => (t.id === tileId ? { ...t, used: true } : t));
    const nextOrder = [...typedOrder, tileId];
    setTilePool(nextPool);
    setTypedOrder(nextOrder);

    if (nextOrder.length === targetClean.length) {
      const attempt = nextOrder.map((id) => nextPool[id].ch).join('');
      if (attempt === targetClean) {
        soundEngine.play('correct');
        const isPenaltyHint =
          revealedIndices.length > 0 && !(activePlayer.ageTier === 'SD' && ageAssistEnabled && freeHintUsed && revealedIndices.length === 1);
        const pts = isPenaltyHint ? 1 : 2;
        setQuizFeedback(`Benar! +${pts} poin`);
        advanceQuiz(pts, 'correct', `Benar (+${pts})`);
      } else {
        soundEngine.play('skip');
        setQuizFeedback('Belum tepat');
        window.setTimeout(() => {
          setQuizFeedback(null);
          setTilePool((prev) => prev.map((t) => ({ ...t, used: false })));
          setTypedOrder([]);
        }, 650);
      }
    }
  };

  const handleRemoveLastTile = () => {
    if (typedOrder.length === 0 || quizFeedback) return;
    soundEngine.play('tap');
    const lastId = typedOrder[typedOrder.length - 1];
    setTypedOrder((prev) => prev.slice(0, -1));
    setTilePool((prev) => prev.map((t) => (t.id === lastId ? { ...t, used: false } : t)));
  };

  const handleSmartHint = () => {
    if (!targetClean || quizFeedback) return;
    const nextIdx = getNextSmartHintIndex(targetClean, revealedIndices);
    if (nextIdx === null) return;
    soundEngine.play('tap');
    const isFreeForSD = activePlayer.ageTier === 'SD' && ageAssistEnabled && !freeHintUsed;
    if (isFreeForSD) setFreeHintUsed(true);
    setRevealedIndices((prev) => [...prev, nextIdx]);
  };

  const handleChoicePick = (choice: string) => {
    if (quizFeedback || !currentCard) return;
    if (choice === currentCard.display) {
      soundEngine.play('correct');
      setQuizFeedback('Benar! +2 poin');
      advanceQuiz(2, 'correct', 'Benar (+2)');
    } else {
      soundEngine.play('skip');
      setQuizFeedback(`Jawabannya: ${currentCard.display}`);
      advanceQuiz(0, 'skip', 'Salah');
    }
  };

  if (phase === 'SETUP') {
    return (
      <GameSetupShell
        gameId="abc_lima_dasar"
        title="ABC 5 Dasar"
        icon={<Sparkles className="w-7 h-7" />}
        iconBg="#E69F00"
        iconColor="#1A2238"
        iconLip="#B57D00"
        onStart={handleStart}
        ruleDeck={ruleDeck}
      >
        <div className="grid grid-cols-3 gap-2 w-full">
          {(
            [
              { id: 'ABC', label: 'ABC 5 Dasar' },
              { id: 'SCRAMBLE', label: 'Acak Huruf' },
              { id: 'ABCD', label: 'Kuis ABCD' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                setSubMode(opt.id);
              }}
              className={`min-h-[48px] px-2 rounded-xl text-xs font-extrabold border-2 transition-colors ${
                subMode === opt.id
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

  if (subMode === 'ABC') {
    return (
      <div className="flex-1 flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          {players.map((p, idx) => (
            <PlayerBadge
              key={p.id}
              player={{ ...p, score: rawScores[idx] }}
              active={idx === activePlayerIdx}
              compact
            />
          ))}
        </div>

        <div className="mb-surface p-5 text-center flex flex-col items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
            Huruf {abcRound + 1} / {ABC_ROUNDS} · ⏱ {abcTimeLeft} dtk · {currentCategory}
          </span>
          <div className="mb-countdown text-[#0072B2]">{currentLetter}</div>

          {abcNotice && (
            <p className="text-xs font-bold text-[#007354]">{abcNotice}</p>
          )}
        </div>

        <ClueMicBar
          lockedWords={lockedWords}
          placeholder={`Awal ${currentLetter}...`}
          onWordSubmit={handleAbcWordSubmit}
          onUndoLast={handleAbcUndoLast}
        />

        <div className="grid grid-cols-2 gap-3 mt-auto pt-2">
          <TactileButton
            variant="warn"
            onClick={() => {
              soundEngine.play('skip');
              setAbcNotice(`${activePlayer.name} melewati giliran.`);
              setTurnIndex((t) => t + 1);
            }}
          >
            <SkipForward className="w-5 h-5" />
            Lewat
          </TactileButton>
          <TactileButton variant="primary" onClick={handleAbcNextRound}>
            <Check className="w-5 h-5" />
            {abcRound + 1 >= ABC_ROUNDS ? 'Selesai' : 'Huruf Baru'}
          </TactileButton>
        </div>
      </div>
    );
  }

  // Sub-mode B: Acak Huruf / Kuis ABCD
  return (
    <div className="flex-1 flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {players.map((p, idx) => (
          <PlayerBadge
            key={p.id}
            player={{ ...p, score: rawScores[idx] }}
            active={idx === activePlayerIdx}
            compact
          />
        ))}
      </div>

      <div className="mb-surface p-5 text-center flex flex-col items-center gap-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
          Soal {quizStep + 1} / {quizDeck.length} · Giliran {activePlayer.name}
        </span>
        <span className="text-5xl leading-none" aria-hidden="true">
          {currentCard?.emoji ?? '✨'}
        </span>
        <p className="text-sm font-bold text-[#4A5568] max-w-sm">{currentCard?.hint}</p>

        {quizFeedback && (
          <div className="rounded-xl bg-[#0072B2] text-white px-4 py-1.5 text-sm font-extrabold">
            {quizFeedback}
          </div>
        )}

        {subMode === 'SCRAMBLE' ? (
          <div className="w-full flex flex-col items-center gap-3 pt-1">
            {/* Revealed Smart Hint preview */}
            <div className="flex flex-wrap justify-center gap-1.5">
              {Array.from(targetClean).map((ch, i) => {
                const shown = revealedIndices.includes(i);
                const typedChar = builtWord[i];
                return (
                  <span
                    key={`slot-${i}`}
                    className={`w-9 h-10 rounded-xl border-2 flex items-center justify-center text-base font-black ${
                      typedChar
                        ? 'bg-[#0072B2] border-[#005586] text-white'
                        : shown
                        ? 'bg-[#E69F00]/20 border-[#E69F00] text-[#1A2238]'
                        : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#4A5568]'
                    }`}
                  >
                    {typedChar ?? (shown ? ch : '_')}
                  </span>
                );
              })}
            </div>

            <span className="sr-only">{scrambledText}</span>

            {/* Tappable scrambled tiles */}
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {tilePool.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  disabled={tile.used || Boolean(quizFeedback)}
                  onClick={() => handleTileTap(tile.id)}
                  className="min-w-[44px] min-h-[48px] rounded-xl bg-white border-2 border-[#E2E8F0] shadow-[0_3px_0_#CBD5E1] text-lg font-black text-[#1A2238] disabled:opacity-30 active:translate-y-0.5 active:shadow-none"
                >
                  {tile.ch}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleRemoveLastTile}
                disabled={typedOrder.length === 0 || Boolean(quizFeedback)}
                className="min-h-[42px] px-3 rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] text-xs font-extrabold text-[#4A5568] disabled:opacity-40"
              >
                Hapus Huruf
              </button>
              <button
                type="button"
                onClick={handleSmartHint}
                disabled={
                  Boolean(quizFeedback) ||
                  getNextSmartHintIndex(targetClean, revealedIndices) === null
                }
                className="min-h-[42px] px-3 rounded-xl border-2 border-[#E69F00] bg-[#E69F00]/15 text-xs font-extrabold text-[#1A2238] inline-flex items-center gap-1 disabled:opacity-40"
              >
                <HelpCircle className="w-4 h-4" />
                {activePlayer.ageTier === 'SD' && ageAssistEnabled && !freeHintUsed
                  ? 'Bantuan SD'
                  : 'Bantuan'}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('skip');
                  setQuizFeedback(`Jawabannya: ${currentCard.display}`);
                  advanceQuiz(0, 'skip', 'Lewat');
                }}
                disabled={Boolean(quizFeedback)}
                className="min-h-[42px] px-3 rounded-xl border-2 border-[#E2E8F0] bg-white text-xs font-extrabold text-[#4A5568]"
              >
                Lewat
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full pt-2">
            {shuffledChoices.map((choice, idx) => (
              <TactileButton
                key={`${choice}-${idx}`}
                variant="neutral"
                disabled={Boolean(quizFeedback)}
                onClick={() => handleChoicePick(choice)}
                className="w-full justify-start text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-[#0072B2] text-white text-xs font-black flex items-center justify-center shrink-0">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span className="truncate">{choice}</span>
              </TactileButton>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
