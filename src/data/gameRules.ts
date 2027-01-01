import type { MiniGameId } from '../types/game';

export type RuleVisualType =
  | 'bunglon_roles'
  | 'bunglon_grid'
  | 'bunglon_clues'
  | 'bunglon_vote'
  | 'bunglon_score';

export interface GameRuleCard {
  id: string;
  emoji: string;
  headline: string;
  body: string;
  example?: string;
  badge?: string;
  accent: '#0072B2' | '#009E73' | '#E69F00' | '#D55E00';
  visual?: RuleVisualType;
}

export const RULES_SEEN_KEY_PREFIX = 'mainbertiga:rules_seen:v1:';

export const GAME_RULES: Record<MiniGameId, readonly GameRuleCard[]> = {
  bunglon: [
    {
      id: 'bunglon-1',
      emoji: '🦎',
      badge: 'MISI UTAMA',
      headline: '2 Warga vs 1 Bunglon',
      body: 'Setiap ronde, 2 pemain jadi Warga yang tahu kata rahasia, dan 1 pemain jadi Bunglon yang hanya melihat topik tanpa tahu katanya.',
      example:
        'Tugas Warga: temukan siapa Bunglonnya. Tugas Bunglon: pura-pura tahu agar tidak ketahuan!',
      accent: '#009E73',
      visual: 'bunglon_roles',
    },
    {
      id: 'bunglon-2',
      emoji: '🧩',
      headline: 'Kenali Papan 16 Kata (4×4)',
      body: 'Saat giliranmu membuka HP, Warga melihat 1 kotak hijau berisi kata rahasia. Bunglon hanya melihat tulisan "KAMU BUNGLON!" dan daftar kata polos.',
      example:
        'Topik "Makanan Kaki Lima": hanya 2 Warga yang melihat kotak "Bakso" menyala hijau.',
      accent: '#0072B2',
      visual: 'bunglon_grid',
    },
    {
      id: 'bunglon-3',
      emoji: '💬',
      badge: 'RAHASIA MENANG',
      headline: 'Beri 1 Kata Petunjuk',
      body: 'Urutan bicara diacak adil (pembicara ke-1 pun bisa jadi Bunglon!). Beri 1 kata yang cukup spesifik agar Warga percaya, tapi jangan sampai Bunglon langsung menebaknya.',
      example:
        'Kata rahasia "Bakso" → ✅ Aman: "Kaldu" / "Pentol" · ⚠️ Terlalu jelas: "Kuah-bulat" · ❌ Terlalu umum: "Enak" (kamu dikira Bunglon!).',
      accent: '#E69F00',
      visual: 'bunglon_clues',
    },
    {
      id: 'bunglon-4',
      emoji: '🗳️',
      headline: 'Diskusi & Voting Rahasia',
      body: 'Setelah semua bicara, oper HP untuk memilih 1 teman secara rahasia (tidak boleh memilih diri sendiri). Opsional: aktifkan "Tuduhan Yakin" jika kamu super yakin!',
      example:
        'Tuduhan Yakin: tepat & Warga menang → +3! Meleset → 0 poin (jika Bunglon lolos, Bunglon jadi +3!).',
      accent: '#0072B2',
      visual: 'bunglon_vote',
    },
    {
      id: 'bunglon-5',
      emoji: '⏱️',
      badge: 'ATURAN SERI',
      headline: 'Seri 1-1-1? Sudden-Death 15 dtk!',
      body: 'Kalau suara terbagi 1-1-1, semua pemain memberi 1 petunjuk tambahan dalam 15 detik lalu voting ulang. Jika seri 1-1-1 dua kali, Bunglon lolos tipis!',
      example:
        'Seri ke-1 → tambah petunjuk cepat 15 detik lalu voting ulang. Seri ke-2 → Bunglon +1 poin, Warga 0.',
      accent: '#D55E00',
    },
    {
      id: 'bunglon-6',
      emoji: '🎯',
      badge: 'HITUNG SKOR',
      headline: '2× Tebakan Terakhir & Skor',
      body: 'Bunglon yang tertangkap masih punya 2 kesempatan menebak kata rahasia di papan (khusus SD dengan Bantuan Usia, salah pertama otomatis mencoret 4 pengecoh!).',
      example:
        'Salah tuduh: Bunglon +2 (+3 jika ada Tuduhan Yakin meleset) · Seri 2×: Bunglon +1 · Ketahuan & nebak benar: Bunglon +2, Warga +1 · Ketahuan & gagal: Warga +2 (+3 jika Tuduhan Yakin tepat, 0 jika salah).',
      accent: '#009E73',
      visual: 'bunglon_score',
    },
  ],

  tebak_di_kepala: [
    {
      id: 'kepala-1',
      emoji: '📱',
      headline: 'Tempel HP di Dahi',
      body: 'Saat giliranmu, tempel HP menghadap teman-teman. Layar akan kalibrasi 1 detik lalu hitung mundur 3-2-1.',
      example:
        'Layar menampilkan "Kucing" 🐱 hanya untuk dilihat 2 temanmu yang memberi petunjuk lisan atau gaya.',
      accent: '#0072B2',
    },
    {
      id: 'kepala-2',
      emoji: '↕️',
      headline: 'Angguk Benar, Dongak Lewat',
      body: 'Miringkan HP ke bawah (angguk) saat tebakan benar (+1 poin), atau ke atas (dongak) untuk melewati kata.',
      example:
        'Tidak pakai sensor? Ketuk tombol besar LEWAT / BENAR di sisi layar (atau panah ← / → di keyboard).',
      accent: '#009E73',
    },
    {
      id: 'kepala-3',
      emoji: '⏱️',
      headline: 'Timer & Layar Penuh Lanskap',
      body: 'Pilih durasi 60, 90, 120 detik, atau Bebas per pemain. Tiap pemain mendapat 1 giliran penuh dengan kata yang tidak berulang.',
      example:
        'Tekan ikon layar penuh di kanan atas agar posisi HP mendatar dan kata terlihat paling besar di dahi.',
      accent: '#E69F00',
    },
    {
      id: 'kepala-4',
      emoji: '↩️',
      headline: 'Salah Terpicu? Urungkan!',
      body: 'Jika sensor tidak sengaja terpicu saat bergerak, ketuk tombol "Urungkan" untuk membatalkan kartu dan skor terakhir.',
      example:
        'Arah sensor bisa dibalik kapan saja lewat menu Pengaturan di pojok kanan atas.',
      accent: '#D55E00',
    },
  ],

  abc_lima_dasar: [
    {
      id: 'abc-1',
      emoji: '🎮',
      headline: 'Pilih 1 dari 3 Mode',
      body: 'Pilih ABC 5 Dasar (sebut kata sesuai huruf), Acak Huruf (susun ubin huruf), atau Kuis ABCD sebelum mulai.',
      example:
        'Mode ABC memainkan 3 huruf berbeda dengan kategori yang selalu berganti otomatis.',
      accent: '#E69F00',
    },
    {
      id: 'abc-2',
      emoji: '✅',
      headline: 'Aturan Kata Sah ABC',
      body: 'Wajib 1 kata asli Indonesia (minimal 3 huruf & punya vokal), sesuai huruf awal, sesuai kategori, dan belum pernah dipakai.',
      example:
        'Huruf B (Hewan): "Bebek" ✅ sah (+1) · "B" / "Bbb" ❌ ditolak · "Bebek" lagi ❌ duplikat.',
      accent: '#009E73',
    },
    {
      id: 'abc-3',
      emoji: '⏱️',
      headline: 'Timer Giliran Biar Seru',
      body: 'Setiap giliran ABC punya batas 12 detik (atau 18 detik untuk pemain SD dengan Bantuan Usia) agar permainan tetap cepat.',
      example:
        'Jika waktu habis, giliran otomatis berpindah ke pemain berikutnya tanpa pengurangan poin.',
      accent: '#D55E00',
    },
    {
      id: 'abc-4',
      emoji: '🔤',
      headline: 'Skor Acak Huruf & Kuis ABCD',
      body: 'Total 6 soal (2 per pemain). Jawaban benar langsung dapat +2 poin; memakai Petunjuk Huruf di Acak Huruf memberi +1 poin.',
      example:
        'Khusus pemain SD (Bantuan Usia aktif), 1 Petunjuk Huruf pertama gratis dan tetap mendapat +2 poin!',
      accent: '#0072B2',
    },
  ],

  sambung_kata: [
    {
      id: 'sambung-1',
      emoji: '🔗',
      headline: 'Rantai Kata Tanpa Eliminasi',
      body: 'Sambung kata bergiliran memakai Suku Kata Terakhir atau Huruf Terakhir. Pilih 3×, 5×, atau 7× giliran per pemain.',
      example:
        'Suku Kata: "ma-kan" → target "KAN" → "kandang". Huruf Terakhir: "bakso" → "orang".',
      accent: '#009E73',
    },
    {
      id: 'sambung-2',
      emoji: '⏱️',
      headline: 'Cepat Tapi Tetap Ramah',
      body: 'Dengan Bantuan Usia: 12 detik (SD) & 8 detik (SMP). Jika nonaktif: 10 detik semua. Waktu habis = 0 poin dan langsung lanjut.',
      example:
        'Tidak ada yang gugur! Semua pemain tetap bermain sampai seluruh giliran selesai.',
      accent: '#D55E00',
    },
    {
      id: 'sambung-3',
      emoji: '📝',
      headline: 'Wajib 1 Kata Asli',
      body: 'Kata minimal 3 huruf, harus memiliki huruf vokal, tidak boleh mengulang kata yang sama, dan jangan hanya menulis potongan target.',
      example:
        'Target "KAN": "kantor" ✅ (+1) · "kan" ❌ ditolak · "knk" ❌ tanpa vokal.',
      accent: '#0072B2',
    },
    {
      id: 'sambung-4',
      emoji: '⚖️',
      headline: 'Cek Host & Undo 1×',
      body: 'Jika awalan meleset dari potongan otomatis, Host bisa memutuskan Sah (+1) atau Tolak. Tersedia 1× Undo untuk kata terakhir.',
      example:
        'Kamu bisa mengetik langsung atau pakai tombol mikrofon (jika perangkat online).',
      accent: '#E69F00',
    },
  ],

  tebak_gaya: [
    {
      id: 'gaya-1',
      emoji: '🎭',
      headline: 'Peragakan Tanpa Suara',
      body: 'Total 6 adegan (2× jadi Aktor per pemain). 1 pemain memperagakan kata tanpa suara.',
      example:
        'Aksi "Makan Bakso Kepedasan" 🌶️ — pakai ekspresi wajah dan gerakan tangan saja!',
      accent: '#D55E00',
    },
    {
      id: 'gaya-2',
      emoji: '👀',
      headline: 'Intip Rahasia & Ganti Kartu SD',
      body: 'Saat akting kartu otomatis tertutup agar teman tidak mengintip. Lupa gerakannya? Tekan "Tahan untuk mengintip" sebentar.',
      example:
        'Khusus Aktor SD (Bantuan Usia aktif), tersedia 1× tombol "Ganti Kartu Gratis" sebelum mulai akting.',
      accent: '#0072B2',
    },
    {
      id: 'gaya-3',
      emoji: '🏆',
      headline: 'Lomba Menebak & Skor',
      body: 'Pilih timer 60, 90, 120 detik, atau Tanpa Timer. Ketuk nama teman yang paling cepat menebak benar untuk langsung mencatat poin.',
      example:
        'Skor: Penebak benar +2 poin, Aktor +1 poin. Lewat atau waktu habis = 0 poin.',
      accent: '#009E73',
    },
  ],

  wavelength_coop: [
    {
      id: 'wave-1',
      emoji: '🧭',
      badge: 'CO-OP',
      headline: 'Satu Tim, Satu Spektrum',
      body: 'Kalian 1 tim selama 6 ronde (skor maks 24)! 1 Pemberi Petunjuk melihat zona rahasia, 2 teman memutar jarum bersama.',
      example:
        'Spektrum "Dingin Banget" ←→ "Panas Banget". Target medali tim: Perak ≥ 60% · Emas ≥ 80%.',
      accent: '#0072B2',
    },
    {
      id: 'wave-2',
      emoji: '🚫',
      headline: 'Dilarang Angka & Arah Langsung',
      body: 'Beri 1 petunjuk kreatif sesuai posisi zona rahasia. Dilarang menulis angka, persen, derajat, atau kata arah seperti "mentok kanan".',
      example:
        '✅ "Teh Hangat" · ❌ "70 persen" atau "120 derajat" (otomatis ditolak sistem).',
      accent: '#D55E00',
    },
    {
      id: 'wave-3',
      emoji: '🎛️',
      headline: 'Oper HP & Putar Jarum Bersama',
      body: 'Setelah layar privasi dibuka penebak, seret jarum di busur atau pakai tombol ‹ / › hingga sepakat lalu tekan "Kunci Jawaban!".',
      example:
        'Diskusikan dulu berdua! Jarum mengunci di sudut pilihan kalian sebelum zona dibuka.',
      accent: '#E69F00',
    },
    {
      id: 'wave-4',
      emoji: '🎯',
      headline: 'Zona Nilai 4 · 3 · 2',
      body: 'Semakin dekat ke titik tengah, semakin besar skor tim! Garis batas selalu menguntungkan skor yang lebih tinggi.',
      example:
        'Zona biru tengah = +4 · hijau = +3 · kuning = +2 · di luar zona = 0 poin.',
      accent: '#009E73',
    },
  ],

  just_one_coop: [
    {
      id: 'justone-1',
      emoji: '✍️',
      badge: 'CO-OP',
      headline: 'Tulis 2 Petunjuk Berbeda',
      body: 'Main kompak 6 ronde (2× menebak per pemain). Masing-masing dari 2 pemberi petunjuk menulis 2 kata berbeda (total 4 petunjuk).',
      example:
        'Kata "Harimau": Pemberi 1 menulis "belang" & "buas". Kata ulang seperti "kupu-kupu" juga sah!',
      accent: '#E69F00',
    },
    {
      id: 'justone-2',
      emoji: '❌',
      headline: 'Awas Kembar & Bocor!',
      body: 'Di layar Cek Petunjuk, kata yang kembar/akar kata sama atau mirip kata rahasia otomatis dicoret sebelum dilihat Penebak.',
      example:
        'Sama-sama menulis "kucing" → keduanya dicoret! Kata yang membocorkan kata rahasia dikunci permanen.',
      accent: '#D55E00',
    },
    {
      id: 'justone-3',
      emoji: '🔄',
      headline: 'Semua Bentrok = Ganti Gratis',
      body: 'Jika keempat petunjuk tercoret semua, kalian dapat kata baru tanpa penalti! Batas maksimal 2× ganti beruntun.',
      example:
        'Jika bentrok ke-3 beruntun, ronde otomatis di-pass tanpa mengurangi skor tim.',
      accent: '#0072B2',
    },
    {
      id: 'justone-4',
      emoji: '🎉',
      headline: 'Menebak & Skor Tim',
      body: 'Penebak melihat petunjuk yang tersisa lalu menjawab lisan (dinilai Benar/Salah/Lewati) atau pakai "Tebak Ketik (Opsional)".',
      example:
        'Jawaban tepat memberi +1 poin tim (maksimal 6 poin di akhir permainan).',
      accent: '#009E73',
    },
  ],

  tawar_rahasia: [
    {
      id: 'tawar-1',
      emoji: '🃏',
      badge: '7 RONDE',
      headline: 'Modal Kartu Rahasia 1–7',
      body: 'Setiap pemain memegang kartu angka 1 sampai 7 yang sama. Setiap kartu hanya bisa dipakai SEKALI sepanjang 7 ronde—jadi atur strategimu!',
      example: 'Habiskan kartu besar (6–7) untuk hadiah besar, atau simpan buat menghindari kartu Zonk.',
      accent: '#0072B2',
    },
    {
      id: 'tawar-2',
      emoji: '🎁',
      badge: 'HADIAH & ZONK',
      headline: 'Rebut Hadiah, Hindari Zonk!',
      body: 'Di tiap ronde terbuka 1 kartu Hadiah (+1 sampai +4) atau Zonk (-1 / -2). Semua pemain memilih 1 kartu secara rahasia, lalu dibuka serentak.',
      example: 'Jika semua angka berbeda: angka TERTINGGI menang Hadiah, angka TERENDAH kena Zonk.',
      accent: '#009E73',
    },
    {
      id: 'tawar-3',
      emoji: '💥',
      badge: 'ATURAN EMAS',
      headline: 'Kembar 2 = Langsung Hangus!',
      body: 'Kalau 2 pemain mengeluarkan angka yang SAMA, keduanya otomatis HANGUS! Pemain ketiga yang sendirian langsung menang hadiah—meski cuma pakai kartu 1!',
      example: 'Budi & Ani sama-sama pasang 7, Cici pasang 1 → 7 hangus, Cici yang menang hadiah!',
      accent: '#D55E00',
    },
    {
      id: 'tawar-4',
      emoji: '⚠️',
      badge: 'ZONK KEMBAR',
      headline: 'Hati-Hati Kembar di Kartu Zonk',
      body: 'Saat kartu Zonk (-1 atau -2) keluar dan 2 pemain memilih angka yang sama, keduanya sama-sama kena penalti -1 sedangkan pemain ketiga aman! Skor tidak bisa turun di bawah 0.',
      example: 'Skor minimal selalu 0 agar permainan tetap seru sampai ronde ke-7.',
      accent: '#E69F00',
    },
    {
      id: 'tawar-5',
      emoji: '🔥',
      badge: 'JACKPOT',
      headline: 'Kembar Bertiga = Jackpot!',
      body: 'Jika ketiga pemain memasang angka yang sama persis, hadiah ronde itu tidak hilang—melainkan ditumpuk jadi JACKPOT untuk ronde Hadiah berikutnya!',
      example: 'Kalau skor akhir seri, pemenang ditentukan dari jumlah kartu Hadiah positif terbanyak.',
      accent: '#0072B2',
    },
  ],
  tebak_gambar_tipuan: [
    {
      id: 'gambar-1',
      emoji: '🎨',
      headline: 'Gambar Judul Konyol',
      body: 'Pilih 3 atau 6 ronde. Tiap ronde, 1 Penggambar menggambar judul unik dengan 5 warna, 2 ukuran kuas, undo, & hapus.',
      example:
        'Judul seperti "Kucing Naik Ojek" atau "Robot Makan Bakso" — gambar seru tanpa menulis huruf!',
      accent: '#0072B2',
    },
    {
      id: 'gambar-2',
      emoji: '🤥',
      headline: 'Buat Judul Tipuan',
      body: '2 pemain lain masing-masing menulis 1 judul tipuan (min. 3 huruf) dalam 30 detik (40 detik untuk SD dengan Bantuan Usia).',
      example:
        'Kalau tidak sengaja mengetik judul asli, sistem mengingatkan & memberi bonus +10 detik (1×).',
      accent: '#E69F00',
    },
    {
      id: 'gambar-3',
      emoji: '🔀',
      headline: '4 Pilihan & Tipuan Kembar',
      body: 'Semua judul diacak bersama pengecoh sistem. Jika 2 tipuan sama persis, keduanya digabung + ditambah pengecoh ekstra!',
      example:
        'Penggambar tidak ikut memilih, dan kamu tidak bisa memilih tipuan buatanmu sendiri.',
      accent: '#D55E00',
    },
    {
      id: 'gambar-4',
      emoji: '🏆',
      headline: 'Cara Hitung Skor',
      body: 'Menebak judul asli paling menguntungkan, tapi berhasil menipu teman juga menghasilkan poin!',
      example:
        'Tebak asli → Penebak +2 & Penggambar +1 · Teman tertipu tipuanmu → +1 · Pilih pengecoh sistem → 0.',
      accent: '#009E73',
    },
  ],
};
