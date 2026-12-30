import type { BunglonGrid } from '../../types/game';

/**
 * Fase 3B: 8 complete Indonesian 4×4 Bunglon grids (128 unique words total).
 * 4 SD grids + 4 SMP grids, each structured as 4 implicit sub-clusters of 4.
 */
export const BUNGLON_GRIDS: BunglonGrid[] = [
  // 4 SD grids
  {
    id: 'bg-01',
    topic: 'Makanan Kaki Lima',
    ageTier: 'SD',
    words: [
      'Bakso', 'Soto', 'Mi Ayam', 'Rawon',
      'Sate', 'Nasi Goreng', 'Nasi Uduk', 'Bubur Ayam',
      'Siomay', 'Batagor', 'Pempek', 'Martabak',
      'Klepon', 'Onde-onde', 'Es Cendol', 'Pisang Goreng',
    ],
  },
  {
    id: 'bg-02',
    topic: 'Hewan Kebun Binatang',
    ageTier: 'SD',
    words: [
      'Gajah', 'Jerapah', 'Zebra', 'Kuda Nil',
      'Singa', 'Harimau', 'Beruang', 'Serigala',
      'Monyet', 'Orangutan', 'Panda', 'Kanguru',
      'Penguin', 'Merak', 'Flamingo', 'Buaya',
    ],
  },
  {
    id: 'bg-03',
    topic: 'Benda Rumah & Sekolah',
    ageTier: 'SD',
    words: [
      'Bantal', 'Selimut', 'Kasur', 'Lemari',
      'Sapu', 'Ember', 'Cermin', 'Payung',
      'Pensil', 'Penghapus', 'Penggaris', 'Tas Ransel',
      'Buku Tulis', 'Papan Tulis', 'Spidol', 'Rautan',
    ],
  },
  {
    id: 'bg-04',
    topic: 'Buah & Sayuran',
    ageTier: 'SD',
    words: [
      'Mangga', 'Pisang', 'Pepaya', 'Semangka',
      'Jeruk', 'Apel', 'Anggur', 'Stroberi',
      'Durian', 'Rambutan', 'Salak', 'Manggis',
      'Wortel', 'Bayam', 'Brokoli', 'Tomat',
    ],
  },
  // 4 SMP grids
  {
    id: 'bg-05',
    topic: 'Tempat Wisata Indonesia',
    ageTier: 'SMP',
    words: [
      'Borobudur', 'Prambanan', 'Monas', 'Kota Tua',
      'Pantai Kuta', 'Raja Ampat', 'Pulau Komodo', 'Danau Toba',
      'Gunung Bromo', 'Kawah Ijen', 'Lembah Baliem', 'Dieng',
      'Museum', 'Kebun Raya', 'Taman Mini', 'Alun-alun',
    ],
  },
  {
    id: 'bg-06',
    topic: 'Profesi & Pekerjaan',
    ageTier: 'SMP',
    words: [
      'Dokter', 'Perawat', 'Apoteker', 'Dokter Gigi',
      'Guru', 'Dosen', 'Pustakawan', 'Ilmuwan',
      'Pilot', 'Nakhoda', 'Masinis', 'Astronot',
      'Koki', 'Arsitek', 'Animator', 'Wartawan',
    ],
  },
  {
    id: 'bg-07',
    topic: 'Olahraga & Permainan',
    ageTier: 'SMP',
    words: [
      'Sepak Bola', 'Basket', 'Voli', 'Futsal',
      'Bulu Tangkis', 'Tenis Meja', 'Panahan', 'Berenang',
      'Congklak', 'Egrang', 'Layang-layang', 'Petak Umpet',
      'Catur', 'Ular Tangga', 'Lompat Tali', 'Kelereng',
    ],
  },
  {
    id: 'bg-08',
    topic: 'Sains & Alam Semesta',
    ageTier: 'SMP',
    words: [
      'Matahari', 'Bulan', 'Bintang', 'Komet',
      'Merkurius', 'Mars', 'Jupiter', 'Saturnus',
      'Gravitasi', 'Magnet', 'Listrik', 'Energi',
      'Gunung Berapi', 'Pelangi', 'Gerhana', 'Fosil',
    ],
  },
];
