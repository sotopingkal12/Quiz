import type { MiniGameId, MiniGameMeta } from '../types/game';
import { TebakDiKepala } from './TebakDiKepala';
import { AbcLimaDasar } from './AbcLimaDasar';
import { SambungKata } from './SambungKata';
import { TebakGaya } from './TebakGaya';
import { Bunglon } from './Bunglon';
import { WavelengthCoop } from './WavelengthCoop';
import { JustOneCoop } from './JustOneCoop';
import { TebakGambarTipuan } from './TebakGambarTipuan';
import { TawarRahasia } from './TawarRahasia';

/** Central mini-game registry — append-only per phase (Fase 4: 8 games). */
export const GAME_REGISTRY: MiniGameMeta[] = [
  {
    id: 'tebak_di_kepala',
    title: 'Tebak di Kepala',
    subtitle: 'Tempel HP di dahi, angguk untuk benar, dongak untuk lewat.',
    mode: 'COMPETITIVE',
    tags: ['Sensor', 'Cepat', 'Dahi'],
    iconName: 'smartphone',
    component: TebakDiKepala,
  },
  {
    id: 'abc_lima_dasar',
    title: 'ABC 5 Dasar & Acak Huruf',
    subtitle: 'Sebut kata sesuai huruf atau susun ubin & kuis A/B/C/D.',
    mode: 'COMPETITIVE',
    tags: ['Kata', 'Suara', 'Kuis'],
    iconName: 'sparkles',
    component: AbcLimaDasar,
  },
  {
    id: 'sambung_kata',
    title: 'Sambung Kata',
    subtitle: 'Sambung suku kata atau huruf terakhir tanpa eliminasi.',
    mode: 'COMPETITIVE',
    tags: ['Kata', 'Suara', 'Santai'],
    iconName: 'link',
    component: SambungKata,
  },
  {
    id: 'tebak_gaya',
    title: 'Tebak Gaya',
    subtitle: 'Peragakan kata rahasia tanpa suara, 2 teman menebak.',
    mode: 'COMPETITIVE',
    tags: ['Akting', 'Ekspresi', 'Seru'],
    iconName: 'users',
    component: TebakGaya,
  },
  {
    id: 'bunglon',
    title: 'Bunglon',
    subtitle: 'Temukan 1 penyamar di papan 4×4 sebelum ia lolos.',
    mode: 'COMPETITIVE',
    tags: ['Deduksi', 'Rahasia', '4×4'],
    iconName: 'eye',
    component: Bunglon,
  },
  {
    id: 'wavelength_coop',
    title: 'Wavelength Co-op',
    subtitle: 'Putar jarum spektrum bersama agar tepat di zona target.',
    mode: 'COOP',
    tags: ['Kompak', 'Spektrum', 'Dial'],
    iconName: 'compass',
    component: WavelengthCoop,
  },
  {
    id: 'just_one_coop',
    title: 'Just One Co-op',
    subtitle: 'Petunjuk unik, kembar dicoret.',
    mode: 'COOP',
    tags: ['Kompak', 'Petunjuk', 'Suara'],
    iconName: 'message-square',
    component: JustOneCoop,
  },
  {
    id: 'tebak_gambar_tipuan',
    title: 'Tebak Gambar Tipuan',
    subtitle: 'Gambar & tebak judul asli.',
    mode: 'COMPETITIVE',
    tags: ['Gambar', 'Tipuan', 'Kocak'],
    iconName: 'palette',
    component: TebakGambarTipuan,
  },
  {
    id: 'tawar_rahasia',
    title: 'Tawar Rahasia!',
    subtitle: 'Tawar 1–7, kembar hangus.',
    mode: 'COMPETITIVE',
    tags: ['Strategi', 'Gertak', 'Angka 1–7'],
    iconName: 'gavel',
    component: TawarRahasia,
  },
];

export function getGameMeta(id: MiniGameId | null): MiniGameMeta | undefined {
  if (!id) return undefined;
  return GAME_REGISTRY.find((game) => game.id === id);
}
