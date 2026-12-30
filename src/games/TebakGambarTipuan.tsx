import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eraser, Palette, Play, RotateCcw, Send, Undo2 } from 'lucide-react';
import type { DrawfulPrompt, MiniGameProps, PlayerIndex } from '../types/game';
import { DRAWFUL_PROMPTS } from '../data/packs/packDrawful';
import { shuffleArray } from '../utils/textNorm';
import { soundEngine } from '../audio/soundEngine';
import { PlayerBadge } from '../components/PlayerBadge';
import { PrivacyHandoff } from '../components/PrivacyHandoff';
import { TactileButton } from '../components/TactileButton';

type Phase =
  | 'SETUP'
  | 'HANDOFF_DRAW'
  | 'DRAW'
  | 'HANDOFF_BLUFF'
  | 'BLUFF'
  | 'HANDOFF_VOTE'
  | 'VOTE'
  | 'REVEAL';

interface NormPoint {
  x: number; // 0..1
  y: number; // 0..1
}

interface VectorStroke {
  color: string;
  width: number; // normalized relative to base width 320
  points: NormPoint[];
}

interface VoteOption {
  id: string;
  text: string;
  kind: 'REAL' | 'LIE' | 'SHARED_LIE' | 'DECOY';
  ownerIds: PlayerIndex[];
}

const BRUSH_COLORS = ['#1A2238', '#0072B2', '#D55E00', '#009E73', '#E69F00'] as const;
const BRUSH_SIZES = [
  { label: 'Kecil', width: 4 },
  { label: 'Tebal', width: 10 },
] as const;

function normalizeTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ');
}

function drawStrokesToCanvas(
  canvas: HTMLCanvasElement,
  strokes: VectorStroke[],
  widthCss: number,
  heightCss: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(widthCss));
  const h = Math.max(1, Math.round(heightCss));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Fill pure white so JPEG export never produces black background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const scale = w / 320;
  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = Math.max(1.5, stroke.width * scale);

    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
    for (let i = 1; i < stroke.points.length - 1; i += 1) {
      const curr = stroke.points[i];
      const next = stroke.points[i + 1];
      const midX = ((curr.x + next.x) * 0.5) * w;
      const midY = ((curr.y + next.y) * 0.5) * h;
      ctx.quadraticCurveTo(curr.x * w, curr.y * h, midX, midY);
    }
    const last = stroke.points[stroke.points.length - 1];
    ctx.lineTo(last.x * w, last.y * h);
    ctx.stroke();
  }
}

function pickUnusedDecoys(
  prompt: DrawfulPrompt,
  blockedNorms: Set<string>,
  needed: number
): string[] {
  const results: string[] = [];
  const candidatePool: string[] = [
    ...prompt.decoyPool,
    ...DRAWFUL_PROMPTS.filter((p) => p.id !== prompt.id).flatMap((p) => p.decoyPool),
  ];

  for (const raw of candidatePool) {
    const norm = normalizeTitle(raw);
    if (!norm || blockedNorms.has(norm)) continue;
    blockedNorms.add(norm);
    results.push(raw);
    if (results.length >= needed) break;
  }
  return results;
}

