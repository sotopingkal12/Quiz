import React, { useEffect, useState } from 'react';
import { Eye, Play, ShieldAlert, Timer } from 'lucide-react';
import type { BunglonGrid, MiniGameProps, PlayerIndex } from '../types/game';
import { BUNGLON_GRIDS } from '../data/packs/packBunglonGrids';
import { shuffleArray } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { TactileButton } from '../components/TactileButton';

type Phase =
  | 'SETUP'
  | 'ROLE_HANDOFF'
  | 'ROLE_REVEAL'
  | 'DISCUSS'
  | 'VOTE_HANDOFF'
  | 'VOTE_PICK'
  | 'SUDDEN_DEATH'
  | 'BUNGLON_GUESS'
  | 'OUTCOME';

interface OutcomeState {
  title: string;
  detail: string;
  rawScores: [number, number, number];
  validActions: [number, number, number];
}

function buildSpeakingOrder(chameleonId: PlayerIndex): PlayerIndex[] {
  const citizens = shuffleArray(([0, 1, 2] as PlayerIndex[]).filter((i) => i !== chameleonId));
  const chameleonPos = Math.random() < 0.5 ? 1 : 2;
  const order: PlayerIndex[] = [];
  if (chameleonPos === 1) {
    order.push(citizens[0], chameleonId, citizens[1]);
  } else {
    order.push(citizens[0], citizens[1], chameleonId);
  }
  return order;
}

