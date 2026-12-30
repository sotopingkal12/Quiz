# MAINBERTIGA_PHASED_PROMPTS.md

> Panduan dan paket prompt bertahap (*copy-paste ready*, sudah diaudit anti-truncation) untuk membangun aplikasi **MainBertiga** (game pesta keluarga Indonesia 3 pemain, SD–SMP) di **Google AI Studio (Build Mode — Web App)** tanpa perlu mengerti pemrograman.

## Aturan Main Sebelum Mulai (Baca 1 Menit)

1. **Maksimal 5–8 File per Prompt (Anti-Truncation):** AI Studio Build Mode berisiko diam-diam memotong kode (*silent omission*) jika diberi 20+ file sekaligus. Karena itu, proses pembangunan dipecah rapi menjadi **9 langkah ringan** (Fase 1A–1C, Fase 2, Fase 3A–3B, Fase 4, Fase 5A–5C).
2. **Pasangan File:** Dokumen ini bekerja berpasangan dengan **`MAINBERTIGA_CONTEXT_BLUEPRINT.md`** (pastikan selalu memakai versi terbaru yang sudah diaudit).
3. **Kenapa Prompt Berbahasa Inggris?** Prompt di dalam kotak kode ditulis dalam bahasa Inggris teknis agar akurasi TypeScript, fisika sensor Android/iOS, dan *Service Worker* Vite maksimal, sementara seluruh tampilan & konten aplikasi tetap **100% Bahasa Indonesia**.
4. **Wajib Tes & Backup Ganda:** Setiap selesai 1 langkah, jalankan **Checklist Tes Mandiri**, lalu klik **Save Checkpoint** DAN **Download ZIP Backup** (`mainbertiga-fase1a-ok.zip`, dst.) karena proyek yang terhapus di AI Studio tidak memiliki tempat sampah.

## Fase 0 — Cara Mulai di Google AI Studio (Langkah Non-Teknis)

1. **Buka Google AI Studio di laptop/PC (Chrome):** Kunjungi `https://aistudio.google.com` lalu masuk dengan akun Google Anda.
2. **Masuk ke Mode Build (Web App):** Klik tab **Build** di panel kiri, pastikan targetnya **Web app** (bukan Android).
3. **Unggah File Konteks Awal:** Klik ikon **`+`** (Add files) di kotak chat Build Mode lalu unggah **`MAINBERTIGA_CONTEXT_BLUEPRINT.md`** *(atau salin seluruh isinya tepat di atas Prompt Fase 1A)*.
4. **Kirim Prompt Fase 1A:** Tempel Prompt Fase 1A di bawah file tersebut, lalu tekan **Run / Send**.
5. **Aktifkan GitHub Sync (Opsional tapi Disarankan):** Setelah Fase 1A sukses, buka **Settings → GitHub** untuk sinkronisasi otomatis ke repositori GitHub.

## Fase 1A — Fondasi TypeScript, State & 5 Mesin Inti (Tanpa Game Dulu)

**Target Fase 1A:** Konfigurasi `vite.config.ts` (`base: './'`), `metadata.json`, `index.css`, kontrak TypeScript, `sessionStore.ts` (bebas bug `Set` serialization), serta 5 mesin inti yang sudah diaudit (`soundEngine`, `sensors`, `speechEngine`, `textNorm` dengan PUEBI `getLastSyllable`, dan `medleyScoring`).

### Copy-Paste Prompt (Fase 1A)

```text
Follow the attached MAINBERTIGA_CONTEXT_BLUEPRINT.md verbatim as the single source of truth.
This is PHASE 1A (Foundation & Core Engines ONLY — do NOT build mini-games yet so zero code is truncated).

STRICT RULES:
- Implement ALL files completely with ZERO `// TODO`, stubs, or `const enum`.
- NO `window.alert/confirm/open`, NO CDN importmap scripts, NO `Set`/`Map`/`Date` inside persisted `SessionState`.
- Follow all React 18 StrictMode cleanup invariants in Section 2 of the Blueprint.

