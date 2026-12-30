import type { PromptCard } from '../../types/game';

/** Fase 5C additive extension: 30 brand-new Hewan items (15 SD, 15 SMP). Zero overlap with packHewan.ts. */
export const PACK_HEWAN_EXT: PromptCard[] = [
  // 15 SD
  { id: 'hw-31', word: 'HARIMAU', display: 'Harimau', category: 'Hewan', ageTier: 'SD', emoji: '🐯', hint: 'Kucing besar berbulu belang oranye dan hitam.', choices: ['Harimau', 'Singa', 'Macan Tutul', 'Citah'] },
  { id: 'hw-32', word: 'KUDA', display: 'Kuda', category: 'Hewan', ageTier: 'SD', emoji: '🐴', hint: 'Berlari cepat dan sering menarik delman.', choices: ['Kuda', 'Keledai', 'Zebra', 'Rusa'] },
  { id: 'hw-33', word: 'ZEBRA', display: 'Zebra', category: 'Hewan', ageTier: 'SD', emoji: '🦓', hint: 'Mirip kuda tetapi tubuhnya bergaris hitam putih.', choices: ['Zebra', 'Kuda', 'Jerapah', 'Tapir'] },
  { id: 'hw-34', word: 'PANDA', display: 'Panda', category: 'Hewan', ageTier: 'SD', emoji: '🐼', hint: 'Beruang lucu hitam putih yang suka makan bambu.', choices: ['Panda', 'Beruang Madu', 'Koala', 'Rakun'] },
  { id: 'hw-35', word: 'KANGURU', display: 'Kanguru', category: 'Hewan', ageTier: 'SD', emoji: '🦘', hint: 'Melompat dengan kaki belakang kuat dan punya kantong di perut.', choices: ['Kanguru', 'Kelinci', 'Walabi', 'Rusa'] },
  { id: 'hw-36', word: 'PENGUIN', display: 'Penguin', category: 'Hewan', ageTier: 'SD', emoji: '🐧', hint: 'Burung di daerah salju yang jago berenang tapi tak bisa terbang.', choices: ['Penguin', 'Bebek', 'Pelikan', 'Burung Hantu'] },
  { id: 'hw-37', word: 'BURUNGHANTU', display: 'Burung Hantu', category: 'Hewan', ageTier: 'SD', emoji: '🦉', hint: 'Bermata bulat besar, aktif malam hari, dan kepalanya bisa menoleh jauh.', choices: ['Burung Hantu', 'Elang', 'Gagak', 'Merpati'] },
  { id: 'hw-38', word: 'KUPUKUPU', display: 'Kupu-kupu', category: 'Hewan', ageTier: 'SD', emoji: '🦋', hint: 'Bermula dari ulat lalu berubah bersayap warna-warni.', choices: ['Kupu-kupu', 'Capung', 'Lebah', 'Ngengat'] },
  { id: 'hw-39', word: 'CAPUNG', display: 'Capung', category: 'Hewan', ageTier: 'SD', emoji: '🪰', hint: 'Serangga ramping bersayap bening yang suka terbang di dekat air.', choices: ['Capung', 'Kupu-kupu', 'Belalang', 'Nyamuk'] },
  { id: 'hw-40', word: 'SIPUT', display: 'Siput', category: 'Hewan', ageTier: 'SD', emoji: '🐌', hint: 'Bergerak sangat pelan sambil membawa rumah cangkang di punggung.', choices: ['Siput', 'Kura-kura', 'Cacing', 'Kerang'] },
  { id: 'hw-41', word: 'KEPITING', display: 'Kepiting', category: 'Hewan', ageTier: 'SD', emoji: '🦀', hint: 'Berjalan menyamping di pasir pantai dengan dua capit besar.', choices: ['Kepiting', 'Lobster', 'Udang', 'Kerang'] },
  { id: 'hw-42', word: 'UDANG', display: 'Udang', category: 'Hewan', ageTier: 'SD', emoji: '🦐', hint: 'Hewan air bertubuh melengkung yang berubah merah saat dimasak.', choices: ['Udang', 'Kepiting', 'Cumi-cumi', 'Teri'] },
  { id: 'hw-43', word: 'BUAYA', display: 'Buaya', category: 'Hewan', ageTier: 'SD', emoji: '🐊', hint: 'Reptil sungai bermoncong panjang dan gigi tajam.', choices: ['Buaya', 'Biawak', 'Komodo', 'Kadal'] },
  { id: 'hw-44', word: 'TUPAI', display: 'Tupai', category: 'Hewan', ageTier: 'SD', emoji: '🐿️', hint: 'Berekor lebat dan lincah melompat di dahan mencari kacang.', choices: ['Tupai', 'Musang', 'Hamster', 'Monyet'] },
  { id: 'hw-45', word: 'MERAK', display: 'Merak', category: 'Hewan', ageTier: 'SD', emoji: '🦚', hint: 'Burung berbulu ekor biru hijau yang bisa mengembang seperti kipas.', choices: ['Merak', 'Cendrawasih', 'Ayam Hutan', 'Bangau'] },
  // 15 SMP
  { id: 'hw-46', word: 'BADAKJAWA', display: 'Badak Jawa', category: 'Hewan', ageTier: 'SMP', emoji: '🦏', hint: 'Mamalia langka bercula satu yang dilindungi di Ujung Kulon.', choices: ['Badak Jawa', 'Gajah Sumatra', 'Tapir', 'Banteng'] },
  { id: 'hw-47', word: 'ELANGJAWA', display: 'Elang Jawa', category: 'Hewan', ageTier: 'SMP', emoji: '🦅', hint: 'Burung pemangsa berjambul yang sering dikaitkan dengan Garuda.', choices: ['Elang Jawa', 'Rajawali', 'Burung Hantu', 'Alap-alap'] },
  { id: 'hw-48', word: 'KAKATUARAJA', display: 'Kakatua Raja', category: 'Hewan', ageTier: 'SMP', emoji: '🦜', hint: 'Burung berbulu hitam dengan pipi merah dan paruh kuat di Papua.', choices: ['Kakatua Raja', 'Nuri', 'Cendrawasih', 'Beo'] },
  { id: 'hw-49', word: 'PARIMANTA', display: 'Pari Manta', category: 'Hewan', ageTier: 'SMP', emoji: '🐟', hint: 'Ikan laut pipih raksasa bersayap lebar yang berenang anggun.', choices: ['Pari Manta', 'Hiu Paus', 'Lumba-lumba', 'Ubur-ubur'] },
  { id: 'hw-50', word: 'HIUPAUS', display: 'Hiu Paus', category: 'Hewan', ageTier: 'SMP', emoji: '🦈', hint: 'Ikan terbesar di dunia bertotol putih tapi hanya memakan plankton.', choices: ['Hiu Paus', 'Paus Biru', 'Pari Manta', 'Hiu Martil'] },
  { id: 'hw-51', word: 'KUSKUS', display: 'Kuskus', category: 'Hewan', ageTier: 'SMP', emoji: '🐾', hint: 'Hewan berkantung kecil pemanjat pohon asal Indonesia timur.', choices: ['Kuskus', 'Kukang', 'Tarsius', 'Koala'] },
  { id: 'hw-52', word: 'LANDAKJAWA', display: 'Landak Jawa', category: 'Hewan', ageTier: 'SMP', emoji: '🦔', hint: 'Punggungnya dipenuhi duri tajam sebagai perlindungan dari pemangsa.', choices: ['Landak Jawa', 'Trenggiling', 'Musang', 'Luak'] },
  { id: 'hw-53', word: 'LUWAK', display: 'Luwak', category: 'Hewan', ageTier: 'SMP', emoji: '🐈', hint: 'Musang malam hari yang terkenal karena kopi khas Indonesia.', choices: ['Luwak', 'Kucing Hutan', 'Rakun', 'Tupai'] },
  { id: 'hw-54', word: 'RANGKONG', display: 'Rangkong', category: 'Hewan', ageTier: 'SMP', emoji: '🐦', hint: 'Burung hutan berparuh besar melengkung bertanduk di atasnya.', choices: ['Rangkong', 'Tukan', 'Pelikan', 'Bangau'] },
  { id: 'hw-55', word: 'BANTENG', display: 'Banteng', category: 'Hewan', ageTier: 'SMP', emoji: '🐂', hint: 'Sapi liar asli Asia Tenggara berkaki putih seperti memakai kaus kaki.', choices: ['Banteng', 'Anoa', 'Kerbau', 'Rusa Timor'] },
  { id: 'hw-56', word: 'PESUTMAHAKAM', display: 'Pesut Mahakam', category: 'Hewan', ageTier: 'SMP', emoji: '🐬', hint: 'Lumba-lumba air tawar langka di sungai Kalimantan Timur.', choices: ['Pesut Mahakam', 'Dugong', 'Paus Beluga', 'Berang-berang'] },
  { id: 'hw-57', word: 'RUSABAWEAN', display: 'Rusa Bawean', category: 'Hewan', ageTier: 'SMP', emoji: '🦌', hint: 'Rusa bertanduk tiga cabang yang hanya hidup di satu pulau kecil.', choices: ['Rusa Bawean', 'Kancil', 'Kijang', 'Anoa'] },
  { id: 'hw-58', word: 'KANCIL', display: 'Kancil', category: 'Hewan', ageTier: 'SMP', emoji: '🦌', hint: 'Mamalia kecil pemalu yang sering jadi tokoh cerdik dalam dongeng.', choices: ['Kancil', 'Rusa', 'Kelinci', 'Marmut'] },
  { id: 'hw-59', word: 'BELUTLISTRIK', display: 'Belut Listrik', category: 'Hewan', ageTier: 'SMP', emoji: '⚡', hint: 'Ikan mirip ular yang dapat menghasilkan kejutan listrik.', choices: ['Belut Listrik', 'Lele', 'Ikan Pari', 'Sidat'] },
  { id: 'hw-60', word: 'GURITA', display: 'Gurita', category: 'Hewan', ageTier: 'SMP', emoji: '🐙', hint: 'Hewan laut bertentakel delapan yang bisa menyemprotkan tinta hitam.', choices: ['Gurita', 'Cumi-cumi', 'Ubur-ubur', 'Bintang Laut'] },
];
