import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Lock, Play } from 'lucide-react';
import type { MiniGameProps, PlayerIndex, WavelengthCard } from '../types/game';
import { WAVELENGTH_CARDS } from '../data/packs/packWavelength';
import { shuffleArray } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { TactileButton } from '../components/TactileButton';
import { useRuleDeck } from '../components/RuleFlashcards';
import { GameSetupShell } from '../components/GameSetupShell';

type Phase = 'SETUP' | 'HANDOFF' | 'PSYCHIC' | 'HANDOFF_GUESS' | 'GUESS' | 'REVEAL';

const TOTAL_ROUNDS = 6; // 2 Psychic turns each
const MAX_SCORE = TOTAL_ROUNDS * 4;
const CX = 160;
const CY = 165;
const R = 128;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((180 - angleDeg) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy - r * Math.sin(rad),
  };
}

function describeWedge(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = Math.max(0, Math.min(180, startDeg));
  const e = Math.max(0, Math.min(180, endDeg));
  if (e <= s) return '';
  const start = polarToCartesian(cx, cy, r, e);
  const end = polarToCartesian(cx, cy, r, s);
  const largeArc = e - s > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function scoreWavelength(targetDeg: number, guessDeg: number, wedgeWidth: number): number {
  const diff = Math.abs(targetDeg - guessDeg);
  // Boundary strictly favors higher score
  if (diff <= wedgeWidth * 0.5) return 4;
  if (diff <= wedgeWidth * 1.5) return 3;
  if (diff <= wedgeWidth * 2.5) return 2;
  return 0;
}

export const WavelengthCoop: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const [phase, setPhase] = useState<Phase>('SETUP');
  const ruleDeck = useRuleDeck('wavelength_coop');
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [cards, setCards] = useState<WavelengthCard[]>([]);
  const [targetAngle, setTargetAngle] = useState<number>(90);
  const [guessAngle, setGuessAngle] = useState<number>(90);
  const [clue, setClue] = useState<string>('');
  const [clueError, setClueError] = useState<string | null>(null);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [teamScore, setTeamScore] = useState<number>(0);
  const [lastEarned, setLastEarned] = useState<number>(0);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  const psychicIdx = ((turnOffset + roundIdx) % 3) as PlayerIndex;
  const psychic = players[psychicIdx];
  const card = cards[roundIdx] ?? WAVELENGTH_CARDS[0];

  const wedgeWidth = useMemo(() => {
    const allSMP = players.every((p) => p.ageTier === 'SMP');
    if (difficultyFilter === 'SMP' && (!ageAssistEnabled || allSMP)) return 7.5;
    return 9;
  }, [difficultyFilter, ageAssistEnabled, players]);

  const rollTarget = () => {
    const margin = Math.ceil(2.5 * wedgeWidth);
    const span = Math.max(1, 180 - margin * 2 + 1);
    return margin + Math.floor(Math.random() * span);
  };

  const handleStart = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tick', { go: true });
    const filtered =
      difficultyFilter === 'SD'
        ? WAVELENGTH_CARDS.filter((c) => c.ageTier === 'SD')
        : difficultyFilter === 'SMP'
        ? WAVELENGTH_CARDS.filter((c) => c.ageTier === 'SMP')
        : WAVELENGTH_CARDS;
    const source = filtered.length >= TOTAL_ROUNDS ? filtered : WAVELENGTH_CARDS;
    const deck: WavelengthCard[] = [];
    while (deck.length < TOTAL_ROUNDS) {
      deck.push(...shuffleArray(source));
    }
    setCards(deck.slice(0, TOTAL_ROUNDS));
    setRoundIdx(0);
    setTeamScore(0);
    setHighlights([]);
    setTargetAngle(rollTarget());
    setGuessAngle(90);
    setClue('');
    setClueError(null);
    setValidActions([0, 0, 0]);
    setPhase('HANDOFF');
  };

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = 320 / Math.max(1, rect.width);
    const scaleY = 180 / Math.max(1, rect.height);
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    const dx = x - CX;
    const dy = CY - y;
    // Ignore jitter near the center pivot or far below the semicircle
    if (Math.hypot(dx, dy) < 18 || y > CY + 12) return;
    const rawRad = Math.atan2(Math.max(0, dy), dx);
    const angleDeg = 180 - (rawRad * 180) / Math.PI;
    setGuessAngle(Math.max(0, Math.min(180, Math.round(angleDeg))));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (phase !== 'GUESS' || isPaused) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || phase !== 'GUESS' || isPaused) return;
    updateAngleFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Already released
    }
  };

  const handleLockGuess = () => {
    if (isPaused) return;
    soundEngine.unlockAudio();
    const earned = scoreWavelength(targetAngle, guessAngle, wedgeWidth);
    if (earned >= 3) soundEngine.play('correct');
    else if (earned === 2) soundEngine.play('tap');
    else soundEngine.play('wrong');
    setValidActions((prev) => {
      const next = [...prev] as [number, number, number];
      ([0, 1, 2] as PlayerIndex[]).forEach((i) => {
        if (i !== psychicIdx) next[i] += 1;
      });
      return next;
    });

    setLastEarned(earned);
    setTeamScore((s) => s + earned);
    setHighlights((prev) => [
      ...prev,
      {
        label: `R${roundIdx + 1}: ${card.leftLabel} ↔ ${card.rightLabel} (+${earned})`,
        status: earned >= 3 ? 'correct' : earned === 2 ? 'info' : 'skip',
      },
    ]);
    setPhase('REVEAL');
  };

  const handleNextRound = () => {
    soundEngine.play('tap');
    if (roundIdx + 1 >= TOTAL_ROUNDS) {
      onRoundComplete({
        gameId: 'wavelength_coop',
        mode: 'COOP',
        rawScores: [teamScore, teamScore, teamScore],
        validActions,
        coopScore: teamScore,
        coopMaxScore: MAX_SCORE,
        summary: `Tim berhasil meraih ${teamScore} dari ${MAX_SCORE} poin spektrum!`,
        highlights,
      });
      return;
    }
    setRoundIdx((r) => r + 1);
    setTargetAngle(rollTarget());
    setGuessAngle(90);
    setClue('');
    setPhase('HANDOFF');
  };

  const showTarget = phase === 'PSYCHIC' || phase === 'REVEAL';
  const showNeedle = phase === 'GUESS' || phase === 'REVEAL';
  const needleTip = polarToCartesian(CX, CY, R - 6, guessAngle);

  const wedges = useMemo(
    () => [
      { start: targetAngle - wedgeWidth * 2.5, end: targetAngle - wedgeWidth * 1.5, fill: '#E69F00', label: '2' },
      { start: targetAngle - wedgeWidth * 1.5, end: targetAngle - wedgeWidth * 0.5, fill: '#009E73', label: '3' },
      { start: targetAngle - wedgeWidth * 0.5, end: targetAngle + wedgeWidth * 0.5, fill: '#0072B2', label: '4' },
      { start: targetAngle + wedgeWidth * 0.5, end: targetAngle + wedgeWidth * 1.5, fill: '#009E73', label: '3' },
      { start: targetAngle + wedgeWidth * 1.5, end: targetAngle + wedgeWidth * 2.5, fill: '#E69F00', label: '2' },
    ],
    [targetAngle, wedgeWidth]
  );

  const renderDial = () => (
    <div className="w-full flex flex-col items-center gap-2">
      <svg
        ref={svgRef}
        viewBox="0 0 320 180"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: 'none' }}
        className="w-full max-w-[340px] select-none"
        aria-label="Dial spektrum Wavelength"
      >
        <path
          d={describeWedge(CX, CY, R, 0, 180)}
          fill={showTarget ? '#FFF3D6' : '#1A2238'}
          stroke="#CBD5E1"
          strokeWidth="3"
        />

        {showTarget &&
          wedges.map((w, idx) => {
            const midAngle = (Math.max(0, w.start) + Math.min(180, w.end)) / 2;
            const labelPos = polarToCartesian(CX, CY, R - 22, midAngle);
            return (
              <g key={idx}>
                <path
                  d={describeWedge(CX, CY, R - 2, w.start, w.end)}
                  fill={w.fill}
                  opacity="0.95"
                  className="transition-opacity duration-300"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y + 4}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="900"
                >
                  {w.label}
                </text>
              </g>
            );
          })}

        {showNeedle && (
          <g>
            <line
              x1={CX}
              y1={CY}
              x2={needleTip.x}
              y2={needleTip.y}
              stroke="#D55E00"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx={needleTip.x} cy={needleTip.y} r="7" fill="#D55E00" stroke="#FFFFFF" strokeWidth="2" />
          </g>
        )}

        <circle cx={CX} cy={CY} r="14" fill="#FFFFFF" stroke="#1A2238" strokeWidth="4" />
      </svg>

      <div className="w-full max-w-[340px] grid grid-cols-2 gap-3 text-xs sm:text-sm font-black">
        <div className="rounded-xl bg-[#0072B2] text-white px-3 py-2 text-left">
          ← {card.leftLabel}
        </div>
        <div className="rounded-xl bg-[#D55E00] text-white px-3 py-2 text-right">
          {card.rightLabel} →
        </div>
      </div>
    </div>
  );

  if (phase === 'SETUP') {
    return (
      <GameSetupShell
        gameId="wavelength_coop"
        title="Wavelength Co-op"
        icon={<Compass className="w-7 h-7" />}
        iconBg="#0072B2"
        iconLip="#005586"
        onStart={handleStart}
        ruleDeck={ruleDeck}
      />
    );
  }

  if (phase === 'HANDOFF') {
    return (
      <PrivacyHandoff
        player={psychic}
        subtitle={`R${roundIdx + 1}/${TOTAL_ROUNDS} · Psikis`}
        warningText="Jangan intip!"
        onUnlock={() => setPhase('PSYCHIC')}
      />
    );
  }

  if (phase === 'PSYCHIC') {
    return (
      <div className="flex-1 flex flex-col gap-4 py-2">
        <div className="mb-surface p-4 text-center flex flex-col items-center gap-3">
          <PlayerBadge player={psychic} showScore={false} />
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
            Ronde {roundIdx + 1} / {TOTAL_ROUNDS} · Beri 1 Petunjuk!
          </p>
          {renderDial()}
          <input
            type="text"
            value={clue}
            onChange={(e) => setClue(e.target.value)}
            placeholder="Petunjuk 1 kata (opsional)"
            maxLength={32}
            className="w-full max-w-sm min-h-[48px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3 text-center font-bold text-[#1A2238]"
          />
          {clueError && (
            <p className="text-xs font-extrabold text-[#D55E00] text-center">{clueError}</p>
          )}
          <TactileButton
            variant="primary"
            onClick={() => {
              const trimmed = clue.trim();
              if (trimmed && /\d|persen|derajat|mentok/i.test(trimmed)) {
                soundEngine.play('wrong');
                setClueError('Petunjuk tidak boleh memakai angka, persen, atau arah langsung!');
                return;
              }
              setClueError(null);
              soundEngine.play('tap');
              setValidActions((prev) => {
                const next = [...prev] as [number, number, number];
                next[psychicIdx] += 1;
                return next;
              });
              setPhase('HANDOFF_GUESS');
            }}
            className="w-full max-w-sm"
          >
            Sembunyikan Target
          </TactileButton>
        </div>
      </div>
    );
  }

  if (phase === 'HANDOFF_GUESS') {
    const nextGuesser = players[((psychicIdx + 1) % 3) as PlayerIndex];
    return (
      <PrivacyHandoff
        player={nextGuesser}
        subtitle="Giliran penebak"
        warningText="Putar jarum bersama."
        buttonLabel="Mulai Tebak"
        onUnlock={() => setPhase('GUESS')}
      />
    );
  }

  if (phase === 'GUESS') {
    return (
      <div className="flex-1 flex flex-col gap-4 py-2">
        <div className="mb-surface p-4 text-center flex flex-col items-center gap-3">
          <div className="flex items-center justify-between w-full text-xs font-extrabold text-[#4A5568]">
            <span>Ronde {roundIdx + 1}/{TOTAL_ROUNDS}</span>
            <span className="text-[#0072B2]">★ {teamScore}</span>
          </div>
          {clue.trim() ? (
            <div className="rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] px-4 py-2 text-lg font-black text-[#1A2238]">
              Petunjuk: &ldquo;{clue.trim()}&rdquo;
            </div>
          ) : (
            <p className="text-sm font-extrabold text-[#1A2238]">
              Dengarkan petunjuk {psychic.name}, lalu putar jarum!
            </p>
          )}

          {renderDial()}

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Geser jarum ke kiri"
              onClick={() => setGuessAngle((a) => Math.max(0, a - 2))}
              className="min-w-[52px] min-h-[48px] rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="text-xs font-extrabold text-[#4A5568] px-2">
              Geser jarum
            </span>
            <button
              type="button"
              aria-label="Geser jarum ke kanan"
              onClick={() => setGuessAngle((a) => Math.min(180, a + 2))}
              className="min-w-[52px] min-h-[48px] rounded-xl bg-[#FFFBF2] border-2 border-[#E2E8F0] flex items-center justify-center text-[#1A2238]"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          <TactileButton variant="correct" onClick={handleLockGuess} className="w-full max-w-sm">
            <Lock className="w-5 h-5" />
            Kunci
          </TactileButton>
        </div>
      </div>
    );
  }

  // REVEAL
  return (
    <div className="flex-1 flex flex-col gap-4 py-2">
      <div className="mb-surface p-5 text-center flex flex-col items-center gap-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#4A5568]">
          R{roundIdx + 1}/{TOTAL_ROUNDS}
        </span>
        <div
          className={`rounded-2xl px-5 py-2 text-2xl font-black ${
            lastEarned === 4
              ? 'bg-[#0072B2] text-white'
              : lastEarned === 3
              ? 'bg-[#009E73] text-[#1A2238]'
              : lastEarned === 2
              ? 'bg-[#E69F00] text-[#1A2238]'
              : 'bg-[#E2E8F0] text-[#4A5568]'
          }`}
        >
          +{lastEarned} Poin Tim!
        </div>
        {renderDial()}
        <p className="text-sm font-bold text-[#4A5568]">
          Total Tim: <strong className="text-[#1A2238]">{teamScore}</strong> / {MAX_SCORE}
        </p>
        <TactileButton variant="primary" onClick={handleNextRound} className="w-full max-w-sm">
          {roundIdx + 1 >= TOTAL_ROUNDS ? 'Hasil Akhir' : 'Lanjut'}
        </TactileButton>
      </div>
    </div>
  );
};
