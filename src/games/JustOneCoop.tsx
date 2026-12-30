import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import type { MiniGameProps, PlayerIndex, PromptCard } from '../types/game';
import { getFilteredWords } from '../data/packs';
import { useSession } from '../state/sessionStore';
import { createSpeechController, isSpeechAvailable } from '../utils/speechEngine';
import { isSingleIndonesianWord, normalizeIdAffix } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { TactileButton } from '../components/TactileButton';

type Phase =
  | 'SETUP'
  | 'HANDOFF_CLUE'
  | 'ENTER_CLUES'
  | 'HANDOFF_REVIEW'
  | 'REVIEW_CLUES'
  | 'ALL_CANCELED'
  | 'HANDOFF_GUESS'
  | 'GUESS'
  | 'ROUND_FEEDBACK';

interface ClueEntry {
  id: string;
  authorId: PlayerIndex;
  text: string;
  norm: string;
  autoFlagReason: string | null;
  canceled: boolean;
}

const TOTAL_ROUNDS = 6; // 2 Guesser turns each
const MAX_CONSECUTIVE_REDRAWS = 2;

function getTargetNorms(card: PromptCard): string[] {
  const parts = card.display
    .split(/\s+/)
    .map((part) => normalizeIdAffix(part))
    .filter((p) => p.length >= 2);
  const full = normalizeIdAffix(card.display);
  const word = normalizeIdAffix(card.word);
  return Array.from(new Set([full, word, ...parts].filter(Boolean)));
}

function autoFlagClues(entries: Omit<ClueEntry, 'autoFlagReason' | 'canceled'>[], target: PromptCard): ClueEntry[] {
  const targetNorms = getTargetNorms(target);
  const targetDisplayLower = target.display.toLowerCase().replace(/[^a-z0-9]/g, '');

  // Count how many times each normalized clue appears
  const counts = new Map<string, number>();
  for (const e of entries) {
    counts.set(e.norm, (counts.get(e.norm) ?? 0) + 1);
  }

  return entries.map((e) => {
    const rawCompact = e.text.toLowerCase().replace(/[^a-z0-9]/g, '');
    const isTargetLeak =
      targetNorms.includes(e.norm) ||
      rawCompact === targetDisplayLower ||
      target.display
        .toLowerCase()
        .split(/\s+/)
        .some((tok) => tok.replace(/[^a-z0-9]/g, '') === rawCompact && rawCompact.length >= 3);

    if (isTargetLeak) {
      return {
        ...e,
        autoFlagReason: 'Mirip kata rahasia',
        canceled: true,
      };
    }

    if ((counts.get(e.norm) ?? 0) > 1) {
      return {
        ...e,
        autoFlagReason: 'Kembar / akar kata sama',
        canceled: true,
      };
    }

    return {
      ...e,
      autoFlagReason: null,
      canceled: false,
    };
  });
}

