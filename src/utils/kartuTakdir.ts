import type { KartuTakdirDef, KartuTakdirId, PlayerIndex } from '../types/game';
import { shuffleArray } from './textNorm';

export const KARTU_TAKDIR_LIST: readonly KartuTakdirDef[] = [
  {
    id: 'POIN_GANDA',
    title: 'Poin Ganda',
    badge: '2× Poin',
    subtitle: 'Semua poin medley yang didapat ronde ini dikalikan 2.',
    iconName: 'Zap',
    category: 'SCORE',
    appliesToCompetitive: true,
    appliesToCoop: true,
  },
  {
    id: 'TAHTA_TERBALIK',
    title: 'Tahta Terbalik',
    badge: 'Skor Terbalik',
    subtitle: 'Peringkat poin kompetitif dibalik! Pemain AFK (0 aksi) tetap 0.',
    iconName: 'ArrowDownUp',
    category: 'SCORE',
    appliesToCompetitive: true,
    appliesToCoop: false,
  },
  {
    id: 'RAMPAS_MAHKOTA',
    title: 'Rampas Mahkota',
    badge: 'Rebut 1 Poin',
    subtitle: 'Pemenang ronde mengambil 1 poin ekstra dari pemimpin klasemen.',
    iconName: 'Crown',
    category: 'SCORE',
    appliesToCompetitive: true,
    appliesToCoop: false,
  },
  {
    id: 'AMAN_BERSAMA',
    title: 'Aman Bersama',
    badge: 'Min +2 Poin',
    subtitle: 'Semua pemain aktif dijamin mendapat minimal +2 poin ronde ini.',
    iconName: 'ShieldCheck',
    category: 'SCORE',
    appliesToCompetitive: true,
    appliesToCoop: true,
  },
  {
    id: 'TANGAN_LEMAH',
    title: 'Tangan Lemah',
    badge: 'Aturan Unik',
    subtitle: 'Saat memperagakan, menulis, atau memilih: wajib pakai tangan non-dominan!',
    iconName: 'Hand',
    category: 'RULE',
    appliesToCompetitive: true,
    appliesToCoop: true,
  },
  {
    id: 'KABUT_RAHASIA',
    title: 'Kabut Rahasia',
    badge: 'Aturan Unik',
    subtitle: 'Ronde misterius: kurangi petunjuk lisan atau beri maksimal 1 kata singkat!',
    iconName: 'EyeOff',
    category: 'RULE',
    appliesToCompetitive: true,
    appliesToCoop: true,
  },
];

export const KARTU_TAKDIR_MAP: Record<KartuTakdirId, KartuTakdirDef> = {
  POIN_GANDA: KARTU_TAKDIR_LIST[0],
  TAHTA_TERBALIK: KARTU_TAKDIR_LIST[1],
  RAMPAS_MAHKOTA: KARTU_TAKDIR_LIST[2],
  AMAN_BERSAMA: KARTU_TAKDIR_LIST[3],
  TANGAN_LEMAH: KARTU_TAKDIR_LIST[4],
  KABUT_RAHASIA: KARTU_TAKDIR_LIST[5],
};

const CATCHUP_CARD_IDS: readonly KartuTakdirId[] = [
  'RAMPAS_MAHKOTA',
  'TAHTA_TERBALIK',
  'POIN_GANDA',
];

export function getTakdirDef(id: KartuTakdirId | null | undefined): KartuTakdirDef | null {
  if (!id) return null;
  return KARTU_TAKDIR_MAP[id] ?? null;
}

export function resolveTakdirPicker(
  medleyPoints: [number, number, number],
  rng: () => number = Math.random
): PlayerIndex | 'TIE_AUTO' {
  const minPts = Math.min(medleyPoints[0], medleyPoints[1], medleyPoints[2]);
  const lowestIndices: PlayerIndex[] = [];
  for (let i = 0; i < 3; i += 1) {
    if (medleyPoints[i] === minPts) {
      lowestIndices.push(i as PlayerIndex);
    }
  }
  if (lowestIndices.length === 3) {
    return 'TIE_AUTO';
  }
  if (lowestIndices.length === 1) {
    return lowestIndices[0];
  }
  const pick = Math.floor(rng() * lowestIndices.length) % lowestIndices.length;
  return lowestIndices[pick];
}

export function drawTakdirChoices(
  roundIndex: number,
  gameMode: 'COMPETITIVE' | 'COOP',
  medleyPoints: [number, number, number]
): [KartuTakdirId, KartuTakdirId] {
  const eligible = KARTU_TAKDIR_LIST.filter((card) =>
    gameMode === 'COOP' ? card.appliesToCoop : card.appliesToCompetitive
  );

  const sorted = [...medleyPoints].sort((a, b) => b - a);
  const leaderGap = sorted[0] - sorted[1];
  const needsCatchUp = roundIndex === 2 && leaderGap >= 3;

  if (needsCatchUp) {
    const catchUpPool = eligible.filter((c) => CATCHUP_CARD_IDS.includes(c.id));
    if (catchUpPool.length > 0) {
      const guaranteed = shuffleArray(catchUpPool)[0];
      const remaining = shuffleArray(eligible.filter((c) => c.id !== guaranteed.id));
      const second = remaining[0] ?? guaranteed;
      return shuffleArray([guaranteed.id, second.id]) as [KartuTakdirId, KartuTakdirId];
    }
  }

  const picked = shuffleArray(eligible).slice(0, 2);
  return [picked[0].id, picked[1].id];
}

