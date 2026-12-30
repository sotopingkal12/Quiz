import type { PromptCard } from '../../types/game';

/** Fase 5C additive extension: 30 brand-new Makanan items (15 SD, 15 SMP). Zero overlap with packMakanan.ts. */
export const PACK_MAKANAN_EXT: PromptCard[] = [
  // 15 SD
  { id: 'mk-31', word: 'MIAYAM', display: 'Mi Ayam', category: 'Makanan', ageTier: 'SD', emoji: '🍜', hint: 'Mi kuning dengan potongan ayam kecap manis dan sawi hijau.', choices: ['Mi Ayam', 'Bakso', 'Soto', 'Kwetiau'] },
  { id: 'mk-32', word: 'TAHUGORENG', display: 'Tahu Goreng', category: 'Makanan', ageTier: 'SD', emoji: '🟨', hint: 'Kotak putih lembut dari kedelai yang digoreng keemasan.', choices: ['Tahu Goreng', 'Tempe', 'Perkedel', 'Mendoan'] },
  { id: 'mk-33', word: 'PERKEDEL', display: 'Perkedel', category: 'Makanan', ageTier: 'SD', emoji: '🥔', hint: 'Olahan kentang tumbuk bulat pipih teman makan soto.', choices: ['Perkedel', 'Kroket', 'Risoles', 'Bakwan'] },
  { id: 'mk-34', word: 'BAKWAN', display: 'Bakwan', category: 'Makanan', ageTier: 'SD', emoji: '🥟', hint: 'Gorengan sayur kol dan wortel yang renyah di pinggirnya.', choices: ['Bakwan', 'Tahu Isi', 'Lumpia', 'Combro'] },
  { id: 'mk-35', word: 'BATAGOR', display: 'Batagor', category: 'Makanan', ageTier: 'SD', emoji: '🥠', hint: 'Singkatan dari bakso tahu goreng bersiram saus kacang.', choices: ['Batagor', 'Siomay', 'Cimol', 'Cilok'] },
  { id: 'mk-36', word: 'CILOK', display: 'Cilok', category: 'Makanan', ageTier: 'SD', emoji: '🍡', hint: 'Bola aci kenyal ditusuk lidi dengan bumbu kacang atau kecap.', choices: ['Cilok', 'Cireng', 'Batagor', 'Sempol'] },
  { id: 'mk-37', word: 'NASIKUNING', display: 'Nasi Kuning', category: 'Makanan', ageTier: 'SD', emoji: '🍛', hint: 'Nasi harum kunyit dan santan yang sering hadir saat ulang tahun.', choices: ['Nasi Kuning', 'Nasi Uduk', 'Nasi Liwet', 'Tumpeng'] },
  { id: 'mk-38', word: 'ROTIBAKAR', display: 'Roti Bakar', category: 'Makanan', ageTier: 'SD', emoji: '🍞', hint: 'Roti tawar dipanggang dengan selai cokelat, keju, atau stroberi.', choices: ['Roti Bakar', 'Martabak', 'Donat', 'Pukis'] },
  { id: 'mk-39', word: 'PUDING', display: 'Puding', category: 'Makanan', ageTier: 'SD', emoji: '🍮', hint: 'Makanan penutup manis lembut yang bergoyang saat disentuh.', choices: ['Puding', 'Es Krim', 'Agar-agar', 'Bolu'] },
  { id: 'mk-40', word: 'BOLUKUKUS', display: 'Bolu Kukus', category: 'Makanan', ageTier: 'SD', emoji: '🧁', hint: 'Kue lembut mekar di dalam mangkuk kertas warna-warni.', choices: ['Bolu Kukus', 'Kue Cubit', 'Pukis', 'Bika Ambon'] },
  { id: 'mk-41', word: 'LEMPER', display: 'Lemper', category: 'Makanan', ageTier: 'SD', emoji: '🍙', hint: 'Ketan gurih berisi ayam suwir dibungkus rapi daun pisang.', choices: ['Lemper', 'Lontong', 'Arem-arem', 'Nagasari'] },
  { id: 'mk-42', word: 'RISOLES', display: 'Risoles', category: 'Makanan', ageTier: 'SD', emoji: '🌯', hint: 'Jajanan gulung berbalut tepung roti isi sayur dan ragout.', choices: ['Risoles', 'Lumpia', 'Pastel', 'Dadar Gulung'] },
  { id: 'mk-43', word: 'JUSMANGGA', display: 'Jus Mangga', category: 'Makanan', ageTier: 'SD', emoji: '🥭', hint: 'Minuman buah oranye kental yang segar diminum siang hari.', choices: ['Jus Mangga', 'Jus Jeruk', 'Es Teler', 'Smoothie'] },
  { id: 'mk-44', word: 'PUKIS', display: 'Pukis', category: 'Makanan', ageTier: 'SD', emoji: '🌙', hint: 'Kue manis setengah bulan beraroma vanila dengan taburan meses.', choices: ['Pukis', 'Martabak', 'Serabi', 'Kue Ape'] },
  { id: 'mk-45', word: 'ESTEHMANIS', display: 'Es Teh Manis', category: 'Makanan', ageTier: 'SD', emoji: '🧋', hint: 'Minuman dingin warna cokelat yang paling laris di warung makan.', choices: ['Es Teh Manis', 'Es Jeruk', 'Es Campur', 'Sirup'] },
  // 15 SMP
  { id: 'mk-46', word: 'LUMPIA', display: 'Lumpia', category: 'Makanan', ageTier: 'SMP', emoji: '🥢', hint: 'Gulungan renyah berisi rebung muda dan udang khas Semarang.', choices: ['Lumpia', 'Risoles', 'Martabak Telur', 'Pastel'] },
  { id: 'mk-47', word: 'SATEPADANG', display: 'Sate Padang', category: 'Makanan', ageTier: 'SMP', emoji: '🍢', hint: 'Sate daging dengan kuah kental kekuningan penuh rempah.', choices: ['Sate Padang', 'Sate Madura', 'Sate Taichan', 'Sate Lilit'] },
  { id: 'mk-48', word: 'SATELILIT', display: 'Sate Lilit', category: 'Makanan', ageTier: 'SMP', emoji: '🍢', hint: 'Daging cincang berbumbu yang dililitkan pada batang serai khas Bali.', choices: ['Sate Lilit', 'Sate Padang', 'Sate Maranggi', 'Otak-otak'] },
  { id: 'mk-49', word: 'KERAKTELOR', display: 'Kerak Telor', category: 'Makanan', ageTier: 'SMP', emoji: '🍳', hint: 'Olahan ketan, telur, dan serundeng yang dibalik di atas bara khas Betawi.', choices: ['Kerak Telor', 'Nasi Uduk', 'Martabak Telur', 'Kue Rangi'] },
  { id: 'mk-50', word: 'TEKWAN', display: 'Tekwan', category: 'Makanan', ageTier: 'SMP', emoji: '🍲', hint: 'Sup bola ikan khas Palembang lengkap dengan jamur kuping dan bengkuang.', choices: ['Tekwan', 'Pempek', 'Bakso Ikan', 'Model'] },
  { id: 'mk-51', word: 'TINUTUAN', display: 'Tinutuan', category: 'Makanan', ageTier: 'SMP', emoji: '🥣', hint: 'Bubur sehat labu kuning dan aneka sayuran khas Manado.', choices: ['Tinutuan', 'Papeda', 'Bubur Sumsum', 'Bubur Ayam'] },
  { id: 'mk-52', word: 'PECEL', display: 'Pecel', category: 'Makanan', ageTier: 'SMP', emoji: '🥗', hint: 'Sayuran rebus disiram sambal kacang harum daun jeruk dengan peyek.', choices: ['Pecel', 'Gado-gado', 'Karedok', 'Ketoprak'] },
  { id: 'mk-53', word: 'KAREDOK', display: 'Karedok', category: 'Makanan', ageTier: 'SMP', emoji: '🥒', hint: 'Salad sayuran mentah segar berbumbu kacang kencur khas Sunda.', choices: ['Karedok', 'Gado-gado', 'Pecel', 'Rujak'] },
  { id: 'mk-54', word: 'SOTOLAMONGAN', display: 'Soto Lamongan', category: 'Makanan', ageTier: 'SMP', emoji: '🍲', hint: 'Soto ayam berkuah kuning gurih bertabur bubuk koya udang.', choices: ['Soto Lamongan', 'Soto Betawi', 'Soto Banjar', 'Coto Makassar'] },
  { id: 'mk-55', word: 'OPORAYAM', display: 'Opor Ayam', category: 'Makanan', ageTier: 'SMP', emoji: '🍛', hint: 'Ayam kuah santan rempah yang wajib hadir bersama ketupat Lebaran.', choices: ['Opor Ayam', 'Gulai Ayam', 'Kari Ayam', 'Rendang'] },
  { id: 'mk-56', word: 'LAPISLEGIT', display: 'Lapis Legit', category: 'Makanan', ageTier: 'SMP', emoji: '🍰', hint: 'Kue panggang banyak lapisan tipis dengan aroma kayu manis dan mentega.', choices: ['Lapis Legit', 'Bika Ambon', 'Kue Lapis', 'Bolu Gulung'] },
  { id: 'mk-57', word: 'ESPISANGIJO', display: 'Es Pisang Ijo', category: 'Makanan', ageTier: 'SMP', emoji: '🍨', hint: 'Pisang berbalut adonan hijau dengan bubur sumsum dan sirup merah.', choices: ['Es Pisang Ijo', 'Es Cendol', 'Es Teler', 'Kolak'] },
  { id: 'mk-58', word: 'KOLAKPISANG', display: 'Kolak Pisang', category: 'Makanan', ageTier: 'SMP', emoji: '🥣', hint: 'Takjil manis santan gula merah berisi pisang dan ubi.', choices: ['Kolak Pisang', 'Bubur Kacang', 'Wedang Ronde', 'Es Campur'] },
  { id: 'mk-59', word: 'NAGASARI', display: 'Nagasari', category: 'Makanan', ageTier: 'SMP', emoji: '🍃', hint: 'Kue kukus tepung beras lembut berisi irisan pisang dalam daun.', choices: ['Nagasari', 'Lemper', 'Klepon', 'Getuk'] },
  { id: 'mk-60', word: 'WEDANGJAHE', display: 'Wedang Jahe', category: 'Makanan', ageTier: 'SMP', emoji: '🍵', hint: 'Minuman tradisional hangat pedas manis untuk malam yang dingin.', choices: ['Wedang Jahe', 'Bajigur', 'Bandrek', 'Teh Tarik'] },
];