export const JustOneCoop: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  selectedPackIds,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const { state } = useSession();
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [deck, setDeck] = useState<PromptCard[]>([]);
  const [deckCursor, setDeckCursor] = useState<number>(0);
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [clueStep, setClueStep] = useState<0 | 1>(0);
  const [consecutiveRedraws, setConsecutiveRedraws] = useState<number>(0);

  const [clueOne, setClueOne] = useState<string>('');
  const [clueTwo, setClueTwo] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [micTarget, setMicTarget] = useState<1 | 2 | null>(null);
  const [micAvailable, setMicAvailable] = useState<boolean>(() => isSpeechAvailable());

  const [clues, setClues] = useState<ClueEntry[]>([]);
  const [useTypedGuess, setUseTypedGuess] = useState<boolean>(false);
  const [typedGuess, setTypedGuess] = useState<string>('');

  const [teamScore, setTeamScore] = useState<number>(0);
  const [lastOutcome, setLastOutcome] = useState<{ status: 'correct' | 'wrong' | 'skip'; word: string; note: string } | null>(null);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);

  const speechRef = useRef<ReturnType<typeof createSpeechController> | null>(null);

  const abortMic = useCallback(() => {
    speechRef.current?.abortCleanly();
    setMicTarget(null);
  }, []);

  useEffect(() => {
    speechRef.current = createSpeechController();
    const updateOnline = () => setMicAvailable(isSpeechAvailable());
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      speechRef.current?.abortCleanly();
    };
  }, []);

  useEffect(() => {
    if (isPaused) abortMic();
  }, [isPaused, abortMic]);

  const guesserIdx = ((turnOffset + roundIdx) % 3) as PlayerIndex;
  const guesser = players[guesserIdx];

  const clueGiverIds = useMemo<[PlayerIndex, PlayerIndex]>(() => {
    const others = ([0, 1, 2] as PlayerIndex[]).filter((id) => id !== guesserIdx);
    return [others[0], others[1]];
  }, [guesserIdx]);

  const activeClueGiverId = clueGiverIds[clueStep];
  const activeClueGiver = players[activeClueGiverId];
  const currentCard = deck[deckCursor] ?? deck[0] ?? null;

  const survivingClues = useMemo(() => clues.filter((c) => !c.canceled), [clues]);

  const prepareDeck = useCallback(() => {
    const hasSD = players.some((p) => p.ageTier === 'SD');
    const cards = getFilteredWords(
      selectedPackIds,
      difficultyFilter,
      state.customPacks,
      ageAssistEnabled && hasSD
    );
    return cards;
  }, [players, selectedPackIds, difficultyFilter, state.customPacks, ageAssistEnabled]);

  const startGame = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    abortMic();
    const cards = prepareDeck();
    setDeck(cards);
    setDeckCursor(0);
    setRoundIdx(0);
    setClueStep(0);
    setConsecutiveRedraws(0);
    setClueOne('');
    setClueTwo('');
    setFormError(null);
    setClues([]);
    setTeamScore(0);
    setHighlights([]);
    setValidActions([0, 0, 0]);
    setLastOutcome(null);
    setTypedGuess('');
    setPhase('HANDOFF_CLUE');
  };

  const handleStartMic = (slot: 1 | 2) => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    if (micTarget === slot) {
      abortMic();
      return;
    }
    setFormError(null);
    setMicTarget(slot);
    const ok = speechRef.current?.start({
      onResult: (transcript) => {
        const firstWord = transcript.trim().split(/\s+/)[0]?.replace(/[^a-zA-Z-]/g, '') ?? '';
        if (firstWord) {
          if (slot === 1) setClueOne(firstWord);
          else setClueTwo(firstWord);
          soundEngine.play('correct');
        } else {
          setFormError('Ucapkan 1 kata yang jelas.');
        }
      },
      onError: (msg) => {
        setFormError(msg);
      },
      onEnd: () => {
        setMicTarget(null);
      },
    });
    if (!ok) setMicTarget(null);
  };

  const handleSubmitClues = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard) return;

    const c1 = clueOne.trim();
    const c2 = clueTwo.trim();

    if (!c1 || !c2) {
      soundEngine.play('skip');
      setFormError('Isi 2 petunjuk terlebih dahulu.');
      return;
    }
    if (!isSingleIndonesianWord(c1) || !isSingleIndonesianWord(c2)) {
      soundEngine.play('skip');
      setFormError('Setiap petunjuk wajib 1 kata (boleh kata ulang seperti kupu-kupu).');
      return;
    }

    const n1 = normalizeIdAffix(c1);
    const n2 = normalizeIdAffix(c2);
    if (c1.toLowerCase() === c2.toLowerCase() || (n1 && n1 === n2)) {
      soundEngine.play('skip');
      setFormError('2 petunjukmu tidak boleh sama atau berakar kata kembar!');
      return;
    }

    abortMic();
    soundEngine.play('correct');

    const newEntries: Omit<ClueEntry, 'autoFlagReason' | 'canceled'>[] = [
      { id: `${roundIdx}-${activeClueGiverId}-1`, authorId: activeClueGiverId, text: c1, norm: n1 },
      { id: `${roundIdx}-${activeClueGiverId}-2`, authorId: activeClueGiverId, text: c2, norm: n2 },
    ];

    setValidActions((prev) => {
      const next = [...prev] as [number, number, number];
      next[activeClueGiverId] += 1;
      return next;
    });

    setClueOne('');
    setClueTwo('');
    setFormError(null);

    if (clueStep === 0) {
      setClues(
        newEntries.map((item) => ({
          ...item,
          autoFlagReason: null,
          canceled: false,
        }))
      );
      setClueStep(1);
      setPhase('HANDOFF_CLUE');
    } else {
      const combined = [
        ...clues.map(({ id, authorId, text, norm }) => ({ id, authorId, text, norm })),
        ...newEntries,
      ];
      const reviewed = autoFlagClues(combined, currentCard);
      setClues(reviewed);
      setPhase('HANDOFF_REVIEW');
    }
  };

  const toggleClueCancel = (clueId: string) => {
    soundEngine.play('tap');
    setClues((prev) =>
      prev.map((item) => (item.id === clueId ? { ...item, canceled: !item.canceled } : item))
    );
  };

  const handleConfirmReview = () => {
    abortMic();
    if (survivingClues.length === 0) {
      soundEngine.play('skip');
      setPhase('ALL_CANCELED');
      return;
    }
    soundEngine.play('tap');
    setTypedGuess('');
    setPhase('HANDOFF_GUESS');
  };

  const handleRedrawAfterAllCanceled = () => {
    soundEngine.play('tap');
    if (consecutiveRedraws >= MAX_CONSECUTIVE_REDRAWS) {
      // Advance cleanly with 0 penalty after max 2 consecutive redraws
      setConsecutiveRedraws(0);
      setHighlights((prev) => [
        ...prev,
        { label: `R${roundIdx + 1}: ${currentCard?.display ?? '-'} (auto-pass 2× bentrok)`, status: 'skip' },
      ]);
      finishRoundOrNext(teamScore, [
        ...highlights,
        { label: `R${roundIdx + 1}: ${currentCard?.display ?? '-'} (auto-pass 2× bentrok)`, status: 'skip' },
      ]);
      return;
    }

    setConsecutiveRedraws((prev) => prev + 1);
    setDeckCursor((prev) => (deck.length > 0 ? (prev + 1) % deck.length : 0));
    setClueStep(0);
    setClues([]);
    setClueOne('');
    setClueTwo('');
    setFormError(null);
    setPhase('HANDOFF_CLUE');
  };

  const finishRoundOrNext = (
    updatedScore: number,
    updatedHighlights: { label: string; status: 'correct' | 'skip' | 'info' }[]
  ) => {
    if (roundIdx + 1 >= TOTAL_ROUNDS) {
      soundEngine.play('roundOver');
      onRoundComplete({
        gameId: 'just_one_coop',
        mode: 'COOP',
        rawScores: [updatedScore, updatedScore, updatedScore],
        validActions,
        coopScore: updatedScore,
        coopMaxScore: TOTAL_ROUNDS,
        summary: `Tim menebak benar ${updatedScore} dari ${TOTAL_ROUNDS} kata bersama!`,
        highlights: updatedHighlights,
      });
      return;
    }

    setRoundIdx((prev) => prev + 1);
    setDeckCursor((prev) => (deck.length > 0 ? (prev + 1) % deck.length : 0));
    setClueStep(0);
    setConsecutiveRedraws(0);
    setClues([]);
    setClueOne('');
    setClueTwo('');
    setTypedGuess('');
    setFormError(null);
    setPhase('HANDOFF_CLUE');
  };

  const resolveGuess = (status: 'correct' | 'wrong' | 'skip', customNote?: string) => {
    if (!currentCard) return;
    setValidActions((prev) => {
      const next = [...prev] as [number, number, number];
      next[guesserIdx] += 1;
      return next;
    });

    const isCorrect = status === 'correct';
    if (isCorrect) {
      soundEngine.play('correct');
      soundEngine.vibrate(35);
    } else {
      soundEngine.play('skip');
    }

    const nextScore = isCorrect ? teamScore + 1 : teamScore;
    setTeamScore(nextScore);

    const statusLabel = isCorrect ? 'Benar!' : status === 'skip' ? 'Dilewati' : 'Belum tepat';
    const note =
      customNote ??
      (isCorrect
        ? 'Keren! Kerja sama tim berbuah +1 poin tim.'
        : status === 'skip'
        ? 'Tidak masalah, lanjut ke kata berikutnya.'
        : 'Hampir! Yuk lanjut ke kata berikutnya.');

    const entry: { label: string; status: 'correct' | 'skip' | 'info' } = {
      label: `R${roundIdx + 1}: ${currentCard.display} — ${statusLabel}`,
      status: isCorrect ? 'correct' : 'skip',
    };
    const nextHighlights = [...highlights, entry];
    setHighlights(nextHighlights);
    setLastOutcome({ status, word: currentCard.display, note });
    setPhase('ROUND_FEEDBACK');
  };

  const handleCheckTypedGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard || !typedGuess.trim()) return;
    const gNorm = normalizeIdAffix(typedGuess);
    const tFull = normalizeIdAffix(currentCard.display);
    const tWord = normalizeIdAffix(currentCard.word);
    const gCompact = typedGuess.toLowerCase().replace(/[^a-z0-9]/g, '');
    const tCompact = currentCard.display.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (gCompact === tCompact || gNorm === tFull || gNorm === tWord) {
      resolveGuess('correct', `Jawaban ketik "${typedGuess.trim()}" tepat!`);
    } else {
      resolveGuess('wrong', `Tebakan "${typedGuess.trim()}" belum cocok dengan "${currentCard.display}".`);
    }
  };

  if (phase === 'SETUP') {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <section className="mb-surface p-5 flex flex-col gap-3 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#E69F00] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#B57D00]">
            <Sparkles className="w-7 h-7" />
          </div>
          <h1 className="mb-card-title text-[#1A2238]">Just One Co-op</h1>
          <p className="text-sm font-semibold text-[#4A5568]">
            Main kompak 3 pemain selama <strong>{TOTAL_ROUNDS} ronde</strong>! Setiap ronde, 2 pemberi
            petunjuk menulis masing-masing <strong>2 kata berbeda</strong> (total 4 petunjuk). Kata
            yang kembar atau mirip jawaban akan dicoret sebelum penebak melihatnya!
          </p>
        </section>

        <section className="mb-surface p-4 flex flex-col gap-2.5 text-sm font-semibold text-[#4A5568]">
          <div className="font-black text-[#1A2238]">Aturan Singkat 3 Pemain</div>
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li>Setiap petunjuk wajib 1 kata (kata ulang seperti <strong>kupu-kupu</strong> sah).</li>
            <li>Petunjuk kembar atau bocor akar kata otomatis ditandai di layar Cek Petunjuk.</li>
            <li>Jika semua 4 petunjuk bentrok, ronde di-pass otomatis tanpa penalti!</li>
            <li>Penebak menjawab secara lisan, lalu juri menekan Benar / Salah / Lewati.</li>
          </ul>
        </section>

        <div className="grid grid-cols-3 gap-2">
          {players.map((p) => (
            <PlayerBadge key={p.id} player={p} compact showScore={false} />
          ))}
        </div>

        <TactileButton variant="correct" size="lg" onClick={startGame}>
          <Play className="w-5 h-5" />
          Mulai Just One ({TOTAL_ROUNDS} Ronde)
        </TactileButton>
      </div>
    );
  }

  if (phase === 'HANDOFF_CLUE' && currentCard) {
    return (
      <PrivacyHandoff
        player={activeClueGiver}
        subtitle={`Pemberi Petunjuk ${clueStep + 1}/2 untuk ${guesser.name}`}
        warningText={`${guesser.name} (Penebak) jangan melihat layar!`}
        onUnlock={() => setPhase('ENTER_CLUES')}
      />
    );
  }

  if (phase === 'HANDOFF_REVIEW' && currentCard) {
    return (
      <PrivacyHandoff
        player={players[clueGiverIds[0]]}
        subtitle={`Cek Petunjuk Bersama ${players[clueGiverIds[1]].name}`}
        warningText={`${guesser.name} (Penebak) tetap tutup mata dulu ya!`}
        buttonLabel="Buka Layar Cek Petunjuk"
        onUnlock={() => setPhase('REVIEW_CLUES')}
      />
    );
  }

  if (phase === 'HANDOFF_GUESS' && currentCard) {
    return (
      <PrivacyHandoff
        player={guesser}
        subtitle={`Saatnya Menebak! (${survivingClues.length} petunjuk tersisa)`}
        warningText="Pemberi petunjuk jangan memberi kode tambahan."
        onUnlock={() => setPhase('GUESS')}
      />
    );
  }

  if (phase === 'ENTER_CLUES' && currentCard) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#4A5568]">
          <span>Ronde {roundIdx + 1} / {TOTAL_ROUNDS}</span>
          <span className="rounded-lg bg-[#009E73]/15 text-[#007354] px-2.5 py-1">
            Skor Tim: {teamScore}
          </span>
        </div>

        <PlayerBadge player={activeClueGiver} active showScore={false} />

        <section className="mb-surface p-5 text-center flex flex-col gap-1.5 border-2 border-[#0072B2]/30">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#0072B2]">
            Kata Rahasia ({currentCard.category})
          </span>
          <div className="text-3xl font-black text-[#1A2238]">
            {currentCard.emoji} {currentCard.display}
          </div>
          <span className="text-xs font-semibold text-[#4A5568]">
            Tulis 2 petunjuk berbeda (1 kata tiap petunjuk) untuk {guesser.name}.
          </span>
        </section>

        <form onSubmit={handleSubmitClues} className="mb-surface p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="jo-clue-1" className="text-xs font-extrabold text-[#4A5568]">
              Petunjuk 1
            </label>
            <div className="flex items-center gap-2">
              <input
                id="jo-clue-1"
                type="text"
                value={clueOne}
                onChange={(e) => {
                  setClueOne(e.target.value);
                  setFormError(null);
                }}
                placeholder="Contoh: belang"
                autoComplete="off"
                className="flex-1 min-h-[50px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3.5 text-base font-extrabold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
              />
              {micAvailable && (
                <button
                  type="button"
                  onClick={() => handleStartMic(1)}
                  aria-label="Dikte Petunjuk 1"
                  className={`min-w-[50px] min-h-[50px] rounded-xl border-2 flex items-center justify-center ${
                    micTarget === 1
                      ? 'bg-[#D55E00] border-[#A34800] text-white'
                      : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#0072B2]'
                  }`}
                >
                  {micTarget === 1 ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="jo-clue-2" className="text-xs font-extrabold text-[#4A5568]">
              Petunjuk 2
            </label>
            <div className="flex items-center gap-2">
              <input
                id="jo-clue-2"
                type="text"
                value={clueTwo}
                onChange={(e) => {
                  setClueTwo(e.target.value);
                  setFormError(null);
                }}
                placeholder="Contoh: buas"
                autoComplete="off"
                className="flex-1 min-h-[50px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3.5 text-base font-extrabold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
              />
              {micAvailable && (
                <button
                  type="button"
                  onClick={() => handleStartMic(2)}
                  aria-label="Dikte Petunjuk 2"
                  className={`min-w-[50px] min-h-[50px] rounded-xl border-2 flex items-center justify-center ${
                    micTarget === 2
                      ? 'bg-[#D55E00] border-[#A34800] text-white'
                      : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#0072B2]'
                  }`}
                >
                  {micTarget === 2 ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              )}
            </div>
          </div>

          {formError && (
            <p className="rounded-xl bg-[#D55E00]/12 px-3 py-2 text-xs font-extrabold text-[#D55E00]">
              {formError}
            </p>
          )}

          <TactileButton type="submit" variant="primary" size="lg">
            <Check className="w-5 h-5" />
            {clueStep === 0 ? 'Kunci & Oper ke Pemberi 2' : 'Kunci & Cek Petunjuk'}
          </TactileButton>
        </form>
      </div>
    );
  }

  if (phase === 'REVIEW_CLUES' && currentCard) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <section className="mb-surface p-4 flex flex-col gap-1 text-center">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
            Cek Petunjuk Bersama (Ronde {roundIdx + 1}/{TOTAL_ROUNDS})
          </span>
          <div className="text-xl font-black text-[#1A2238]">
            Target: {currentCard.emoji} {currentCard.display}
          </div>
          <p className="text-xs font-semibold text-[#4A5568]">
            Petunjuk kembar atau bocor otomatis dicoret. Ketuk kartu untuk coret / pulihkan manual.
          </p>
        </section>

        <div className="grid grid-cols-2 gap-2.5">
          {clues.map((item) => {
            const author = players[item.authorId];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleClueCancel(item.id)}
                className={`rounded-2xl border-2 p-3.5 text-left flex flex-col gap-1.5 transition-colors ${
                  item.canceled
                    ? 'bg-[#D55E00]/10 border-[#D55E00] text-[#A34800]'
                    : 'bg-white border-[#009E73] text-[#1A2238]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold text-[#4A5568]">
                    {author.symbol} {author.name}
                  </span>
                  {item.canceled ? (
                    <X className="w-4 h-4 text-[#D55E00] shrink-0" />
                  ) : (
                    <Check className="w-4 h-4 text-[#009E73] shrink-0" />
                  )}
                </div>
                <span className={`text-lg font-black break-words ${item.canceled ? 'line-through opacity-75' : ''}`}>
                  {item.text}
                </span>
                {item.autoFlagReason ? (
                  <span className="text-[10px] font-extrabold text-[#D55E00]">{item.autoFlagReason}</span>
                ) : (
                  <span className="text-[10px] font-bold text-[#4A5568]">
                    {item.canceled ? 'Dicoret manual' : 'Aman dipakai'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="text-center text-sm font-black text-[#1A2238]">
          Petunjuk tersisa: <span className={survivingClues.length === 0 ? 'text-[#D55E00]' : 'text-[#009E73]'}>{survivingClues.length} / 4</span>
        </div>

        <TactileButton
          variant={survivingClues.length === 0 ? 'warn' : 'correct'}
          size="lg"
          onClick={handleConfirmReview}
        >
          {survivingClues.length === 0 ? 'Lihat Hasil Bentrok' : `Berikan ke ${guesser.name}`}
        </TactileButton>
      </div>
    );
  }

  if (phase === 'ALL_CANCELED') {
    const reachedLimit = consecutiveRedraws >= MAX_CONSECUTIVE_REDRAWS;
    return (
      <div className="flex flex-col gap-4 pb-6">
        <section className="mb-surface p-6 text-center flex flex-col items-center gap-3 border-2 border-[#E69F00]">
          <div className="w-16 h-16 rounded-full bg-[#E69F00] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#B57D00]">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="mb-card-title text-[#1A2238]">SEMUA PETUNJUK BENTROK!</h2>
          <p className="text-sm font-semibold text-[#4A5568]">
            {reachedLimit
              ? 'Sudah 2 kali berturut-turut semua petunjuk bentrok. Ronde ini di-pass otomatis tanpa penalti!'
              : 'Wah, kompak banget sampai keempat petunjuk kena coret semua! Ambil kata baru tanpa penalti.'}
          </p>
        </section>

        <TactileButton variant="primary" size="lg" onClick={handleRedrawAfterAllCanceled}>
          <RefreshCw className="w-5 h-5" />
          {reachedLimit ? 'Lanjut Ronde Berikutnya' : 'Ganti Kata Baru (Gratis)'}
        </TactileButton>
      </div>
    );
  }

  if (phase === 'GUESS' && currentCard) {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#4A5568]">
          <span>Ronde {roundIdx + 1} / {TOTAL_ROUNDS}</span>
          <span className="rounded-lg bg-[#009E73]/15 text-[#007354] px-2.5 py-1">
            Skor Tim: {teamScore}
          </span>
        </div>

        <PlayerBadge player={guesser} active showScore={false} />

        <section className="mb-surface p-5 flex flex-col gap-3">
          <div className="text-center">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0072B2]">
              Petunjuk untuk {guesser.name}
            </span>
            <div className="text-sm font-bold text-[#4A5568]">Kategori: {currentCard.category}</div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {survivingClues.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border-2 border-[#0072B2] bg-[#0072B2]/10 p-3.5 text-center text-xl font-black text-[#1A2238] break-words"
              >
                {item.text}
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-extrabold text-[#4A5568]">
            {useTypedGuess ? 'Mode ketik jawaban aktif' : 'Jawab lisan, lalu juri menilai:'}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('tap');
              setUseTypedGuess((prev) => !prev);
            }}
            className="text-xs font-extrabold text-[#0072B2] underline"
          >
            {useTypedGuess ? 'Pakai Tombol Juri' : 'Tebak Ketik (Opsional)'}
          </button>
        </div>

        {useTypedGuess ? (
          <form onSubmit={handleCheckTypedGuess} className="mb-surface p-4 flex flex-col gap-3">
            <input
              type="text"
              value={typedGuess}
              onChange={(e) => setTypedGuess(e.target.value)}
              placeholder="Ketik tebakanmu..."
              autoComplete="off"
              className="min-h-[52px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3.5 text-base font-extrabold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <TactileButton type="submit" variant="correct">
                <Check className="w-5 h-5" />
                Cek Jawaban
              </TactileButton>
              <TactileButton type="button" variant="neutral" onClick={() => resolveGuess('skip')}>
                <SkipForward className="w-5 h-5" />
                Lewati
              </TactileButton>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <TactileButton variant="correct" onClick={() => resolveGuess('correct')}>
              <Check className="w-5 h-5" />
              Benar
            </TactileButton>
            <TactileButton variant="danger" onClick={() => resolveGuess('wrong')}>
              <X className="w-5 h-5" />
              Salah
            </TactileButton>
            <TactileButton variant="warn" onClick={() => resolveGuess('skip')}>
              <SkipForward className="w-5 h-5" />
              Lewati
            </TactileButton>
          </div>
        )}
      </div>
    );
  }

  // ROUND_FEEDBACK
  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="mb-surface p-6 text-center flex flex-col items-center gap-3">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center text-white ${
            lastOutcome?.status === 'correct'
              ? 'bg-[#009E73] shadow-[0_4px_0_#007354]'
              : 'bg-[#E69F00] text-[#1A2238] shadow-[0_4px_0_#B57D00]'
          }`}
        >
          {lastOutcome?.status === 'correct' ? (
            <Check className="w-8 h-8" />
          ) : (
            <Sparkles className="w-8 h-8" />
          )}
        </div>
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
          Kata Sebenarnya
        </span>
        <h2 className="mb-card-title text-[#1A2238]">{lastOutcome?.word}</h2>
        <p className="text-sm font-semibold text-[#4A5568]">{lastOutcome?.note}</p>
        <div className="rounded-xl bg-[#0072B2]/10 px-4 py-2 text-sm font-black text-[#0072B2]">
          Total Skor Tim: {teamScore} / {TOTAL_ROUNDS}
        </div>
      </section>

      <TactileButton
        variant="primary"
        size="lg"
        onClick={() => finishRoundOrNext(teamScore, highlights)}
      >
        {roundIdx + 1 >= TOTAL_ROUNDS ? 'Lihat Hasil Akhir' : 'Ronde Berikutnya'}
      </TactileButton>
    </div>
  );
};
