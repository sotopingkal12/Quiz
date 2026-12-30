import type { PromptCard } from '../../types/game';

/** Fase 5C additive extension: 30 brand-new Sehari-hari items (15 SD, 15 SMP). Zero overlap with packSehariHari.ts. */
export const PACK_SEHARI_HARI_EXT: PromptCard[] = [
  // 15 SD
  { id: 'sh-31', word: 'TOPI', display: 'Topi', category: 'Sehari-hari', ageTier: 'SD', emoji: '🧢', hint: 'Dipakai di kepala supaya tidak silau terkena terik matahari.', choices: ['Topi', 'Payung', 'Kacamata', 'Helm'] },
  { id: 'sh-32', word: 'SEPATU', display: 'Sepatu', category: 'Sehari-hari', ageTier: 'SD', emoji: '👟', hint: 'Alas kaki bertali yang wajib dipakai saat berangkat sekolah.', choices: ['Sepatu', 'Sandal', 'Kaus Kaki', 'Sarung Tangan'] },
  { id: 'sh-33', word: 'PENGHAPUS', display: 'Penghapus', category: 'Sehari-hari', ageTier: 'SD', emoji: '🧼', hint: 'Karet kecil di kotak pensil untuk membersihkan coretan salah.', choices: ['Penghapus', 'Rautan', 'Penggaris', 'Spidol'] },
  { id: 'sh-34', word: 'RAUTAN', display: 'Rautan', category: 'Sehari-hari', ageTier: 'SD', emoji: '✏️', hint: 'Diputar agar ujung pensil kembali runcing dan enak dipakai.', choices: ['Rautan', 'Penghapus', 'Gunting', 'Klips'] },
  { id: 'sh-35', word: 'SELIMUT', display: 'Selimut', category: 'Sehari-hari', ageTier: 'SD', emoji: '🛌', hint: 'Kain hangat penutup tubuh saat tidur di malam hari.', choices: ['Selimut', 'Bantal', 'Handuk', 'Guling'] },
  { id: 'sh-36', word: 'HANDUK', display: 'Handuk', category: 'Sehari-hari', ageTier: 'SD', emoji: '🛁', hint: 'Kain lembut untuk mengeringkan badan setelah mandi.', choices: ['Handuk', 'Selimut', 'Lap Meja', 'Baju'] },
  { id: 'sh-37', word: 'EMBER', display: 'Ember', category: 'Sehari-hari', ageTier: 'SD', emoji: '🪣', hint: 'Wadah bulat bergagang untuk menampung air di kamar mandi.', choices: ['Ember', 'Gayung', 'Teko', 'Panci'] },
  { id: 'sh-38', word: 'KIPASANGIN', display: 'Kipas Angin', category: 'Sehari-hari', ageTier: 'SD', emoji: '🌀', hint: 'Baling-baling listrik yang membuat ruangan terasa sejuk.', choices: ['Kipas Angin', 'AC', 'Lampu', 'Setrika'] },
  { id: 'sh-39', word: 'SENDOK', display: 'Sendok', category: 'Sehari-hari', ageTier: 'SD', emoji: '🥄', hint: 'Alat makan cekung untuk menyuap nasi dan kuah sup.', choices: ['Sendok', 'Garpu', 'Sumpit', 'Pisau'] },
  { id: 'sh-40', word: 'GELAS', display: 'Gelas', category: 'Sehari-hari', ageTier: 'SD', emoji: '🥛', hint: 'Wadah di meja makan untuk menuang air putih atau susu.', choices: ['Gelas', 'Mangkuk', 'Piring', 'Botol'] },
  { id: 'sh-41', word: 'JENDELA', display: 'Jendela', category: 'Sehari-hari', ageTier: 'SD', emoji: '🪟', hint: 'Bukaan berkaca di dinding agar udara segar masuk ke kamar.', choices: ['Jendela', 'Pintu', 'Cermin', 'Atap'] },
  { id: 'sh-42', word: 'SABUN', display: 'Sabun', category: 'Sehari-hari', ageTier: 'SD', emoji: '🧼', hint: 'Berbusa wangi untuk mencuci tangan agar bebas kuman.', choices: ['Sabun', 'Sampo', 'Pasta Gigi', 'Bedak'] },
  { id: 'sh-43', word: 'SPIDOL', display: 'Spidol', category: 'Sehari-hari', ageTier: 'SD', emoji: '🖊️', hint: 'Alat tulis bertinta tebal untuk menulis di papan putih.', choices: ['Spidol', 'Pensil', 'Krayon', 'Kuas'] },
  { id: 'sh-44', word: 'MENYANYI', display: 'Menyanyi', category: 'Sehari-hari', ageTier: 'SD', emoji: '🎤', hint: 'Mengeluarkan suara merdu mengikuti irama lagu.', choices: ['Menyanyi', 'Menari', 'Membaca', 'Melukis'] },
  { id: 'sh-45', word: 'MENGGAMBAR', display: 'Menggambar', category: 'Sehari-hari', ageTier: 'SD', emoji: '🎨', hint: 'Membuat bentuk pemandangan atau karakter di atas kertas.', choices: ['Menggambar', 'Menulis', 'Menggunting', 'Menghitung'] },
  // 15 SMP
  { id: 'sh-46', word: 'MIKROSKOP', display: 'Mikroskop', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🔬', hint: 'Alat laboratorium untuk mengamati sel dan benda super kecil.', choices: ['Mikroskop', 'Teleskop', 'Lup', 'Kamera'] },
  { id: 'sh-47', word: 'TELESKOP', display: 'Teleskop', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🔭', hint: 'Alat optik panjang untuk melihat bulan dan bintang lebih dekat.', choices: ['Teleskop', 'Mikroskop', 'Teropong', 'Periskop'] },
  { id: 'sh-48', word: 'TERMOMETER', display: 'Termometer', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🌡️', hint: 'Alat pengukur suhu tubuh saat seseorang merasa demam.', choices: ['Termometer', 'Stopwatch', 'Stetoskop', 'Kompas'] },
  { id: 'sh-49', word: 'BUSURDERAJAT', display: 'Busur Derajat', category: 'Sehari-hari', ageTier: 'SMP', emoji: '📐', hint: 'Penggaris setengah lingkaran untuk mengukur besar sudut.', choices: ['Busur Derajat', 'Jangka', 'Penggaris', 'Siku-siku'] },
  { id: 'sh-50', word: 'JANGKA', display: 'Jangka', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🧭', hint: 'Alat matematika berkaki dua untuk membuat lingkaran sempurna.', choices: ['Jangka', 'Busur Derajat', 'Penggaris', 'Pinset'] },
  { id: 'sh-51', word: 'STAPLER', display: 'Stapler', category: 'Sehari-hari', ageTier: 'SMP', emoji: '📎', hint: 'Alat tekan berisikan kawat kecil untuk menyatukan lembaran kertas.', choices: ['Stapler', 'Pembolong', 'Gunting', 'Lakban'] },
  { id: 'sh-52', word: 'POWERBANK', display: 'Power Bank', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🔋', hint: 'Baterai cadangan portabel untuk mengisi daya HP saat bepergian.', choices: ['Power Bank', 'Charger', 'Headset', 'Flashdisk'] },
  { id: 'sh-53', word: 'HEADSET', display: 'Headset', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🎧', hint: 'Dipakai di telinga agar musik atau suara video terdengar fokus.', choices: ['Headset', 'Speaker', 'Mikrofon', 'Radio'] },
  { id: 'sh-54', word: 'RICECOOKER', display: 'Rice Cooker', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🍚', hint: 'Alat elektronik dapur serbaguna untuk menanak dan menghangatkan nasi.', choices: ['Rice Cooker', 'Blender', 'Microwave', 'Oven'] },
  { id: 'sh-55', word: 'GLOBE', display: 'Globe', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🌍', hint: 'Tiruan bola bumi yang berputar untuk belajar letak negara.', choices: ['Globe', 'Atlas', 'Kompas', 'Peta'] },
  { id: 'sh-56', word: 'ENSIKLOPEDIA', display: 'Ensiklopedia', category: 'Sehari-hari', ageTier: 'SMP', emoji: '📖', hint: 'Buku tebal berisi rangkuman pengetahuan dari berbagai bidang ilmu.', choices: ['Ensiklopedia', 'Kamus', 'Novel', 'Komik'] },
  { id: 'sh-57', word: 'PRAMUKA', display: 'Pramuka', category: 'Sehari-hari', ageTier: 'SMP', emoji: '⛺', hint: 'Kegiatan kepanduan berseragam cokelat yang melatih kemandirian.', choices: ['Pramuka', 'Upacara', 'Paskibra', 'PMR'] },
  { id: 'sh-58', word: 'DAURULANG', display: 'Daur Ulang', category: 'Sehari-hari', ageTier: 'SMP', emoji: '♻️', hint: 'Mengolah kembali sampah plastik atau kertas menjadi barang berguna.', choices: ['Daur Ulang', 'Kompos', 'Kerja Bakti', 'Hemat Air'] },
  { id: 'sh-59', word: 'PRESENTASI', display: 'Presentasi', category: 'Sehari-hari', ageTier: 'SMP', emoji: '📊', hint: 'Menjelaskan hasil tugas kelompok di depan kelas kepada teman.', choices: ['Presentasi', 'Diskusi', 'Ujian', 'Rapat'] },
  { id: 'sh-60', word: 'OLAHRAGA', display: 'Olahraga', category: 'Sehari-hari', ageTier: 'SMP', emoji: '🏃', hint: 'Aktivitas gerak rutin untuk menjaga kebugaran dan daya tahan tubuh.', choices: ['Olahraga', 'Piket', 'Istirahat', 'Belajar'] },
];
