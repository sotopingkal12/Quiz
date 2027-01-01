import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Flame,
  Gavel,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { MiniGameProps, PlayerIndex } from '../types/game';
import {
  type BidCard,
  type PrizeCard,
  TAWAR_TOTAL_ROUNDS,
  createPrizeDeck,
  getRemainingCards,
  rankTawarPlayers,
  resolveTawarRound,
  type TawarRoundResult,
} from '../utils/tawarLogic';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { TactileButton } from '../components/TactileButton';
import { useRuleDeck } from '../components/RuleFlashcards';
import { GameSetupShell } from '../components/GameSetupShell';

type Phase = 'SETUP' | 'BID_HANDOFF' | 'BID_PICK' | 'REVEAL' | 'SUMMARY';

function computeDefaultPeekOpponent(
  difficultyFilter: MiniGameProps['difficultyFilter'],
  players: MiniGameProps['players'],
  ageAssistEnabled: boolean
): boolean {
  if (difficultyFilter === 'SMP') return true;
  if (difficultyFilter === 'SD') return false;
  return !(ageAssistEnabled && players.some((p) => p.ageTier === 'SD'));
}

function formatPrize(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

export const TawarRahasia: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const ruleDeck = useRuleDeck('tawar_rahasia');

  const [phase, setPhase] = useState<Phase>('SETUP');
  const [peekOpponentCards, setPeekOpponentCards] = useState<boolean>(() =>
    computeDefaultPeekOpponent(difficultyFilter, players, ageAssistEnabled)
  );
  const [prizeDeck, setPrizeDeck] = useState<PrizeCard[]>([]);
  const [roundIndex, setRoundIndex] = useState<number>(0);
  const [bidStep, setBidStep] = useState<number>(0);
  const [usedHands, setUsedHands] = useState<[BidCard[], BidCard[], BidCard[]]>([[], [], []]);
  const [currentBids, setCurrentBids] = useState<[BidCard | null, BidCard | null, BidCard | null]>([
    null,
    null,
    null,
  ]);
  const [scores, setScores] = useState<[number, number, number]>([0, 0, 0]);
  const [positiveWins, setPositiveWins] = useState<[number, number, number]>([0, 0, 0]);
  const [jackpot, setJackpot] = useState<number>(0);
  const [jackpotCount, setJackpotCount] = useState<number>(0);
  const [lastResult, setLastResult] = useState<TawarRoundResult | null>(null);
  const [revealStage, setRevealStage] = useState<number>(0);

  const currentPrize: PrizeCard = prizeDeck[roundIndex] ?? 1;
  const isZonk = currentPrize < 0;
  const effectivePrizeDisplay = isZonk ? currentPrize : currentPrize + jackpot;
  const activePlayerIdx = ((turnOffset + roundIndex + bidStep) % 3) as PlayerIndex;

  useEffect(() => {
    if (phase !== 'REVEAL' || isPaused) return;
    if (revealStage >= 4) return;

    const delayMs = revealStage === 0 ? 350 : 480;
    const timer = window.setTimeout(() => {
      const next = revealStage + 1;
      setRevealStage(next);
      if (next <= 3) {
        soundEngine.play('tick', { haptic: false });
      } else if (lastResult) {
        if (lastResult.kind === 'THREE_TIE_ROLLOVER') {
          soundEngine.play('roundOver');
        } else if (lastResult.currentPrize < 0) {
          soundEngine.play('wrong');
        } else {
          soundEngine.play('correct');
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [phase, isPaused, revealStage, lastResult]);

  const handleStartGame = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tick', { go: true });
    setPrizeDeck(createPrizeDeck());
    setRoundIndex(0);
    setBidStep(0);
    setUsedHands([[], [], []]);
    setCurrentBids([null, null, null]);
    setScores([0, 0, 0]);
    setPositiveWins([0, 0, 0]);
    setJackpot(0);
    setJackpotCount(0);
    setLastResult(null);
    setRevealStage(0);
    setPhase('BID_HANDOFF');
  };

  const handlePickCard = (card: BidCard) => {
    soundEngine.play('tap');
    const nextBids: [BidCard | null, BidCard | null, BidCard | null] = [...currentBids];
    nextBids[activePlayerIdx] = card;
    setCurrentBids(nextBids);

    const nextUsed: [BidCard[], BidCard[], BidCard[]] = [
      [...usedHands[0]],
      [...usedHands[1]],
      [...usedHands[2]],
    ];
    nextUsed[activePlayerIdx].push(card);
    setUsedHands(nextUsed);

    if (bidStep < 2) {
      setBidStep((s) => s + 1);
      setPhase('BID_HANDOFF');
      return;
    }

    const resolvedBids: [BidCard, BidCard, BidCard] = [
      nextBids[0] ?? 1,
      nextBids[1] ?? 1,
      nextBids[2] ?? 1,
    ];

    const result = resolveTawarRound({
      bids: resolvedBids,
      currentPrize,
      jackpotBefore: jackpot,
      scoresBefore: scores,
      positiveWinsBefore: positiveWins,
      playerNames: [players[0].name, players[1].name, players[2].name],
    });

    setLastResult(result);
    setScores(result.scoresAfter);
    setPositiveWins(result.positiveWinsAfter);
    setJackpot(result.jackpotAfter);
    if (result.kind === 'THREE_TIE_ROLLOVER') {
      setJackpotCount((c) => c + 1);
    }
    setRevealStage(0);
    setPhase('REVEAL');
  };

  const handleNextAfterReveal = () => {
    soundEngine.play('tap');
    if (roundIndex + 1 < TAWAR_TOTAL_ROUNDS) {
      setRoundIndex((r) => r + 1);
      setBidStep(0);
      setCurrentBids([null, null, null]);
      setRevealStage(0);
      setPhase('BID_HANDOFF');
    } else {
      soundEngine.play('fanfare');
      setPhase('SUMMARY');
    }
  };

  const renderPrizeBanner = (prize: PrizeCard, activeJackpot: number, compact = false) => {
    const zonk = prize < 0;
    const total = zonk ? prize : prize + activeJackpot;
    return (
      <div
        className={`rounded-2xl border-2 px-4 ${compact ? 'py-2' : 'py-3'} flex items-center justify-center gap-3 ${
          zonk
            ? 'bg-[#D55E00]/12 border-[#D55E00] text-[#A34800]'
            : activeJackpot > 0
            ? 'bg-[#E69F00]/20 border-[#C98900] text-[#8A5F00]'
            : 'bg-[#009E73]/12 border-[#009E73] text-[#005E44]'
        }`}
      >
        {zonk ? (
          <AlertTriangle className="w-6 h-6 shrink-0" />
        ) : activeJackpot > 0 ? (
          <Flame className="w-6 h-6 shrink-0" />
        ) : (
          <Sparkles className="w-6 h-6 shrink-0" />
        )}
        <div className="text-left leading-tight">
          <div className="text-[11px] font-black uppercase tracking-wider opacity-85">
            {zonk
              ? 'ZONK'
              : activeJackpot > 0
              ? `+${prize} (+${activeJackpot})`
              : 'Hadiah'}
          </div>
          <div className={`${compact ? 'text-xl' : 'text-2xl'} font-black tabular-nums`}>
            {formatPrize(total)}
          </div>
        </div>
      </div>
    );
  };

  if (phase === 'SETUP') {
    return (
      <GameSetupShell
        gameId="tawar_rahasia"
        title="Tawar Rahasia!"
        icon={<Gavel className="w-7 h-7" />}
        iconBg="#7C3AED"
        iconLip="#5B21B6"
        onStart={handleStartGame}
        ruleDeck={ruleDeck}
      >
        <button
          type="button"
          role="switch"
          aria-checked={peekOpponentCards}
          onClick={() => {
            soundEngine.play('tap');
            setPeekOpponentCards((v) => !v);
          }}
          className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 flex items-center justify-between gap-3 text-left transition-colors ${
            peekOpponentCards
              ? 'bg-[#0072B2]/10 border-[#0072B2] text-[#005586]'
              : 'bg-[#FFFBF2] border-[#E5DCCB] text-[#4A5568]'
          }`}
        >
          <span className="inline-flex items-center gap-2 text-xs font-black">
            {peekOpponentCards ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            Intip Sisa Lawan
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0 ${
              peekOpponentCards ? 'bg-[#0072B2] text-white' : 'bg-[#E2E8F0] text-[#4A5568]'
            }`}
          >
            {peekOpponentCards ? 'ON' : 'OFF'}
          </span>
        </button>
      </GameSetupShell>
    );
  }

  if (phase === 'BID_HANDOFF') {
    const p = players[activePlayerIdx];
    return (
      <PrivacyHandoff
        player={p}
        subtitle={`R${roundIndex + 1}/${TAWAR_TOTAL_ROUNDS} · ${formatPrize(effectivePrizeDisplay)} · (${bidStep + 1}/3)`}
        warningText="Jangan intip!"
        onUnlock={() => setPhase('BID_PICK')}
      />
    );
  }

  if (phase === 'BID_PICK') {
    const activePlayer = players[activePlayerIdx];
    const myRemaining = getRemainingCards(usedHands[activePlayerIdx]);
    const opponents = ([0, 1, 2] as PlayerIndex[]).filter((i) => i !== activePlayerIdx);

    return (
      <div className="flex-1 flex flex-col gap-3 landscape:gap-2 py-2">
        <div className="mb-surface p-3.5 landscape:p-2.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <PlayerBadge player={{ ...activePlayer, score: scores[activePlayerIdx] }} compact />
            <span className="px-2.5 py-1 rounded-xl bg-[#F6EFE2] text-[#1A2238] text-xs font-black tabular-nums">
              Ronde {roundIndex + 1} / {TAWAR_TOTAL_ROUNDS}
            </span>
          </div>

          {renderPrizeBanner(currentPrize, jackpot, true)}


        </div>

        <div className="flex-1 flex flex-col landscape:flex-row gap-3">
          <div className="mb-surface p-3.5 flex-1 flex flex-col gap-2.5 justify-center">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#1A2238]">
                Pilih Kartu
              </span>
              <span className="text-[11px] font-bold text-[#4A5568] tabular-nums">
                {myRemaining.length}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {([1, 2, 3, 4, 5, 6, 7] as BidCard[]).map((card) => {
                const available = myRemaining.includes(card);
                return (
                  <button
                    key={card}
                    type="button"
                    disabled={!available}
                    onClick={() => handlePickCard(card)}
                    className={`min-h-[64px] landscape:min-h-[54px] rounded-2xl border-2 text-2xl font-black tabular-nums flex items-center justify-center transition-[transform,box-shadow,background-color] ${
                      available
                        ? 'bg-white border-[#7C3AED] text-[#1A2238] shadow-[0_4px_0_#5B21B6] active:translate-y-0.5 active:shadow-[0_1px_0_#5B21B6]'
                        : 'bg-[#F1F5F9] border-[#E2E8F0] text-[#CBD5E1] line-through opacity-55 cursor-not-allowed'
                    }`}
                  >
                    {card}
                  </button>
                );
              })}
            </div>
          </div>

          {peekOpponentCards && (
            <div className="mb-surface p-3.5 landscape:w-64 flex flex-col gap-2 justify-center">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0072B2]">
                <Eye className="w-3.5 h-3.5" />
                <span>Sisa Kartu Lawan</span>
              </div>
              <div className="flex flex-col gap-2">
                {opponents.map((oppIdx) => {
                  const opp = players[oppIdx];
                  const rem = getRemainingCards(usedHands[oppIdx]);
                  return (
                    <div
                      key={opp.id}
                      className="rounded-xl bg-[#FFFBF2] border border-[#E5DCCB] px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-extrabold text-[#1A2238] truncate">
                        {opp.symbol} {opp.name} ({scores[oppIdx]})
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {rem.map((c) => (
                          <span
                            key={c}
                            className="w-5 h-5 rounded-md bg-[#7C3AED]/12 text-[#5B21B6] text-[11px] font-black flex items-center justify-center tabular-nums"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'REVEAL' && lastResult) {
    const doneRevealing = revealStage >= 4;
    return (
      <div className="flex-1 flex flex-col justify-center gap-4 py-2">
        <div className="mb-surface p-5 landscape:p-4 flex flex-col items-center text-center gap-4">
          <div className="flex items-center justify-between w-full gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-[#F6EFE2] text-[#1A2238] text-xs font-black">
              R{roundIndex + 1}/{TAWAR_TOTAL_ROUNDS}
            </span>
            {lastResult.jackpotAfter > 0 && doneRevealing && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#E69F00]/20 text-[#8A5F00] text-xs font-black">
                <Flame className="w-3.5 h-3.5" />
                +{lastResult.jackpotAfter}
              </span>
            )}
          </div>

          {renderPrizeBanner(lastResult.currentPrize, lastResult.jackpotBefore, true)}

          <div className="w-full grid grid-cols-3 gap-2.5">
            {([0, 1, 2] as PlayerIndex[]).map((pIdx) => {
              const p = players[pIdx];
              const isRevealed = revealStage > pIdx;
              const isCanceled = doneRevealing && lastResult.canceledPlayers.includes(pIdx);
              const delta = lastResult.scoreDeltas[pIdx];
              const isWinner = doneRevealing && delta > 0;
              const isPenalized = doneRevealing && delta < 0;

              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border-2 p-3 flex flex-col items-center gap-2 transition-all ${
                    isWinner
                      ? 'bg-[#009E73]/14 border-[#009E73] shadow-[0_4px_0_#007354]'
                      : isPenalized
                      ? 'bg-[#D55E00]/14 border-[#D55E00] shadow-[0_4px_0_#A34800]'
                      : isCanceled
                      ? 'bg-[#F1F5F9] border-[#CBD5E1] opacity-75'
                      : 'bg-[#FFFBF2] border-[#E5DCCB]'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-full text-xs font-black flex items-center justify-center"
                    style={{ backgroundColor: p.color, color: p.textColor }}
                  >
                    {p.symbol}
                  </span>
                  <span className="text-xs font-extrabold text-[#1A2238] truncate max-w-full">
                    {p.name}
                  </span>

                  <div
                    className={`w-14 h-16 rounded-xl border-2 flex items-center justify-center text-3xl font-black tabular-nums ${
                      isRevealed
                        ? isCanceled
                          ? 'bg-white border-[#94A3B8] text-[#94A3B8] line-through'
                          : 'bg-white border-[#7C3AED] text-[#1A2238]'
                        : 'bg-[#1A2238] border-[#0B1020] text-white/70'
                    }`}
                  >
                    {isRevealed ? lastResult.bids[pIdx] : '?'}
                  </div>

                  {doneRevealing ? (
                    <span
                      className={`text-xs font-black tabular-nums ${
                        delta > 0
                          ? 'text-[#007354]'
                          : delta < 0
                          ? 'text-[#A34800]'
                          : isCanceled
                          ? 'text-[#64748B]'
                          : 'text-[#005586]'
                      }`}
                    >
                      {delta > 0
                        ? `+${delta}`
                        : delta < 0
                        ? `${delta}`
                        : isCanceled
                        ? 'Hangus!'
                        : 'Aman'}
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-[#64748B]">...</span>
                  )}

                  <span className="text-[11px] font-extrabold text-[#4A5568] tabular-nums">
                    {doneRevealing ? lastResult.scoresAfter[pIdx] : lastResult.scoresBefore[pIdx]}
                  </span>
                </div>
              );
            })}
          </div>

          {doneRevealing && (
            <>
              <p className="text-sm font-extrabold text-[#1A2238] max-w-md">{lastResult.summary}</p>
              <TactileButton
                variant="primary"
                onClick={handleNextAfterReveal}
                className="w-full max-w-sm"
              >
                {roundIndex + 1 < TAWAR_TOTAL_ROUNDS
                  ? 'Lanjut'
                  : 'Pemenang'}
              </TactileButton>
            </>
          )}
        </div>
      </div>
    );
  }

  // SUMMARY phase
  const standings = rankTawarPlayers(scores, positiveWins);
  const top = standings[0];

  return (
    <div className="flex-1 flex flex-col justify-center gap-4 py-2">
      <div className="mb-surface p-6 landscape:p-4 flex flex-col items-center text-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#E69F00] text-[#1A2238] flex items-center justify-center shadow-[0_4px_0_#B57D00]">
          <Trophy className="w-9 h-9" />
        </div>
        <div>
          <h2 className="mb-card-title text-[#1A2238]">Selesai!</h2>

        </div>

        <div className="w-full max-w-sm flex flex-col gap-2">
          {standings.map((entry) => {
            const p = players[entry.playerIndex];
            return (
              <div
                key={p.id}
                className="rounded-2xl bg-[#FFFBF2] border-2 border-[#E5DCCB] px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-black text-[#64748B] w-6">#{entry.rank}</span>
                  <span
                    className="w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0"
                    style={{ backgroundColor: p.color, color: p.textColor }}
                  >
                    {p.symbol}
                  </span>
                  <span className="text-sm font-extrabold text-[#1A2238] truncate">{p.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-black text-[#1A2238] tabular-nums">
                    {entry.score}
                  </div>
                  <div className="text-[11px] font-bold text-[#64748B] tabular-nums">
                    {entry.positiveWins}× menang
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <TactileButton
          variant="primary"
          onClick={() => {
            soundEngine.play('tap');
            onRoundComplete({
              gameId: 'tawar_rahasia',
              mode: 'COMPETITIVE',
              rawScores: scores,
              validActions: [TAWAR_TOTAL_ROUNDS, TAWAR_TOTAL_ROUNDS, TAWAR_TOTAL_ROUNDS],
              summary: `${players[top.playerIndex].name} unggul di Tawar Rahasia dengan ${top.score} poin (${top.positiveWins}× menang hadiah).`,
              highlights: [
                ...standings.map((entry) => ({
                  label: `#${entry.rank} ${players[entry.playerIndex].name}: ${entry.score} poin (${entry.positiveWins} hadiah)`,
                  status: (entry.rank === 1 ? 'correct' : 'info') as 'correct' | 'info',
                })),
                ...(jackpotCount > 0
                  ? [{ label: `Jackpot 3-kembar terjadi ${jackpotCount}×`, status: 'info' as const }]
                  : []),
                ...(jackpot > 0
                  ? [{ label: `Sisa Jackpot akhir: +${jackpot}`, status: 'skip' as const }]
                  : []),
              ],
            });
          }}
          className="w-full max-w-sm"
        >
          <Shield className="w-5 h-5" />
          Selesai
        </TactileButton>
      </div>
    </div>
  );
};