export const TebakGambarTipuan: React.FC<MiniGameProps> = ({
  players,
  turnOffset,
  difficultyFilter,
  ageAssistEnabled,
  isPaused,
  onRoundComplete,
}) => {
  const [phase, setPhase] = useState<Phase>('SETUP');
  const [totalRounds, setTotalRounds] = useState<3 | 6>(3);
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [prompts, setPrompts] = useState<DrawfulPrompt[]>([]);

  // Drawing state (stored as vector strokes so rotation/ResizeObserver never wipes art)
  const [strokes, setStrokes] = useState<VectorStroke[]>([]);
  const [brushColor, setBrushColor] = useState<string>(BRUSH_COLORS[0]);
  const [brushWidth, setBrushWidth] = useState<number>(BRUSH_SIZES[0].width);
  const [artDataUrl, setArtDataUrl] = useState<string>('');
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<VectorStroke | null>(null);

  // Bluffing & Voting state
  const [bluffStep, setBluffStep] = useState<0 | 1>(0);
  const [bluffText, setBluffText] = useState<string>('');
  const [bluffError, setBluffError] = useState<string | null>(null);
  const [bluffTimeLeft, setBluffTimeLeft] = useState<number>(30);
  const [bluffs, setBluffs] = useState<{ authorId: PlayerIndex; text: string; norm: string }[]>([]);

  const [voteStep, setVoteStep] = useState<0 | 1>(0);
  const [options, setOptions] = useState<VoteOption[]>([]);
  const [votes, setVotes] = useState<{ voterId: PlayerIndex; optionId: string }[]>([]);

  // Scoring state
  const [scores, setScores] = useState<[number, number, number]>([0, 0, 0]);
  const [validActions, setValidActions] = useState<[number, number, number]>([0, 0, 0]);
  const [lastDelta, setLastDelta] = useState<[number, number, number]>([0, 0, 0]);
  const [highlights, setHighlights] = useState<{ label: string; status: 'correct' | 'skip' | 'info' }[]>([]);

  const artistIdx = ((turnOffset + roundIdx) % 3) as PlayerIndex;
  const artist = players[artistIdx];

  const nonArtistIds = useMemo<[PlayerIndex, PlayerIndex]>(() => {
    const others = ([0, 1, 2] as PlayerIndex[]).filter((id) => id !== artistIdx);
    return [others[0], others[1]];
  }, [artistIdx]);

  const currentPrompt = prompts[roundIdx % Math.max(1, prompts.length)] ?? DRAWFUL_PROMPTS[0];
  const activeBlufferId = nonArtistIds[bluffStep];
  const activeBluffer = players[activeBlufferId];
  const activeVoterId = nonArtistIds[voteStep];
  const activeVoter = players[activeVoterId];

  const repaintCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const list = activeStrokeRef.current ? [...strokes, activeStrokeRef.current] : strokes;
    drawStrokesToCanvas(canvas, list, rect.width, rect.height);
  }, [strokes]);

  useEffect(() => {
    if (phase !== 'DRAW') return;
    repaintCanvas();
    const wrap = canvasWrapRef.current;
    if (!wrap || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      repaintCanvas();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [phase, repaintCanvas]);

  // Bluff timer (respects isPaused, gives +10s to SD players when ageAssistEnabled)
  useEffect(() => {
    if (phase !== 'BLUFF' || isPaused) return;
    if (bluffTimeLeft <= 0) return;
    const id = window.setTimeout(() => {
      setBluffTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, isPaused, bluffTimeLeft]);

  const startGame = () => {
    soundEngine.unlockAudio();
    soundEngine.play('tap');
    let pool = DRAWFUL_PROMPTS;
    if (difficultyFilter === 'SD') {
      pool = DRAWFUL_PROMPTS.filter((p) => p.ageTier === 'SD');
    } else if (difficultyFilter === 'SMP') {
      pool = DRAWFUL_PROMPTS.filter((p) => p.ageTier === 'SMP');
    }
    const shuffled = shuffleArray(pool.length >= 3 ? pool : DRAWFUL_PROMPTS);
    setPrompts(shuffled);
    setRoundIdx(0);
    setStrokes([]);
    setArtDataUrl('');
    setBluffStep(0);
    setBluffs([]);
    setVoteStep(0);
    setOptions([]);
    setVotes([]);
    setScores([0, 0, 0]);
    setValidActions([0, 0, 0]);
    setLastDelta([0, 0, 0]);
    setHighlights([]);
    setPhase('HANDOFF_DRAW');
  };

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): NormPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback if pointer capture unsupported
    }
    activeStrokeRef.current = {
      color: brushColor,
      width: brushWidth,
      points: [pt],
    };
    repaintCanvas();
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    const prev = active.points[active.points.length - 1];
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist < 0.004) return;
    active.points.push(pt);
    repaintCanvas();
  };

  const commitActiveStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = activeStrokeRef.current;
    if (!active) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, active]);
  };

  const handleUndoStroke = () => {
    soundEngine.play('tap');
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClearCanvas = () => {
    soundEngine.play('tap');
    activeStrokeRef.current = null;
    setStrokes([]);
  };

  const handleFinishDrawing = () => {
    if (strokes.length === 0) {
      soundEngine.play('skip');
      return;
    }
    soundEngine.play('correct');

    // Export JPEG (0.7) fallback snapshot (iOS Safari safe — never image/webp)
    const canvas = canvasRef.current;
    if (canvas) {
      try {
        setArtDataUrl(canvas.toDataURL('image/jpeg', 0.7));
      } catch {
        setArtDataUrl('');
      }
    }

    setValidActions((prev) => {
      const next = [...prev] as [number, number, number];
      next[artistIdx] += 1;
      return next;
    });

    setBluffStep(0);
    setBluffs([]);
    setBluffText('');
    setBluffError(null);
    setPhase('HANDOFF_BLUFF');
  };

  const openBluffTurn = () => {
    const targetPlayer = players[nonArtistIds[bluffStep]];
    const seconds = ageAssistEnabled && targetPlayer.ageTier === 'SD' ? 40 : 30;
    setBluffText('');
    setBluffError(null);
    setBluffTimeLeft(seconds);
    setPhase('BLUFF');
  };

  const buildShuffledOptions = (
    collectedBluffs: { authorId: PlayerIndex; text: string; norm: string }[]
  ): VoteOption[] => {
    const realNorm = normalizeTitle(currentPrompt.prompt);
    const blocked = new Set<string>([realNorm]);
    const list: VoteOption[] = [
      {
        id: 'opt-real',
        text: currentPrompt.prompt,
        kind: 'REAL',
        ownerIds: [artistIdx],
      },
    ];

    const [b1, b2] = collectedBluffs;
    if (b1.norm === b2.norm) {
      // Duplicate-Lie Merge -> SHARED_LIE + pull 2 unused system decoys for 4 distinct options
      blocked.add(b1.norm);
      list.push({
        id: 'opt-shared',
        text: b1.text,
        kind: 'SHARED_LIE',
        ownerIds: [b1.authorId, b2.authorId],
      });
      const decoys = pickUnusedDecoys(currentPrompt, blocked, 2);
      decoys.forEach((d, idx) => {
        list.push({
          id: `opt-decoy-${idx}`,
          text: d,
          kind: 'DECOY',
          ownerIds: [],
        });
      });
    } else {
      blocked.add(b1.norm);
      blocked.add(b2.norm);
      list.push({
        id: `opt-lie-${b1.authorId}`,
        text: b1.text,
        kind: 'LIE',
        ownerIds: [b1.authorId],
      });
      list.push({
        id: `opt-lie-${b2.authorId}`,
        text: b2.text,
        kind: 'LIE',
        ownerIds: [b2.authorId],
      });
      const decoys = pickUnusedDecoys(currentPrompt, blocked, 1);
      if (decoys[0]) {
        list.push({
          id: 'opt-decoy-0',
          text: decoys[0],
          kind: 'DECOY',
          ownerIds: [],
        });
      }
    }

    return shuffleArray(list);
  };

  const handleSubmitBluff = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bluffText.trim();
    const norm = normalizeTitle(cleaned);
    const realNorm = normalizeTitle(currentPrompt.prompt);

    if (!norm) {
      soundEngine.play('skip');
      setBluffError('Ketik 1 judul tipuan terlebih dahulu.');
      return;
    }

    if (norm === realNorm) {
      soundEngine.play('skip');
      setBluffTimeLeft((prev) => prev + 10);
      setBluffText('');
      setBluffError('Ups, itu judul aslinya! Buat tipuan lain ya (+10 detik).');
      return;
    }

    soundEngine.play('correct');
    setValidActions((prev) => {
      const next = [...prev] as [number, number, number];
      next[activeBlufferId] += 1;
      return next;
    });

    const updated = [...bluffs, { authorId: activeBlufferId, text: cleaned, norm }];
    setBluffs(updated);
    setBluffText('');
    setBluffError(null);

    if (bluffStep === 0) {
      setBluffStep(1);
      setPhase('HANDOFF_BLUFF');
    } else {
      const built = buildShuffledOptions(updated);
      setOptions(built);
      setVoteStep(0);
      setVotes([]);
      setPhase('HANDOFF_VOTE');
    }
  };

  const handlePickIdeaDecoy = () => {
    const blocked = new Set<string>([
      normalizeTitle(currentPrompt.prompt),
      ...bluffs.map((b) => b.norm),
    ]);
    const suggestion = pickUnusedDecoys(currentPrompt, blocked, 1)[0];
    if (suggestion) {
      soundEngine.play('tap');
      setBluffText(suggestion);
      setBluffError(null);
    }
  };

  const handleCastVote = (option: VoteOption) => {
    // Hard guard: Artist cannot vote; players cannot vote for their own lie
    if (activeVoterId === artistIdx || option.ownerIds.includes(activeVoterId)) {
      soundEngine.play('skip');
      return;
    }

    soundEngine.play('tap');
    const updatedVotes = [...votes, { voterId: activeVoterId, optionId: option.id }];
    setVotes(updatedVotes);

    if (voteStep === 0) {
      setVoteStep(1);
      setPhase('HANDOFF_VOTE');
      return;
    }

    // Score calculation:
    // Real -> Voter +2, Artist +1; Fooled rival -> Fake author(s) +1; System decoy -> 0
    const delta: [number, number, number] = [0, 0, 0];
    for (const v of updatedVotes) {
      const chosen = options.find((o) => o.id === v.optionId);
      if (!chosen) continue;
      if (chosen.kind === 'REAL') {
        delta[v.voterId] += 2;
        delta[artistIdx] += 1;
      } else if (chosen.kind === 'LIE' || chosen.kind === 'SHARED_LIE') {
        for (const owner of chosen.ownerIds) {
          delta[owner] += 1;
        }
      }
    }

    setLastDelta(delta);
    setScores((prev) => [prev[0] + delta[0], prev[1] + delta[1], prev[2] + delta[2]]);
    setHighlights((prev) => [
      ...prev,
      { label: `R${roundIdx + 1}: ${currentPrompt.prompt} (Karya ${artist.name})`, status: 'info' },
    ]);
    soundEngine.play('correct');
    setPhase('REVEAL');
  };

  const handleNextRound = () => {
    if (roundIdx + 1 >= totalRounds) {
      soundEngine.play('roundOver');
      onRoundComplete({
        gameId: 'tebak_gambar_tipuan',
        mode: 'COMPETITIVE',
        rawScores: scores,
        validActions,
        summary: `Selesai ${totalRounds} ronde gambar & tipuan kocak!`,
        highlights,
      });
      return;
    }

    soundEngine.play('tap');
    setRoundIdx((prev) => prev + 1);
    setStrokes([]);
    setArtDataUrl('');
    setBluffStep(0);
    setBluffs([]);
    setVoteStep(0);
    setOptions([]);
    setVotes([]);
    setLastDelta([0, 0, 0]);
    setPhase('HANDOFF_DRAW');
  };

  const renderArtPreview = () => (
    <div className="w-full rounded-2xl border-2 border-[#E2E8F0] bg-white overflow-hidden aspect-[4/3] flex items-center justify-center">
      {artDataUrl ? (
        <img
          src={artDataUrl}
          alt="Gambar karya pemain"
          className="w-full h-full object-contain bg-white"
        />
      ) : (
        <span className="text-xs font-bold text-[#4A5568]">Karya gambar tersimpan</span>
      )}
    </div>
  );

  if (phase === 'SETUP') {
    return (
      <div className="flex flex-col gap-4 pb-6">
        <section className="mb-surface p-5 flex flex-col gap-3 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#0072B2] text-white flex items-center justify-center shadow-[0_4px_0_#005586]">
            <Palette className="w-7 h-7" />
          </div>
          <h1 className="mb-card-title text-[#1A2238]">Tebak Gambar Tipuan</h1>
          <p className="text-sm font-semibold text-[#4A5568]">
            1 pemain menggambar judul konyol. 2 pemain lain menulis <strong>judul tipuan</strong>,
            lalu menebak mana judul asli di antara 4 pilihan unik!
          </p>
        </section>

        <section className="mb-surface p-4 flex flex-col gap-2.5">
          <span className="text-xs font-extrabold uppercase tracking-wide text-[#4A5568]">
            Jumlah Ronde
          </span>
          <div className="grid grid-cols-2 gap-2">
            {([3, 6] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  setTotalRounds(cnt);
                }}
                className={`min-h-[48px] rounded-xl border-2 text-sm font-extrabold ${
                  totalRounds === cnt
                    ? 'bg-[#1A2238] border-[#1A2238] text-white'
                    : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#4A5568]'
                }`}
              >
                {cnt} Ronde ({cnt / 3}× gambar/pemain)
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-3 gap-2">
          {players.map((p) => (
            <PlayerBadge key={p.id} player={p} compact showScore={false} />
          ))}
        </div>

        <TactileButton variant="primary" size="lg" onClick={startGame}>
          <Play className="w-5 h-5" />
          Mulai Menggambar!
        </TactileButton>
      </div>
    );
  }

  if (phase === 'HANDOFF_DRAW') {
    return (
      <PrivacyHandoff
        player={artist}
        subtitle={`Penggambar Ronde ${roundIdx + 1}/${totalRounds}`}
        warningText="2 pemain lain jangan mengintip judul gambarnya!"
        onUnlock={() => setPhase('DRAW')}
      />
    );
  }

  if (phase === 'HANDOFF_BLUFF') {
    return (
      <PrivacyHandoff
        player={activeBluffer}
        subtitle="Buat 1 Judul Tipuan untuk gambar ini"
        warningText="Pemain lain jangan mengintip judul tipuanmu!"
        onUnlock={openBluffTurn}
      />
    );
  }

  if (phase === 'HANDOFF_VOTE') {
    return (
      <PrivacyHandoff
        player={activeVoter}
        subtitle="Pilih Judul yang Paling Asli!"
        warningText={`${artist.name} (Penggambar) tidak ikut memilih.`}
        onUnlock={() => setPhase('VOTE')}
      />
    );
  }

  if (phase === 'DRAW') {
    return (
      <div className="flex flex-col gap-3 pb-6">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#4A5568]">
          <span>Ronde {roundIdx + 1} / {totalRounds}</span>
          <span>
            {artist.symbol} {artist.name} (Penggambar)
          </span>
        </div>

        <section className="mb-surface p-3.5 text-center border-2 border-[#0072B2]/30">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0072B2]">
            Gambar Judul Ini:
          </span>
          <div className="text-xl font-black text-[#1A2238]">{currentPrompt.prompt}</div>
        </section>

        <div
          ref={canvasWrapRef}
          className="w-full aspect-[4/3] rounded-2xl border-2 border-[#1A2238]/20 bg-white overflow-hidden shadow-sm"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={commitActiveStroke}
            onPointerCancel={commitActiveStroke}
            className="w-full h-full block touch-none cursor-crosshair"
          />
        </div>

        {/* Palette & Tools */}
        <div className="mb-surface p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {BRUSH_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Warna ${color}`}
                onClick={() => {
                  soundEngine.play('tap');
                  setBrushColor(color);
                }}
                style={{ backgroundColor: color }}
                className={`w-9 h-9 rounded-full border-2 ${
                  brushColor === color ? 'border-[#1A2238] scale-110 ring-2 ring-[#0072B2]/40' : 'border-white'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {BRUSH_SIZES.map((sz) => (
              <button
                key={sz.label}
                type="button"
                onClick={() => {
                  soundEngine.play('tap');
                  setBrushWidth(sz.width);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 ${
                  brushWidth === sz.width
                    ? 'bg-[#1A2238] border-[#1A2238] text-white'
                    : 'bg-[#FFFBF2] border-[#E2E8F0] text-[#4A5568]'
                }`}
              >
                {sz.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleUndoStroke}
              aria-label="Urungkan goresan"
              disabled={strokes.length === 0}
              className="min-w-[40px] min-h-[38px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] text-[#1A2238] flex items-center justify-center disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              aria-label="Hapus kanvas"
              disabled={strokes.length === 0}
              className="min-w-[40px] min-h-[38px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] text-[#D55E00] flex items-center justify-center disabled:opacity-40"
            >
              <Eraser className="w-4 h-4" />
            </button>
          </div>
        </div>

        <TactileButton
          variant="correct"
          size="lg"
          disabled={strokes.length === 0}
          onClick={handleFinishDrawing}
        >
          <Check className="w-5 h-5" />
          Selesai Menggambar
        </TactileButton>
      </div>
    );
  }

  if (phase === 'BLUFF') {
    return (
      <div className="flex flex-col gap-3.5 pb-6">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#4A5568]">
          <span>Ronde {roundIdx + 1} / {totalRounds}</span>
          <span
            className={`rounded-lg px-2.5 py-1 tabular-nums ${
              bluffTimeLeft <= 8 ? 'bg-[#D55E00]/15 text-[#D55E00]' : 'bg-[#0072B2]/10 text-[#0072B2]'
            }`}
          >
            Sisa {bluffTimeLeft} dtk
          </span>
        </div>

        <PlayerBadge player={activeBluffer} active showScore={false} />
        {renderArtPreview()}

        <form onSubmit={handleSubmitBluff} className="mb-surface p-4 flex flex-col gap-3">
          <label htmlFor="drawful-bluff" className="text-xs font-extrabold text-[#4A5568]">
            Menurutmu gambar apa ini? Tulis 1 judul tipuan yang meyakinkan!
          </label>
          <input
            id="drawful-bluff"
            type="text"
            value={bluffText}
            onChange={(e) => {
              setBluffText(e.target.value);
              setBluffError(null);
            }}
            placeholder="Contoh: Kuda Naik Perahu"
            autoComplete="off"
            className="min-h-[50px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3.5 text-base font-extrabold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
          />

          {bluffError && (
            <p className="rounded-xl bg-[#D55E00]/12 px-3 py-2 text-xs font-extrabold text-[#D55E00]">
              {bluffError}
            </p>
          )}

          {bluffTimeLeft === 0 && !bluffText.trim() && (
            <button
              type="button"
              onClick={handlePickIdeaDecoy}
              className="rounded-xl border-2 border-[#E69F00] bg-[#E69F00]/15 px-3 py-2 text-xs font-extrabold text-[#1A2238]"
            >
              Waktu habis — Pakai Ide Judul Tipuan Acak
            </button>
          )}

          <TactileButton type="submit" variant="primary" size="lg">
            <Send className="w-5 h-5" />
            Kunci Tipuan
          </TactileButton>
        </form>
      </div>
    );
  }

  if (phase === 'VOTE') {
    const sharedLieDetected = options.some((o) => o.kind === 'SHARED_LIE');
    return (
      <div className="flex flex-col gap-3.5 pb-6">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#4A5568]">
          <span>Ronde {roundIdx + 1} / {totalRounds}</span>
          <span>Penggambar ({artist.name}) tidak ikut memilih</span>
        </div>

        <PlayerBadge player={activeVoter} active showScore={false} />
        {renderArtPreview()}

        {sharedLieDetected && (
          <p className="text-center text-xs font-extrabold text-[#0072B2] bg-[#0072B2]/10 rounded-xl px-3 py-1.5">
            2 tipuan sama persis digabung menjadi 1 pilihan + ditambah pengecoh ekstra!
          </p>
        )}

        <div className="grid grid-cols-1 gap-2.5">
          {options.map((opt) => {
            const isOwnLie = opt.ownerIds.includes(activeVoterId);
            return (
              <TactileButton
                key={opt.id}
                variant={isOwnLie ? 'neutral' : 'primary'}
                disabled={isOwnLie}
                onClick={() => handleCastVote(opt)}
                className="justify-between text-left"
              >
                <span className="break-words">{opt.text}</span>
                {isOwnLie && (
                  <span className="rounded-lg bg-[#E2E8F0] px-2 py-0.5 text-[11px] font-extrabold text-[#4A5568] shrink-0">
                    Tipuanmu
                  </span>
                )}
              </TactileButton>
            );
          })}
        </div>
      </div>
    );
  }

  // REVEAL
  return (
    <div className="flex flex-col gap-3.5 pb-6">
      <section className="mb-surface p-4 text-center flex flex-col gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#009E73]">
          Jawaban Asli ({artist.name})
        </span>
        <h2 className="mb-card-title text-[#1A2238]">{currentPrompt.prompt}</h2>
        {renderArtPreview()}
      </section>

      <section className="mb-surface p-3.5 flex flex-col gap-2">
        {options.map((opt) => {
          const pickedBy = votes
            .filter((v) => v.optionId === opt.id)
            .map((v) => players[v.voterId]);
          const ownerNames = opt.ownerIds.map((id) => players[id].name).join(' & ');
          return (
            <div
              key={opt.id}
              className={`rounded-xl border-2 p-2.5 flex flex-col gap-1 ${
                opt.kind === 'REAL'
                  ? 'border-[#009E73] bg-[#009E73]/10'
                  : 'border-[#E2E8F0] bg-[#FFFBF2]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-[#1A2238]">{opt.text}</span>
                <span className="text-[10px] font-extrabold uppercase text-[#4A5568] shrink-0">
                  {opt.kind === 'REAL'
                    ? 'Asli'
                    : opt.kind === 'DECOY'
                    ? 'Pengecoh Sistem'
                    : opt.kind === 'SHARED_LIE'
                    ? `Gabungan: ${ownerNames}`
                    : `Tipuan: ${ownerNames}`}
                </span>
              </div>
              {pickedBy.length > 0 && (
                <div className="text-xs font-bold text-[#0072B2]">
                  Dipilih oleh: {pickedBy.map((p) => `${p.symbol} ${p.name}`).join(', ')}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-3 gap-2">
        {players.map((p) => (
          <div
            key={p.id}
            className="mb-surface p-2.5 text-center flex flex-col gap-0.5"
          >
            <span className="text-xs font-extrabold truncate text-[#1A2238]">
              {p.symbol} {p.name}
            </span>
            <span className="text-sm font-black text-[#009E73]">+{lastDelta[p.id]}</span>
            <span className="text-[10px] font-bold text-[#4A5568]">Total: {scores[p.id]}</span>
          </div>
        ))}
      </div>

      <TactileButton variant="primary" size="lg" onClick={handleNextRound}>
        <RotateCcw className="w-5 h-5" />
        {roundIdx + 1 >= totalRounds ? 'Lihat Hasil Akhir' : 'Ronde Berikutnya'}
      </TactileButton>
    </div>
  );
};