function rankToCompetitivePoints(rank: number, isFinalRound: boolean): number {
  if (isFinalRound) {
    if (rank === 1) return 4;
    if (rank === 2) return 2;
    return 1;
  }
  return Math.max(1, 4 - rank);
}

export interface ApplyTakdirArgs {
  cardId: KartuTakdirId | null | undefined;
  basePoints: [number, number, number];
  rawScores: [number, number, number];
  validActions: [number, number, number];
  mode: 'COMPETITIVE' | 'COOP';
  medleyPointsBefore: [number, number, number];
  isFinalRound?: boolean;
}

export interface ApplyTakdirResult {
  points: [number, number, number];
  note: string | null;
}

export function applyKartuTakdirToDelta(args: ApplyTakdirArgs): ApplyTakdirResult {
  const {
    cardId,
    basePoints,
    rawScores,
    validActions,
    mode,
    medleyPointsBefore,
    isFinalRound = false,
  } = args;

  const out: [number, number, number] = [basePoints[0], basePoints[1], basePoints[2]];
  if (!cardId) return { points: out, note: null };

  const def = getTakdirDef(cardId);
  if (!def) return { points: out, note: null };

  if (def.category === 'RULE') {
    return { points: out, note: `${def.title}: ${def.subtitle}` };
  }

  if (cardId === 'POIN_GANDA') {
    return {
      points: [out[0] * 2, out[1] * 2, out[2] * 2],
      note: 'Poin Ganda aktif: semua poin ronde ini ×2.',
    };
  }

  if (cardId === 'AMAN_BERSAMA') {
    let boostedCount = 0;
    for (let i = 0; i < 3; i += 1) {
      const isAfk = mode === 'COMPETITIVE' && rawScores[i] === 0 && validActions[i] === 0;
      if (!isAfk && out[i] < 2) {
        out[i] = 2;
        boostedCount += 1;
      }
    }
    return {
      points: out,
      note:
        boostedCount > 0
          ? 'Aman Bersama aktif: pemain aktif dijamin minimal +2 poin.'
          : 'Aman Bersama aktif: semua pemain aktif sudah meraih ≥ 2 poin.',
    };
  }

  if (cardId === 'TAHTA_TERBALIK') {
    if (mode !== 'COMPETITIVE') {
      return { points: out, note: 'Tahta Terbalik tidak berlaku di ronde Co-op.' };
    }
    const isActive: [boolean, boolean, boolean] = [
      !(rawScores[0] === 0 && validActions[0] === 0),
      !(rawScores[1] === 0 && validActions[1] === 0),
      !(rawScores[2] === 0 && validActions[2] === 0),
    ];
    for (let i = 0; i < 3; i += 1) {
      if (!isActive[i]) {
        out[i] = 0;
        continue;
      }
      let strictlyLower = 0;
      for (let j = 0; j < 3; j += 1) {
        if (j !== i && isActive[j] && rawScores[j] < rawScores[i]) {
          strictlyLower += 1;
        }
      }
      const reversedRank = 1 + strictlyLower;
      out[i] = rankToCompetitivePoints(reversedRank, isFinalRound);
    }
    return {
      points: out,
      note: 'Tahta Terbalik aktif: peringkat dibalik (pemain AFK 0 aksi tetap 0).',
    };
  }

  if (cardId === 'RAMPAS_MAHKOTA') {
    if (mode !== 'COMPETITIVE') {
      return { points: out, note: 'Rampas Mahkota tidak berlaku di ronde Co-op.' };
    }
    const maxBefore = Math.max(
      medleyPointsBefore[0],
      medleyPointsBefore[1],
      medleyPointsBefore[2]
    );
    if (maxBefore <= 0) {
      return {
        points: out,
        note: 'Rampas Mahkota belum aktif: belum ada pemimpin klasemen.',
      };
    }

    const leaderIndices = ([0, 1, 2] as const).filter(
      (i) => medleyPointsBefore[i] === maxBefore
    );
    if (leaderIndices.length !== 1) {
      return {
        points: out,
        note: 'Rampas Mahkota ditunda: posisi puncak sedang seri.',
      };
    }
    const leaderIdx = leaderIndices[0];

    const activeIndices = ([0, 1, 2] as const).filter(
      (i) => !(rawScores[i] === 0 && validActions[i] === 0)
    );
    if (activeIndices.length === 0) {
      return { points: out, note: 'Rampas Mahkota tidak aktif: tidak ada pemain aktif.' };
    }

    const maxRaw = Math.max(...activeIndices.map((i) => rawScores[i]));
    const winnerIndices = activeIndices.filter((i) => rawScores[i] === maxRaw);

    if (winnerIndices.length === 1 && winnerIndices[0] !== leaderIdx) {
      const winnerIdx = winnerIndices[0];
      out[winnerIdx] += 1;
      out[leaderIdx] -= 1;
      return {
        points: out,
        note: 'Rampas Mahkota aktif: pemenang ronde merebut 1 poin dari pemimpin klasemen!',
      };
    }

    return {
      points: out,
      note: 'Rampas Mahkota aktif: pemimpin klasemen berhasil mempertahankan mahkotanya.',
    };
  }

  return { points: out, note: null };
}