export const Bunglon: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [grid, setGrid] = useState<BunglonGrid>(BUNGLON_GRIDS[0]);
  const [secretIndex, setSecretIndex] = useState<number>(0);
  const [chameleonId, setChameleonId] = useState<PlayerIndex>(0);
  const [speakerOrder, setSpeakerOrder] = useState<PlayerIndex[]>([0, 1, 2]);
  const [revealStep, setRevealStep] = useState<number>(0);
  const [voteStep, setVoteStep] = useState<number>(0);
  const [votes, setVotes] = useState<[PlayerIndex | null, PlayerIndex | null, PlayerIndex | null]>([
    null,
    null,
    null,
  ]);
  const [isRevote, setIsRevote] = useState<boolean>(false);
  const [suddenTimer, setSuddenTimer] = useState<number>(15);
  const [guessesUsed, setGuessesUsed] = useState<number[]>([]);
  const [eliminatedTiles, setEliminatedTiles] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<OutcomeState | null>(null);

  const revealPlayerIdx = ((turnOffset + revealStep) % 3) as PlayerIndex;
  const voterIdx = ((turnOffset + voteStep) % 3) as PlayerIndex;

  useEffect(() => {
    if (phase !== 'SUDDEN_DEATH' || isPaused || suddenTimer <= 0) return;
    const id = window.setTimeout(() => {
      setSuddenTimer((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, isPaused, suddenTimer]);

  const pickGrid = (): BunglonGrid => {
    const hasSD = ageAssistEnabled && players.some((p) => p.ageTier === 'SD');
    const preferredTier =
      difficultyFilter === 'SD' || (difficultyFilter === 'ALL' && hasSD)
        ? 'SD'
        : difficultyFilter === 'SMP'
        ? 'SMP'
        : null;
    if (preferredTier) {
      const matching = BUNGLON_GRIDS.filter((g) => g.ageTier === preferredTier);
      if (matching.length > 0) return shuffleArray(matching)[0];
    }
    return shuffleArray(BUNGLON_GRIDS)[0];
  };

  const handleStart = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tick', { go: true });
    const nextGrid = pickGrid();
    const nextChameleon = Math.floor(Math.random() * 3) as PlayerIndex;
    const nextSecret = Math.floor(Math.random() * 16);
    setGrid(nextGrid);
    setChameleonId(nextChameleon);
    setSecretIndex(nextSecret);
    setSpeakerOrder(buildSpeakingOrder(nextChameleon));
    setRevealStep(0);
    setVoteStep(0);
    setVotes([null, null, null]);
    setIsRevote(false);
    setSuddenTimer(15);
    setGuessesUsed([]);
    setEliminatedTiles([]);
    setOutcome(null);
    setPhase('ROLE_HANDOFF');
  };

  const resolveVotes = (cast: [PlayerIndex | null, PlayerIndex | null, PlayerIndex | null]) => {
    const counts: [number, number, number] = [0, 0, 0];
    cast.forEach((v) => {
      if (v !== null) counts[v] += 1;
    });
    const maxVotes = Math.max(...counts);

    // Mandatory 1-1-1 tie rule
    if (maxVotes === 1) {
      if (!isRevote) {
        soundEngine.play('skip');
        setIsRevote(true);
        setSuddenTimer(15);
        setPhase('SUDDEN_DEATH');
        return;
      }
      soundEngine.play('roundOver');
      const rawScores: [number, number, number] = [0, 0, 0];
      rawScores[chameleonId] = 1;
      setOutcome({
        title: 'Tidak Tertuduh!',
        detail: `Voting seri 1-1-1 dua kali. ${players[chameleonId].name} (Bunglon) lolos tipis (+1 poin), Warga 0. Kata rahasia: ${grid.words[secretIndex]}.`,
        rawScores,
        validActions: [1, 1, 1],
      });
      setPhase('OUTCOME');
      return;
    }

    const accused = counts.indexOf(maxVotes) as PlayerIndex;
    if (accused === chameleonId) {
      soundEngine.play('correct');
      setGuessesUsed([]);
      setEliminatedTiles([]);
      setPhase('BUNGLON_GUESS');
      return;
    }

    soundEngine.play('skip');
    const rawScores: [number, number, number] = [0, 0, 0];
    rawScores[chameleonId] = 2;
    setOutcome({
      title: 'Bunglon Lolos Penuh!',
      detail: `Kalian menuduh ${players[accused].name}, padahal ${players[chameleonId].name} adalah Bunglon (+2 poin)! Kata rahasia: ${grid.words[secretIndex]}.`,
      rawScores,
      validActions: [1, 1, 1],
    });
    setPhase('OUTCOME');
  };

  const handleCastVote = (targetIdx: PlayerIndex) => {
    soundEngine.play('tap');
    const nextVotes: [PlayerIndex | null, PlayerIndex | null, PlayerIndex | null] = [...votes];
    nextVotes[voterIdx] = targetIdx;
    setVotes(nextVotes);
    if (voteStep < 2) {
      setVoteStep((s) => s + 1);
      setPhase('VOTE_HANDOFF');
    } else {
      resolveVotes(nextVotes);
    }
  };

  const handleBunglonTileTap = (tileIdx: number) => {
    if (guessesUsed.includes(tileIdx) || eliminatedTiles.includes(tileIdx)) return;
    soundEngine.unlockAudio();
    const nextGuesses = [...guessesUsed, tileIdx];
    setGuessesUsed(nextGuesses);

    if (tileIdx === secretIndex) {
      soundEngine.play('correct');
      const rawScores: [number, number, number] = [0, 0, 0];
      rawScores[chameleonId] = 1;
      setOutcome({
        title: 'Bunglon Berhasil Menebak!',
        detail: `${players[chameleonId].name} ketahuan, tapi berhasil menebak "${grid.words[secretIndex]}" (+1 poin)!`,
        rawScores,
        validActions: [1, 1, 1],
      });
      setPhase('OUTCOME');
      return;
    }

    if (nextGuesses.length === 1) {
      soundEngine.play('skip');
      if (ageAssistEnabled && players[chameleonId].ageTier === 'SD') {
        const wrongCandidates = Array.from({ length: 16 }, (_, i) => i).filter(
          (i) => i !== secretIndex && i !== tileIdx
        );
        setEliminatedTiles(shuffleArray(wrongCandidates).slice(0, 4));
      }
      return;
    }

    soundEngine.play('correct');
    const rawScores: [number, number, number] = [2, 2, 2];
    rawScores[chameleonId] = 0;
    setOutcome({
      title: 'Warga Menang!',
      detail: `${players[chameleonId].name} gagal menebak "${grid.words[secretIndex]}". Dua Warga mendapat +2 poin!`,
      rawScores,
      validActions: [1, 1, 1],
    });
    setPhase('OUTCOME');
  };

  const renderGrid = (opts?: { highlightSecret?: boolean; interactive?: boolean }) => (
    <div className="grid grid-cols-4 gap-2 w-full">
      {grid.words.map((word, idx) => {
        const isSecret = opts?.highlightSecret && idx === secretIndex;
        const isElim = eliminatedTiles.includes(idx);
        const isWrongGuess = guessesUsed.includes(idx) && idx !== secretIndex;
        const disabled = !opts?.interactive || isElim || isWrongGuess;

        return (
          <button
            key={`${word}-${idx}`}
            type="button"
            disabled={disabled}
            onClick={() => handleBunglonTileTap(idx)}
            className={`min-h-[54px] px-1.5 py-2 rounded-xl border-2 text-[11px] sm:text-xs font-extrabold leading-tight flex items-center justify-center text-center break-words transition-colors ${
              isSecret
                ? 'bg-[#009E73] border-[#007354] text-[#1A2238] shadow-[0_2px_0_#007354]'
                : isElim || isWrongGuess
                ? 'bg-[#E2E8F0] border-[#CBD5E1] text-[#4A5568] line-through opacity-55'
                : opts?.interactive
                ? 'bg-white border-[#CBD5E1] text-[#1A2238] shadow-[0_2px_0_#CBD5E1] active:translate-y-0.5 active:shadow-none'
                : 'bg-white border-[#E2E8F0] text-[#1A2238]'
            }`}
          >
            {word}
          </button>
        );
      })}
    </div>
  );

  if (phase === 'SETUP') {
    return (
      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#009E73] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#007354]">
            <Eye className="w-9 h-9" />
          </div>
          <h1 className="mb-card-title text-[#1A2238]">Bunglon 3P</h1>
          <p className="mb-body text-[#4A5568] max-w-md">
            2 Warga mengetahui 1 kata rahasia di papan 4×4, sedangkan 1 Bunglon hanya berpura-pura tahu!
          </p>
          <p className="text-xs font-bold text-[#4A5568]">
            Bunglon tidak pernah bicara pertama · Voting seri 1-1-1 memicu Sudden-Death 15 dtk.
          </p>
          <TactileButton variant="primary" onClick={handleStart} className="w-full max-w-sm mt-1">
            <Play className="w-5 h-5" />
            Mulai Bunglon
          </TactileButton>
        </div>
      </div>
    );
  }

  if (phase === 'ROLE_HANDOFF') {
    const p = players[revealPlayerIdx];
    return (
      <PrivacyHandoff
        player={p}
        subtitle={`Lihat peran rahasia (${revealStep + 1} / 3)`}
        warningText="Pastikan 2 teman lain tidak mengintip layar!"
        onUnlock={() => setPhase('ROLE_REVEAL')}
      />
    );
  }

  if (phase === 'ROLE_REVEAL') {
    const p = players[revealPlayerIdx];
    const isBunglon = revealPlayerIdx === chameleonId;
    return (
      <div className="flex-1 flex flex-col gap-4 py-2">
        <div className="mb-surface p-4 text-center flex flex-col items-center gap-2">
          <PlayerBadge player={p} showScore={false} />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
            Topik: {grid.topic}
          </span>
          {isBunglon ? (
            <div className="w-full rounded-2xl bg-[#D55E00] text-white px-4 py-3 font-black text-xl flex items-center justify-center gap-2">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              KAMU BUNGLON!
            </div>
          ) : (
            <div className="w-full rounded-2xl bg-[#009E73]/15 border-2 border-[#009E73] px-4 py-2.5">
              <div className="text-xs font-extrabold text-[#4A5568]">Peran: Warga · Kata Rahasia</div>
              <div className="text-2xl font-black text-[#007354]">{grid.words[secretIndex]}</div>
            </div>
          )}
        </div>

        {renderGrid({ highlightSecret: !isBunglon })}

        <TactileButton
          variant="primary"
          onClick={() => {
            soundEngine.play('tap');
            if (revealStep < 2) {
              setRevealStep((s) => s + 1);
              setPhase('ROLE_HANDOFF');
            } else {
              setPhase('DISCUSS');
            }
          }}
          className="w-full mt-2"
        >
          {revealStep < 2 ? 'Sembunyikan & Oper HP' : 'Semua Sudah Tahu — Diskusi!'}
        </TactileButton>
      </div>
    );
  }

  if (phase === 'DISCUSS' || phase === 'SUDDEN_DEATH') {
    const isSudden = phase === 'SUDDEN_DEATH';
    return (
      <div className="flex-1 flex flex-col gap-4 py-2">
        <div className="mb-surface p-4 text-center flex flex-col items-center gap-2">
          {isSudden ? (
            <>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#D55E00] text-white px-3 py-1 text-xs font-black">
                <Timer className="w-4 h-4" />
                SUDDEN-DEATH RE-CLUE · {suddenTimer} dtk
              </div>
              <h2 className="text-xl font-black text-[#1A2238]">Voting Seri 1-1-1!</h2>
              <p className="text-sm font-semibold text-[#4A5568]">
                Masing-masing beri 1 petunjuk tambahan singkat sebelum voting ulang!
              </p>
            </>
          ) : (
            <>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0072B2]">
                Topik: {grid.topic}
              </span>
              <h2 className="text-xl font-black text-[#1A2238]">Ucapkan 1 Kata Petunjuk</h2>
              <div className="flex flex-wrap justify-center gap-1.5">
                {speakerOrder.map((pIdx, idx) => (
                  <span
                    key={pIdx}
                    className="rounded-lg px-2.5 py-1 text-xs font-extrabold"
                    style={{
                      backgroundColor: players[pIdx].color,
                      color: players[pIdx].textColor,
                    }}
                  >
                    {idx + 1}. {players[pIdx].symbol} {players[pIdx].name}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        {renderGrid()}

        <TactileButton
          variant={isSudden ? 'danger' : 'primary'}
          onClick={() => {
            soundEngine.play('tap');
            setVoteStep(0);
            setVotes([null, null, null]);
            setPhase('VOTE_HANDOFF');
          }}
          className="w-full mt-2"
        >
          {isSudden ? 'Mulai Voting Ulang' : 'Mulai Voting Rahasia'}
        </TactileButton>
      </div>
    );
  }

  if (phase === 'VOTE_HANDOFF') {
    return (
      <PrivacyHandoff
        player={players[voterIdx]}
        subtitle={`Voting rahasia ${isRevote ? 'ulang ' : ''}(${voteStep + 1} / 3)`}
        warningText="Pilih secara rahasia siapa menurutmu Bunglonnya."
        onUnlock={() => setPhase('VOTE_PICK')}
      />
    );
  }

  if (phase === 'VOTE_PICK') {
    const voter = players[voterIdx];
    const candidates = ([0, 1, 2] as PlayerIndex[]).filter((i) => i !== voterIdx);
    return (
      <div className="flex-1 flex flex-col justify-center gap-5">
        <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
          <PlayerBadge player={voter} showScore={false} />
          <h2 className="mb-card-title text-[#1A2238]">Siapa Bunglonnya?</h2>
          <p className="text-sm font-semibold text-[#4A5568]">
            Kamu tidak bisa memilih dirimu sendiri.
          </p>
          <div className="w-full flex flex-col gap-3">
            {candidates.map((cIdx) => {
              const target = players[cIdx];
              return (
                <TactileButton
                  key={target.id}
                  variant="custom"
                  fillColor={target.color}
                  lipColor={target.lipColor}
                  textColor={target.textColor}
                  size="lg"
                  onClick={() => handleCastVote(cIdx)}
                  className="w-full"
                >
                  <span aria-hidden="true">{target.symbol}</span>
                  Tuduh {target.name}
                </TactileButton>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'BUNGLON_GUESS') {
    const bunglon = players[chameleonId];
    const remaining = 2 - guessesUsed.length;
    return (
      <div className="flex-1 flex flex-col gap-4 py-2">
        <div className="mb-surface p-4 text-center flex flex-col items-center gap-2">
          <PlayerBadge player={bunglon} showScore={false} />
          <h2 className="text-xl font-black text-[#D55E00]">Bunglon Ketahuan!</h2>
          <p className="text-sm font-bold text-[#1A2238]">
            Tebak kata rahasia untuk mencuri +1 poin! Sisa kesempatan:{' '}
            <strong className="text-[#0072B2]">{remaining}×</strong>
          </p>
          {eliminatedTiles.length > 0 && (
            <p className="text-xs font-bold text-[#007354]">
              Bantuan Usia (SD): 4 kotak pengecoh otomatis dicoret!
            </p>
          )}
        </div>

        {renderGrid({ interactive: true })}
      </div>
    );
  }

  // OUTCOME
  return (
    <div className="flex-1 flex flex-col justify-center gap-5">
      <div className="mb-surface p-6 text-center flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#009E73] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#007354]">
          <Eye className="w-9 h-9" />
        </div>
        <h2 className="mb-card-title text-[#1A2238]">{outcome?.title}</h2>
        <p className="mb-body text-[#4A5568] max-w-md">{outcome?.detail}</p>
        <TactileButton
          variant="primary"
          onClick={() => {
            if (!outcome) return;
            soundEngine.play('tap');
            onRoundComplete({
              gameId: 'bunglon',
              mode: 'COMPETITIVE',
              rawScores: outcome.rawScores,
              validActions: outcome.validActions,
              summary: outcome.detail,
              highlights: [
                { label: `Topik: ${grid.topic}`, status: 'info' },
                { label: `Bunglon: ${players[chameleonId].name}`, status: 'info' },
                { label: `Kata Rahasia: ${grid.words[secretIndex]}`, status: 'correct' },
              ],
            });
          }}
          className="w-full max-w-sm"
        >
          Lihat Rekap Skor
        </TactileButton>
      </div>
    </div>
  );
};