BUILD EXACTLY THESE FILES FOR PHASE 1A:
1. `metadata.json` (with `"requestFramePermissions": ["microphone"]`), `vite.config.ts` (with `base: './'`), and `src/index.css` (`#FFFBF2` canvas, `#1A2238` ink, Okabe-Ito tokens, `clamp()` scale, `overscroll-behavior-x: none`, `.privacy-handoff-hold` iOS callout block).
2. `src/types/game.ts`: All exact interfaces from Blueprint Section 4.
3. `src/state/sessionStore.ts`: Context + `useReducer` with 3 players, `turnOffset`, `settings` (single source of truth), `customPacks` CRUD (`addCustomPack`, `updateCustomPack`, `deleteCustomPack` with `isBuiltIn` protection and `QuotaExceededError` handling), `medley` state, `localStorage` snapshot (`mainbertiga_session_v1`, `schemaVersion: 1`, arrays only — NO `Set`), `visibilitychange` auto-pause, and idempotent `popstate` guard (`if (!history.state?.mbGuard)`, never call `history.back()` on unmount).
4. `src/audio/soundEngine.ts`: Singleton Web Audio API synth (6 exact SFX recipes from Section 6.1, gesture unlock, NEVER `ctx.close()` on unmount, safe `navigator.vibrate?.()`).
5. `src/utils/sensors.ts`: Cross-platform iOS/Android `accelerationIncludingGravity.z` with 1s `baselineZ` capture, default polarity (`-1` iOS / `+1` Android) × `invertTilt`, low-pass filter (`0.25*raw + 0.75*prev`), `±4.2` trigger, `±1.8` hysteresis, `700ms` cooldown, iOS `requestPermission()` inside Start click, idempotent `unsubscribe()`, and StrictMode-safe `navigator.wakeLock` (`cancelled` flag + `visibilitychange` re-acquire).
6. `src/utils/speechEngine.ts`: Web Speech API (`id-ID`, `continuous = false`, `interimResults = false` to avoid Android Chrome crbug #40272768), `navigator.onLine` + support check, clean `'no-speech'` handling, and `abortCleanly()` (`recognition.abort()` + null handlers).
7. `src/utils/textNorm.ts`: Unbiased Fisher-Yates derangement `scrambleWord`, Smart Hint (index 0 first, max half length), SD (20-letter) & SMP (22-letter) pools, `normalizeIdAffix`, and PUEBI `getLastSyllable` (atomic digraphs `ng,ny,sy,kh`, word-final diphthongs `ai,au,ei,oi`, VCV/VCCV/VCCC+V rules).
8. `src/utils/medleyScoring.ts`: Standard Competition Rank Points (`3/2/1`, anti-AFK `0` floor), Co-op Silver/Gold `teamBonus`, and scale-invariant `NormRatio` tiebreaker.
9. Minimal placeholder `src/App.tsx` rendering a `"MainBertiga Core Ready"` diagnostic screen with a button to test `soundEngine.play('correct')`.

Compile and verify zero TypeScript/Vite errors.
```

### Checklist Tes Mandiri (Fase 1A)
- [ ] Aplikasi berhasil *compile* tanpa pesan error merah.
- [ ] Klik tombol tes suara di layar diagnostik—bunyi *ding* keluar lembut (tidak bisu).

## Fase 1B — UI Shell, Komponen Bersama & Lobi 3 Pemain

**Target Fase 1B:** Membangun seluruh komponen UI taktil bergaya Duolingo (`TactileButton`, `PrivacyHandoff` tahan-0,6s, `ClueMicBar`, `PlayerSetupModal`, `PodiumScreen`, `HomeLobby`, dll.) dan menyambungkannya ke `App.tsx`.

### Copy-Paste Prompt (Fase 1B)

```text
This is PHASE 1B of MainBertiga. Phase 1A is complete and verified. Follow MAINBERTIGA_CONTEXT_BLUEPRINT.md.

STRICT PROTECTION GUARDRAIL:
- Do NOT rewrite or break `src/audio/soundEngine.ts`, `src/utils/*`, `src/types/game.ts`, or `src/state/sessionStore.ts`.

BUILD EXACTLY THESE SHARED UI FILES:
1. `src/components/TactileButton.tsx`: 56px min-height 3D lip button (`shadow-[0_4px_0_var(--lip)] active:translate-y-1 active:shadow-none`, `touch-manipulation`).
2. `src/components/PlayerBadge.tsx`: Okabe-Ito color + redundant shape (`●` / `▲` / `◆`) + name + SD/SMP badge + score pill.
3. `src/components/PlayerSetupModal.tsx`: Edit 3 player names + individual `SD`/`SMP` tier toggles.
4. `src/components/PrivacyHandoff.tsx`: Full-screen curtain with next player's color + symbol, `.privacy-handoff-hold` CSS (`-webkit-touch-callout: none`, `user-select: none`, `onContextMenu` preventDefault), unlock ONLY via 0.6s press-and-hold (SVG progress ring) OR double-tap (`<= 350ms`), protected by `confirmLockRef` against double-firing.
5. `src/components/PauseOverlay.tsx` & `src/components/ConfirmModal.tsx`: 2-step exit confirmation (primary `"Lanjut Main"` vs muted `"Keluar"`).
6. `src/components/ClueMicBar.tsx`: Push-to-Talk mic button using `speechEngine.ts` (gracefully switches to manual text/tap when offline/unsupported), visible `lockedWords` chips with 1-tap `✕` Undo on the last chip, and `"Sudah disebut!"` toast.
7. `src/components/RoundSummary.tsx` & `src/components/PodiumScreen.tsx`: Celebrates all 3 players without harsh "KALAH" labels, awards wholesome non-score titles, supports `"Juara Bersama"` co-winners, and 1-tap `"Main Lagi"`.
8. `src/components/Layout.tsx` & `src/components/HomeLobby.tsx`: Top bar (Home, Sound toggle, Settings drawer with `invertTilt` & `ageAssistEnabled` toggles), 3-player strip, pack selector chips, SD/SMP/ALL filter, and game grid reading `src/games/registry.ts`.
9. Create empty `src/games/registry.ts` (`export const GAME_REGISTRY: MiniGameMeta[] = []`) and wire full navigation in `src/App.tsx`.

Compile and verify zero TypeScript/build errors.
```

### Checklist Tes Mandiri (Fase 1B)
- [ ] Ganti nama 3 pemain & tag SD/SMP di Lobi, muat ulang halaman—nama, warna, dan simbol (`● ▲ ◆`) tetap tersimpan.
- [ ] Buka pengaturan (Settings)—saklar Suara, Balik Arah Sensor, dan Bantuan Usia berfungsi tanpa error.
- [ ] Semua tombol terasa empuk (3D *press*) dan nyaman disentuh di tampilan HP.

## Fase 1C — 3 Paket Kata Pemula (90 Kata) & 2 Game Inti

**Target Fase 1C:** Membuat 3 paket kata Indonesia ramah anak (masing-masing 30 kata: 15 SD / 15 SMP) dan 2 game inti: **`TebakDiKepala`** dan **`AbcLimaDasar`**.

### Copy-Paste Prompt (Fase 1C)

```text
This is PHASE 1C of MainBertiga. Phases 1A and 1B are complete and verified. Follow MAINBERTIGA_CONTEXT_BLUEPRINT.md.

STRICT PROTECTION GUARDRAIL:
- Do NOT edit `src/audio/*`, `src/utils/*`, `src/state/*`, `src/components/*`, or `src/types/game.ts`.
- Only add the new data/game files below and register the 2 games in `src/games/registry.ts`.

BUILD EXACTLY THESE 6 COMPLETE FILES:
1. `src/data/packs/packHewan.ts`: 30 unique family-friendly Indonesian `PromptCard` items (15 `SD`, 15 `SMP`) about Hewan & Satwa Nusantara, each with `emoji`, `hint`, and 4 plausible `choices`.
2. `src/data/packs/packMakanan.ts`: 30 unique items (15 `SD`, 15 `SMP`) about Makanan & Jajanan Indonesia.
3. `src/data/packs/packSehariHari.ts`: 30 unique items (15 `SD`, 15 `SMP`) about Benda & Aktivitas Sehari-hari.
4. `src/data/packs/index.ts`: Exports `STARTER_PACKS` and `getFilteredWords(packIds, difficultyFilter, customPacks)`.
5. `src/games/TebakDiKepala.tsx` (**Tebak di Kepala / Heads Up!**):
   - 1s `"Siap di Dahi"` baseline calibration + 3-2-1 countdown + `sensors.ts` tilt (`BENAR`/`LEWAT`) + mandatory large left/right tap fallback buttons + selectable timer (`60s/90s/120s/Tanpa Timer`) + Wake Lock + giant `clamp()` prompt text + 3-player turn rotation.
6. `src/games/AbcLimaDasar.tsx` (**ABC 5 Dasar & Acak Huruf / ABCD**):
   - Sub-mode A (*ABC 5 Dasar*): SD/SMP letter pool + category + `ClueMicBar` (Voice Word Lock + text/tap fallback + duplicate block + quick Sah/Lewat).
   - Sub-mode B (*Acak Huruf / ABCD*): Toggle between tappable scrambled letter tiles (`scrambleWord` + Smart Hint; `SD` players get 1st Smart Hint free with 0 penalty) and 4-choice A/B/C/D quiz.
7. Register `tebak_di_kepala` and `abc_lima_dasar` in `src/games/registry.ts`.

Compile and verify all 90 starter items exist with zero `// TODO` stubs.
```

### Checklist Tes Mandiri (Fase 1C)
- [ ] **Tebak di Kepala:** Teks tampil sangat besar, tombol cadangan **LEWAT** (kiri) & **BENAR** (kanan) bekerja mulus, rekap ronde muncul dan skor bertambah.
- [ ] **ABC 5 Dasar & Acak Huruf:** Kedua sub-mode bisa dimainkan; tombol Mic Push-to-Talk (saat online) bisa mengunci kata, menolak kata kembar, dan tombol `✕` membatalkan kata terakhir; anak SD mendapat 1 bantuan huruf pertama gratis.
- [ ] **Simpan Backup:** Unduh ZIP `mainbertiga-fase1-ok.zip` sebelum lanjut!

## Fase 2 — Tambah 2 Game Suara & Gerak (*Sambung Kata* & *Tebak Gaya*)

**Target Fase 2:** Menambah `SambungKata.tsx` (PUEBI suku kata terakhir, tanpa eliminasi, +4 detik untuk pemain SD) dan `TebakGaya.tsx` (Charades anti-intip).

### Copy-Paste Prompt (Fase 2)

```text
This is PHASE 2 of MainBertiga. Phase 1 is complete and verified. Follow MAINBERTIGA_CONTEXT_BLUEPRINT.md.

STRICT PROTECTION GUARDRAIL:
- Do NOT edit, refactor, or delete ANY existing files from Phases 1A–1C.
- The ONLY existing file you may modify is `src/games/registry.ts` to append the 2 new games.

BUILD EXACTLY THESE 2 COMPLETE MINI-GAMES:
1. `src/games/SambungKata.tsx` (**Sambung Kata** — Voice Word Lock, Non-Elimination):
   - Strictly NON-ELIMINATION: timeout gives `0` points and advances cleanly to the next player.
   - Toggle between **Huruf Terakhir** and **Suku Kata Terakhir** (using `getLastSyllable` from `src/utils/textNorm.ts`, displaying the extracted target syllable clearly with host Sah/Tolak override).
   - Per-player handicap when `ageAssistEnabled`: `12s` for `SD` players, `8s` for `SMP` players.
   - Reuse `ClueMicBar` for Push-to-Talk Voice Word Lock + manual text fallback + `normalizeIdAffix` duplicate rejection + 1-tap `✕` Undo.
   - Configurable turns per player (3, 5, or 7) ending with `RoundSummary`.

2. `src/games/TebakGaya.tsx` (**Tebak Gaya** — Silent Charades):
   - Uses `PrivacyHandoff` (0.6s hold or double-tap) to reveal secret word to Actor (prioritize SD concrete cards when `actor.ageTier === 'SD'`, plus 24 built-in funny Indonesian pantomime actions inside this file; 1st Skip is free for SD).
   - Hides word during timer (`60s/90s/120s/Tanpa Timer`) behind "Jangan Bersuara!" screen with a hold-to-peek button.
   - 2 big guesser buttons (`+2` guesser, `+1` actor) + Skip (`0`). Rotate actor across all 3 players.

3. Append `sambung_kata` and `tebak_gaya` to `src/games/registry.ts`.

Compile and verify zero errors and zero `// TODO` stubs.
```

### Checklist Tes Mandiri (Fase 2)
- [ ] **Regresi Aman:** *Tebak di Kepala* dan *ABC 5 Dasar* masih berjalan normal.
- [ ] **Sambung Kata:** Uji mode *Suku Kata Terakhir* pada kata seperti *makan* (`kan`) dan *kucing* (`cing`)—target suku kata muncul akurat; biarkan waktu habis—pemain tidak dikeluarkan.
- [ ] **Tebak Gaya:** *PrivacyHandoff* tidak terbuka hanya oleh 1 sentuhan tak sengaja; skor penebak (+2) dan aktor (+1) tercatat benar.

## Fase 3A — Logika *Bunglon 3P* & *Wavelength Co-op 3P* (Konten Minimal Dulu)

**Target Fase 3A:** Memisahkan logika kompleks *Bunglon* dan *Wavelength* dari pembuatan data massal agar AI Studio fokus 100% pada aturan 3 pemain dan dial SVG.

### Copy-Paste Prompt (Fase 3A)

```text
This is PHASE 3A of MainBertiga (Game Logic + 2 fixture items per game; full content packs will be added in Phase 3B). Follow MAINBERTIGA_CONTEXT_BLUEPRINT.md verbatim.

STRICT PROTECTION GUARDRAIL:
- Do NOT edit ANY existing files from Phases 1–2.
- Only add the 4 files below and append `bunglon` and `wavelength_coop` to `src/games/registry.ts`.

BUILD EXACTLY THESE FILES:
1. `src/data/packs/packBunglonGrids.ts`: Export `BUNGLON_GRIDS: BunglonGrid[]` with 2 complete starter 4×4 grids (16 words each) for immediate testing.
2. `src/data/packs/packWavelength.ts`: Export `WAVELENGTH_CARDS: WavelengthCard[]` with 6 starter Indonesian spectrum pairs for immediate testing.
3. `src/games/Bunglon.tsx` (**Bunglon — Deduksi 3 Pemain**):
   - Always use shared `4×4` (16-word) grid; reveal secret roles via `PrivacyHandoff`.
   - MANDATORY 3P INVARIANTS:
     - Randomize `speakingOrder` so Bunglon NEVER speaks 1st (`speakerOrder[0] !== chameleonId`).
     - Secret voting via `PrivacyHandoff` (block self-vote).
     - On **`1-1-1` vote tie**: trigger **1× Sudden-Death Re-Clue (15s)** + 1 re-vote; if still `1-1-1`, declare `TIDAK TERTUDUH` (Bunglon `+1`, Warga `0`).
     - If caught (`2-1-0`), Bunglon gets **2 grid taps**. If `bunglon.ageTier === 'SD'` and `ageAssistEnabled`, automatically cross out **4 wrong decoy tiles after Miss #1**.
   - Scoring: Full escape Bunglon `+2`; Caught & right Bunglon `+1`; Caught & miss Warga `+2` each.
4. `src/games/WavelengthCoop.tsx` (**Wavelength Co-op 3 Pemain**):
   - Strictly Co-op over 6 rounds (2 Psychic turns each).
   - Inline SVG 180° semicircle (`viewBox="0 0 320 180"`, `cx=160, cy=165`, `touch-action: none`, `setPointerCapture`, `atan2` drag + `<` `>` fine-nudge buttons).
   - 5 contiguous wedges `2-3-4-3-2`, width `W = 9°` (SD/ALL) or `7.5°` (SMP), boundary favors higher score, target clamped `[10°, 170°]`, shutter reveal animation.
5. Append `bunglon` and `wavelength_coop` to `src/games/registry.ts`.

Compile and verify zero errors.
```

### Checklist Tes Mandiri (Fase 3A)
- [ ] **Bunglon:** Cek 2–3 ronde—Bunglon tidak pernah bicara pertama; buat voting seri `1-1-1` untuk memastikan muncul ronde **Sudden-Death Re-Clue 15 detik**; uji pemain SD sebagai Bunglon salah tebak pertama—4 kotak pengecoh otomatis dicoret.
- [ ] **Wavelength:** Geser jarum SVG di layar HP—halus tanpa layar ikut tergulir, target tertutup saat penebak berdiskusi, skor 4/3/2/0 akurat.

## Fase 3B — Isi Penuh Konten *Bunglon* (8 Grid) & *Wavelength* (40 Kartu)

**Target Fase 3B:** Mengisi bank data *Bunglon* dan *Wavelength* secara penuh tanpa menyentuh satu baris pun kode game.

### Copy-Paste Prompt (Fase 3B)

```text
This is PHASE 3B of MainBertiga (Content Pack Population ONLY).
Do NOT modify ANY `.tsx` component or engine file. Update ONLY these 2 data files with zero truncation or ellipses:

1. `src/data/packs/packBunglonGrids.ts`: Populate `BUNGLON_GRIDS` with **8 complete Indonesian 4×4 grids** (16 unique family-friendly words per grid = 128 words total, structured as 4 implicit sub-clusters of 4, no near-synonyms):
   - 4 SD grids: Makanan Kaki Lima, Hewan Kebun Binatang, Benda Rumah & Sekolah, Buah & Sayuran.
   - 4 SMP grids: Tempat Wisata Indonesia, Profesi & Pekerjaan, Olahraga & Permainan, Sains & Alam Semesta.

2. `src/data/packs/packWavelength.ts`: Populate `WAVELENGTH_CARDS` with **40 complete, concrete, hilarious Indonesian spectrum pairs** (20 `SD`, 20 `SMP`).

Compile and verify exact array lengths (8 grids × 16 words; 40 cards).
```

### Checklist Tes Mandiri (Fase 3B)
- [ ] Acak topik di *Bunglon* dan *Wavelength* beberapa kali—semua 8 topik (16 kotak penuh) dan beragam spektrum Indonesia muncul tanpa error.

## Fase 4 — Tambah 2 Game Kreatif (*Just One 3P* & *Tebak Gambar Tipuan 3P*)

**Target Fase 4:** Menambah `JustOneCoop.tsx` (2 petunjuk/pemain, tebakan lisan + tombol juri, aturan 0 petunjuk tersisa) dan `TebakGambarTipuan.tsx` (kanvas HiDPI anti-wipe + merge tipuan kembar + 30 prompt konyol).

### Copy-Paste Prompt (Fase 4)

```text
This is PHASE 4 of MainBertiga. Phases 1–3 are complete and verified. Follow MAINBERTIGA_CONTEXT_BLUEPRINT.md verbatim.

STRICT PROTECTION GUARDRAIL:
- Do NOT edit ANY existing files from Phases 1–3.
- Only create the 3 files below and append `just_one_coop` and `tebak_gambar_tipuan` to `src/games/registry.ts`.

BUILD EXACTLY THESE 3 COMPLETE FILES:
1. `src/data/packs/packDrawful.ts`:
   - Export `DRAWFUL_PROMPTS: DrawfulPrompt[]` with **30 hilarious, family-friendly, easily drawable Indonesian prompts** (15 `SD`, 15 `SMP`, e.g., `"Kucing Naik Ojek"`, `"Robot Makan Bakso"`), each with `decoyPool: [string, string]` of 2 convincing Indonesian decoys.

2. `src/games/JustOneCoop.tsx` (**Just One Co-op 3 Pemain**):
   - Strictly Co-op (6 rounds). Official 3P rule: each of the 2 Clue-Givers enters **2 distinct single-word clues** (`4` total) via `PrivacyHandoff` (reject self-duplicates; allow Indonesian hyphenated reduplications like `kupu-kupu` as 1 word; optional Mic dictation via `speechEngine.ts`).
   - Mandatory **Clue Review** screen auto-flagging duplicates/root leaks via `normalizeIdAffix` + manual toggle-cancel.
   - **All-4-Canceled Rule:** If `0` clues survive, show comedic `"SEMUA PETUNJUK BENTROK!"` screen and auto-pass/redraw (no penalty, max 2 consecutive redraws).
   - **Verbal Guess + Jury Buttons** (`BENAR / SALAH / LEWATI`) by default so SD kids don't struggle with spelling (optional typed guess toggle OFF by default).

3. `src/games/TebakGambarTipuan.tsx` (**Tebak Gambar Tipuan / Drawful 3P**):
   - Hardened `<canvas>`: cap `dpr = Math.min(window.devicePixelRatio || 1, 2)`, map via `getBoundingClientRect()`, `touch-action: none`, `setPointerCapture`, `quadraticCurveTo()` smoothing, store vector strokes (`Point[][]`) and replay on `ResizeObserver` so rotation NEVER wipes art; fill `#FFFFFF` and export compressed `image/jpeg` (`0.7`) fallback (iOS Safari safe). 5 colors, 2 brush sizes, Undo, Clear.
   - 2 non-artists each type 1 fake title (`+10s` for `SD` players). Reject exact normalized match to real prompt (`+10s` re-prompt).
   - **Duplicate-Lie Merge & System Decoy:** If both non-artists write identical fake titles, merge into `SHARED_LIE` (`ownerIds: [B, C]`) and pull a 2nd unused decoy so voting ALWAYS has **4 distinct shuffled options**.
   - **Vote Guards:** Artist CANNOT vote; non-artists CANNOT vote for their own lie. Scoring: Real = Voter `+2`, Artist `+1`; Fooled rival = Fake author(s) `+1`; System decoy = `0`.

4. Append `just_one_coop` and `tebak_gambar_tipuan` to `src/games/registry.ts`.

Compile and verify zero errors and all 30 prompts exist.
```

### Checklist Tes Mandiri (Fase 4)
- [ ] **Just One 3P:** Masukkan kata kembar (*makan* & *memakan*)—otomatis tertandai di *Clue Review*; coba coret semua 4 petunjuk—muncul layar *auto-pass* tanpa penalti; penebak bisa menjawab lisan lalu juri menekan `BENAR/SALAH/LEWATI`.
- [ ] **Tebak Gambar Tipuan:** Gambar di layar sentuh lalu coba putar HP—gambar tidak hilang; ketik tipuan yang sama persis dari 2 pemain—otomatis digabung dan tetap tampil 4 pilihan unik; penggambar tidak ikut memilih.

## Fase 5A — Mode Pesta Medley (Skor Ternormalisasi) & Pembuat Deck Sendiri

**Target Fase 5A:** Menghubungkan `medleyScoring.ts` ke Mode Pesta Medley 3 Ronde (maksimal 1 Co-op di Ronde 1/2, Ronde 3 selalu Kompetitif) dan menambah `CustomDeckModal.tsx`.

### Copy-Paste Prompt (Fase 5A)

```text
This is PHASE 5A of MainBertiga. All 8 mini-games are complete and verified. Do NOT modify any file inside `src/games/`.

ADD THESE 2 FEATURES:
1. **Mode Pesta Medley (3 Ronde Campuran)** in `HomeLobby.tsx`, `sessionStore.ts`, and `App.tsx`:
   - Add `"Mode Pesta Medley (3 Ronde)"` button on `HomeLobby`.
   - Enforce Medley queue invariant: pick 3 different mini-games with **at most 1 Co-op game** (`wavelength_coop` or `just_one_coop`) slotted strictly in Round 1 or Round 2 (Round 3 MUST be Competitive).
   - Use `src/utils/medleyScoring.ts` to convert every round into normalized `medleyPts` (`3/2/1` Competitive Rank Points + `0/+2/+3` Co-op Team Bonus) and resolve final podium ties via `NormRatio` → most 1st-place finishes → `"Juara Bersama"`.
2. **Buat Deck Sendiri (`src/components/CustomDeckModal.tsx`)**:
   - Full CRUD UI connected to `sessionStore.ts` (`addCustomPack`, `updateCustomPack`, `deleteCustomPack`) with `isBuiltIn` protection and `localStorage` persistence, immediately selectable in `TebakDiKepala`, `AbcLimaDasar`, `TebakGaya`, and `JustOneCoop`.

Compile and verify zero errors.
```

### Checklist Tes Mandiri (Fase 5A)
- [ ] Mainkan **Mode Pesta Medley**—pastikan ronde ke-3 selalu game kompetitif, skor tampil sebagai poin peringkat yang adil, dan berakhir di `PodiumScreen`.
- [ ] Buat 1 Custom Deck berisi 5 kata keluarga, muat ulang halaman—deck tetap tersimpan dan muncul di pilihan paket.

## Fase 5B — PWA Offline Aman untuk Vite (`manifest.webmanifest` & `sw.js`)

**Target Fase 5B:** Memasang PWA offline dengan *runtime caching* yang kompatibel penuh dengan nama file ber-hash milik Vite dan aman untuk *preview* AI Studio.

### Copy-Paste Prompt (Fase 5B)

```text
This is PHASE 5B of MainBertiga (Zero-Dependency Vite PWA Hardening). Do NOT modify any game or data pack files.

BUILD EXACTLY THESE PWA FILES:
1. `public/manifest.webmanifest` (and link it in `index.html`): `name: "MainBertiga"`, `short_name: "MainBertiga"`, `display: "standalone"`, `start_url: "./"`, `scope: "./"`, `theme_color: "#0072B2"`, `background_color: "#FFFBF2"`, plus inline SVG/data-URI app icon.
2. `public/sw.js`: Zero-dependency Service Worker following Blueprint Section 8:
   - `CACHE_NAME = 'mainbertiga-v1'`.
   - `install`: `self.skipWaiting()` + precache ONLY stable relative shell files (`./`, `./index.html`, `./manifest.webmanifest`) — NEVER hardcode unhashed `/assets/index.js` or `/src/main.tsx`.
   - `activate`: delete old caches + `self.clients.claim()`.
   - `fetch` (same-origin `GET` only): Network-First (with cached `index.html` fallback) for `request.mode === 'navigate'`; Cache-First for Vite hashed `/assets/*` bundles (`res.ok && res.type === 'basic'`); Stale-While-Revalidate for other same-origin static files.
3. Update `src/main.tsx`: Register SW ONLY in production (`if (import.meta.env.PROD && 'serviceWorker' in navigator)`) using `${import.meta.env.BASE_URL}sw.js`, catching errors silently for restricted iframes.

Compile and verify zero errors.
```

## Fase 5C — Template Ekspansi Bank Kata (30 → 60 Kata, Tanpa Menimpa File Lama)

Agar AI Studio tidak pernah memotong 30 kata lama saat memperluas bank kata, tambahkan **file ekstensi terpisah** lalu gabungkan dengan operator *spread*:

```text
Create ONE new additive data file `src/data/packs/packHewanExt.ts` containing 30 BRAND-NEW, unique, family-friendly Indonesian `PromptCard` items (15 `SD`, 15 `SMP`, zero overlap with `packHewan.ts`), each with `emoji`, `hint`, and 4 plausible `choices`. Then update ONLY `src/data/packs/index.ts` to merge `[...PACK_HEWAN.items, ...PACK_HEWAN_EXT]` into the Hewan pack (total 60 items). Do NOT rewrite `packHewan.ts` or any other file.
```
*(Ulangi pola yang sama untuk `packMakananExt.ts` dan `packSehariHariExt.ts` pada prompt terpisah.)*

## Bonus — Prompt Darurat & Cara Publish Gratis (HTTPS)

### A. Jika AI Studio Macet / Berputar / Error Build
Klik **Cancel**, segarkan (*refresh*) tab browser, lalu kirim prompt singkat ini:
```text
Compile and verify all TypeScript types and Vite build output. Fix ONLY the reported error without deleting or rewriting working features.
```

### B. Jika Tampilan Ada yang Kepotong di HP (Annotation Mode)
Di panel *Preview* AI Studio, klik **Annotation Mode** (ikon pensil/sorot), lingkari elemen yang bertumpuk, lalu tulis instruksi singkat, misalnya:
`"Perbesar jarak antar tombol ini minimal 12px dan pastikan teks tidak terpotong di layar lebar 360px."`

### C. Cara Publish Gratis agar Sensor, Mic & PWA Offline Jalan di HP
1. **Tercepat (Langsung di AI Studio):** Klik **Deploy / Publish** di pojok kanan atas AI Studio (Starter Tier gratis hingga 10 aplikasi dengan alamat `.ai.studio` ber-HTTPS).
2. **Permanen & 100% Offline PWA (Cloudflare Pages / GitHub Pages):**
   - Sinkronkan proyek ke **GitHub** (atau unduh ZIP lalu unggah ke repositori GitHub).
   - Buka `https://pages.cloudflare.com` (gratis \$0/bulan) → hubungkan repositori GitHub → isi Build Command: `npm run build`, Output Directory: `dist` → klik **Deploy**.
   - Buka tautan `https://...pages.dev` di Chrome Android atau Safari iPhone → pilih **Add to Home Screen** → uji di **Mode Pesawat** untuk memastikan PWA offline bekerja sempurna.