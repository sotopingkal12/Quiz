import type { DifficultyFilter, PromptCard, WordPack } from '../../types/game';
import { shuffleArray } from '../../utils/textNorm';
import { PACK_HEWAN } from './packHewan';
import { PACK_HEWAN_EXT } from './packHewanExt';
import { PACK_MAKANAN } from './packMakanan';
import { PACK_MAKANAN_EXT } from './packMakananExt';
import { PACK_SEHARI_HARI } from './packSehariHari';
import { PACK_SEHARI_HARI_EXT } from './packSehariHariExt';

export const STARTER_PACKS: WordPack[] = [
  {
    ...PACK_HEWAN,
    description: '60 satwa Indonesia & hewan akrab keluarga (30 SD, 30 SMP).',
    items: [...PACK_HEWAN.items, ...PACK_HEWAN_EXT],
  },
  {
    ...PACK_MAKANAN,
    description: '60 kuliner & jajanan Nusantara ramah keluarga (30 SD, 30 SMP).',
    items: [...PACK_MAKANAN.items, ...PACK_MAKANAN_EXT],
  },
  {
    ...PACK_SEHARI_HARI,
    description: '60 benda dan kegiatan rumah/sekolah akrab keluarga (30 SD, 30 SMP).',
    items: [...PACK_SEHARI_HARI.items, ...PACK_SEHARI_HARI_EXT],
  },
];

export function getAllAvailablePacks(customPacks: WordPack[]): WordPack[] {
  return [...STARTER_PACKS, ...customPacks];
}

export function getFilteredWords(
  packIds: string[],
  difficultyFilter: DifficultyFilter,
  customPacks: WordPack[] = [],
  preferSD = false
): PromptCard[] {
  const all = getAllAvailablePacks(customPacks);
  const chosen = all.filter((pack) => packIds.includes(pack.id));
  const pool = (chosen.length > 0 ? chosen : STARTER_PACKS).flatMap((pack) => pack.items);

  let filtered = pool;
  if (difficultyFilter === 'SD') {
    const sdOnly = pool.filter((card) => card.ageTier === 'SD');
    filtered = sdOnly.length >= 6 ? sdOnly : pool;
  } else if (difficultyFilter === 'SMP') {
    const smpOnly = pool.filter((card) => card.ageTier === 'SMP');
    filtered = smpOnly.length >= 6 ? smpOnly : pool;
  }

  if (preferSD) {
    const sdCards = shuffleArray(filtered.filter((card) => card.ageTier === 'SD'));
    const smpCards = shuffleArray(filtered.filter((card) => card.ageTier !== 'SD'));
    return [...sdCards, ...smpCards];
  }

  return shuffleArray(filtered);
}
