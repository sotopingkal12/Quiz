import React, { useEffect, useState } from 'react';
import { Check, Link2, Play, X } from 'lucide-react';
import type { MiniGameProps, PlayerIndex } from '../types/game';
import { getLastSyllable, normalizeIdAffix, shuffleArray } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { ClueMicBar } from '../components/ClueMicBar';
import { TactileButton } from '../components/TactileButton';

type Phase = 'SETUP' | 'PLAYING';
type ChainRule = 'SYLLABLE' | 'LETTER';
type TurnsOption = 3 | 5 | 7;

const TURN_OPTIONS: readonly TurnsOption[] = [3, 5, 7];

const STARTER_WORDS: readonly string[] = [
  'makan',
  'kucing',
  'sepeda',
  'bintang',
  'pantai',
  'pelangi',
  'kelinci',
  'semangka',
  'komodo',
  'bakso',
];

export const SambungKata: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [rule, setRule] = useState<ChainRule>('SYLLABLE');
  const [turnsPerPlayer, setTurnsPerPlayer] = useState<TurnsOption>(3);

  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [chainWords, setChainWords] = useState<string[]>([]);
  const [chainRoots, setChainRoots] = useState<string[]>([]);
  const [wordOwners, setWordOwners] = useState<(PlayerIndex | null)[]>([]);
  const [rawScores, setRawScores] = useState<[number, number, number]>([0, 0, 0]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(12);
  const [pendingWord, setPendingWord] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const totalTurns = turnsPerPlayer * 3;
  const activePlayerIdx = ((turnOffset + turnIndex) % 3) as PlayerIndex;
  const activePlayer = players[activePlayerIdx];

  const getTimerForPlayer = (pIdx: PlayerIndex): number => {
    if (!ageAssistEnabled) return 10;
    return players[pIdx].ageTier === 'SD' ? 12 : 8;
  };

  const currentAnchorWord = chainWords[chainWords.length - 1] ?? STARTER_WORDS[0];
  const targetChunk =
    rule === 'SYLLABLE'
      ? getLastSyllable(currentAnchorWord)
      : currentAnchorWord.toLowerCase().replace(/[^a-z]/g, '').slice(-1);

  const finishChain = (
    nextScores: [number, number, number],
    nextActions: [number, number, number],
    nextHighlights: { label: string; status: 'correct' | 'skip' | 'info' }[]
  ) => {
    soundEngine.play('roundOver');
    onRoundComplete({
      gameId: 'sambung_kata',
      mode: 'COMPETITIVE',
      rawScores: nextScores,
      validActions: nextActions,
      summary: `Rantai kata selesai (${totalTurns} giliran tanpa eliminasi)! Total ${nextScores[0] + nextScores[1] + nextScores[2]} kata sah.`,
      highlights: nextHighlights,
    });
  };

  const advanceTurn = (
    nextScores: [number, number, number],
    nextActions: [number, number, number],
    nextHighlights: { label: string; status: 'correct' | 'skip' | 'info' }[],
    statusMsg: string | null
  ) => {
    const nextIdx = turnIndex + 1;
    if (nextIdx >= totalTurns) {
      finishChain(nextScores, nextActions, nextHighlights);
      return;
    }
    const nextPlayerIdx = ((turnOffset + nextIdx) % 3) as PlayerIndex;
    setTurnIndex(nextIdx);
    setPendingWord(null);
    setNotice(statusMsg);
    setTimeLeft(getTimerForPlayer(nextPlayerIdx));
  };

  // Non-elimination countdown timer
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused || pendingWord !== null) return;
    if (timeLeft <= 0) {
      soundEngine.play('skip');
      const nextActions: [number, number, number] = [...validActions];
      const nextHighlights = [
        ...highlights,
        { label: `${activePlayer.name}: Waktu habis (0 poin)`, status: 'skip' as const },
      ];
      setValidActions(nextActions);
      setHighlights(nextHighlights);
      advanceTurn(rawScores, nextActions, nextHighlights, `Waktu habis! ${activePlayer.name} dapat 0 poin, lanjut!`);
      return;
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, isPaused, pendingWord, timeLeft]);

  const handleStart = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tick', { go: true });
    const startWord = shuffleArray(STARTER_WORDS)[0];
    setChainWords([startWord]);
    setChainRoots([normalizeIdAffix(startWord)]);
    setWordOwners([null]);
    setRawScores([0, 0, 0]);
    setValidActions([0, 0, 0]);
    setHighlights([]);
    setTurnIndex(0);
    setPendingWord(null);
    setNotice(null);
    setTimeLeft(getTimerForPlayer(turnOffset));
    setPhase('PLAYING');
  };

  const commitAcceptedWord = (word: string) => {
    const norm = normalizeIdAffix(word);
    const nextScores: [number, number, number] = [...rawScores];
    nextScores[activePlayerIdx] += 1;
    const nextActions: [number, number, number] = [...validActions];
    nextActions[activePlayerIdx] += 1;
    const nextHighlights = [
      ...highlights,
      { label: `${activePlayer.name}: ${word}`, status: 'correct' as const },
    ];

    setChainWords((prev) => [...prev, word]);
    setChainRoots((prev) => [...prev, norm]);
    setWordOwners((prev) => [...prev, activePlayerIdx]);
    setRawScores(nextScores);
    setValidActions(nextActions);
    setHighlights(nextHighlights);
    advanceTurn(nextScores, nextActions, nextHighlights, `Sah! +1 untuk ${activePlayer.name}`);
  };

  const handleWordSubmit = (rawWord: string) => {
    const cleaned = rawWord.trim().toLowerCase();
    if (!cleaned) return { accepted: false };

    const norm = normalizeIdAffix(cleaned);
    if (chainRoots.includes(norm)) {
      return { accepted: false, duplicate: true, message: 'Sudah disebut!' };
    }

    const lettersOnly = cleaned.replace(/[^a-z]/g, '');
    if (!lettersOnly.startsWith(targetChunk)) {
      setPendingWord(cleaned);
      setNotice(`"${cleaned}" tidak berawalan "${targetChunk.toUpperCase()}". Host tentukan Sah / Tolak.`);
      return { accepted: false, message: `Perlu cek Host (target: ${targetChunk.toUpperCase()})` };
    }

    commitAcceptedWord(cleaned);
    return { accepted: true };
  };

  const handleUndoLast = () => {
    if (chainWords.length <= 1) return;
    const lastOwner = wordOwners[wordOwners.length - 1];
    setChainWords((prev) => prev.slice(0, -1));
    setChainRoots((prev) => prev.slice(0, -1));
    setWordOwners((prev) => prev.slice(0, -1));
    if (lastOwner !== null) {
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
      setTurnIndex((i) => Math.max(0, i - 1));
      setTimeLeft(getTimerForPlayer(lastOwner));
    }
    setPendingWord(null);
    setNotice('Kata terakhir dibatalkan.');
  };

  if (phase === 'SETUP') {
    return (
      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#009E73] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#007354]">
            <Link2 className="w-9 h-9" />
          </div>
          <h1 className="mb-card-title text-[#1A2238]">Sambung Kata</h1>
          <p className="mb-body text-[#4A5568] max-w-md">
            Sambung kata bergiliran tanpa eliminasi! Jika waktu habis, skor 0 dan giliran langsung lanjut.
          </p>
          <p className="text-xs font-bold text-[#4A5568]">
            Timer: 12 detik (SD) · 8 detik (SMP) · {totalTurns} giliran total.
          </p>

          <div className="inline-flex rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                setRule('SYLLABLE');
              }}
              className={`min-h-[44px] px-4 rounded-lg text-sm font-extrabold ${
                rule === 'SYLLABLE' ? 'bg-[#1A2238] text-white' : 'text-[#4A5568]'
              }`}
            >
              Suku Kata Terakhir
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.play('tap');
                setRule('LETTER');
              }}
              className={`min-h-[44px] px-4 rounded-lg text-sm font-extrabold ${
                rule === 'LETTER' ? 'bg-[#1A2238] text-white' : 'text-[#4A5568]'
              }`}
            >
              Huruf Terakhir
            </button>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-extrabold text-[#4A5568]">Giliran per Pemain</span>
            <div className="inline-flex rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] p-1 gap-1">
              {TURN_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    soundEngine.play('tap');
                    setTurnsPerPlayer(count);
                  }}
                  className={`min-h-[40px] px-4 rounded-lg text-sm font-extrabold tabular-nums ${
                    turnsPerPlayer === count ? 'bg-[#0072B2] text-white' : 'text-[#4A5568]'
                  }`}
                >
                  {count}×
                </button>
              ))}
            </div>
          </div>

          <TactileButton variant="primary" onClick={handleStart} className="w-full max-w-sm mt-1">
            <Play className="w-5 h-5" />
            Mulai Sambung Kata
          </TactileButton>
        </div>
      </div>
    );
  }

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

      <div className="mb-surface p-5 text-center flex flex-col items-center gap-2.5">
        <div className="w-full flex items-center justify-between text-xs font-extrabold text-[#4A5568]">
          <span>
            Giliran {turnIndex + 1} / {totalTurns}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 text-sm font-black tabular-nums ${
              timeLeft <= 3 ? 'bg-[#D55E00] text-white' : 'bg-[#1A2238] text-white'
            }`}
          >
            {timeLeft} dtk
          </span>
        </div>

        <p className="text-sm font-bold text-[#4A5568]">
          Kata terakhir: <strong className="text-[#1A2238] uppercase">{currentAnchorWord}</strong>
        </p>

        <div className="flex flex-col items-center gap-0.5 py-1">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
            {rule === 'SYLLABLE' ? 'Awali Suku Kata' : 'Awali Huruf'}
          </span>
          <div className="mb-prompt-huge text-[#0072B2] uppercase">{targetChunk}</div>
        </div>

        <p className="text-sm font-extrabold text-[#1A2238]">
          Giliran: {activePlayer.symbol} {activePlayer.name} ({activePlayer.ageTier})
        </p>

        {notice && (
          <p className="text-xs font-bold text-[#007354] max-w-sm">{notice}</p>
        )}
      </div>

      {pendingWord && (
        <div className="mb-surface p-4 border-[#E69F00] bg-[#E69F00]/10 flex flex-col gap-3">
          <p className="text-sm font-extrabold text-[#1A2238] text-center">
            Keputusan Host untuk &ldquo;{pendingWord}&rdquo;:
          </p>
          <div className="grid grid-cols-2 gap-3">
            <TactileButton
              variant="danger"
              onClick={() => {
                soundEngine.play('skip');
                setPendingWord(null);
                setNotice(`Host menolak "${pendingWord}". Coba kata lain!`);
                setTimeLeft((t) => Math.max(3, t));
              }}
            >
              <X className="w-5 h-5" />
              Tolak
            </TactileButton>
            <TactileButton
              variant="correct"
              onClick={() => {
                soundEngine.play('correct');
                commitAcceptedWord(pendingWord);
              }}
            >
              <Check className="w-5 h-5" />
              Sah (+1)
            </TactileButton>
          </div>
        </div>
      )}

      <ClueMicBar
        lockedWords={chainWords}
        placeholder={`Kata berawalan "${targetChunk}"...`}
        disabled={pendingWord !== null}
        onWordSubmit={handleWordSubmit}
        onUndoLast={chainWords.length > 1 ? handleUndoLast : undefined}
      />
    </div>
  );
};
