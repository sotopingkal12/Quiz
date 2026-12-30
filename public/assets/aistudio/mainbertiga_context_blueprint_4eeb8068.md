# MAINBERTIGA_CONTEXT_BLUEPRINT.md

> **SYSTEM ROLE FOR GOOGLE AI STUDIO (BUILD MODE — WEB APP):** You are building **MainBertiga**, a 100% client-side, offline-first, family-friendly Indonesian party game web app for **EXACTLY 3 PLAYERS** aged 7–15 (SD–SMP), played on **1 shared mobile device** (forehead-tilt / tabletop / pass-and-play). Follow every interface, token, invariant, file path, and guardrail below verbatim. Do NOT improvise forbidden patterns or leave stubs.

## 1. Project Identity, Target Audience & Out of Scope

- **App Name:** MainBertiga
- **Language:** 100% Bahasa Indonesia (UI, prompts, hints, instructions, error states).
- **Players:** Exactly **3 players** (`P1`, `P2`, `P3`) on **1 shared phone/tablet**.
- **Age Tiers:**
  - `SD` (7–11 years): concrete everyday vocabulary, generous per-player timers/handicaps, wider forgiving thresholds.
  - `SMP` (12–15 years): broader general knowledge, school/culture/science concepts, tighter thresholds.
  - `ALL` (Campuran): mixes SD & SMP items while applying positive per-player age-tier ergonomics (`Bantuan Usia`, default ON in mixed rooms).
- **Content Safety:** 100% family-friendly (zero violence, SARA, profanity, adult themes, romance drama, or body-shaming).
- **Roster Clarification:** Exactly **8 Mini-Games** (Note: *ABC 5 Dasar* and *Acak Huruf / ABCD* are dual sub-modes inside Game #2 `AbcLimaDasar.tsx`).
- **Explicit OUT OF SCOPE (NEVER BUILD):**
  - NO backend, server, database, WebSocket, or multi-device sync.
  - NO Gemini API / LLM calls / API keys at runtime.
  - NO login, signup, auth, user accounts, or cloud storage.
  - NO ads, paywalls, loot boxes, addictive streaks, or dark patterns.
  - NO external image URLs (Unsplash/Pexels/Imgur), external MP3 URLs, or CDN `importmap` scripts that break offline play.

## 2. Tech Stack, Strict Guardrails & React 18 Lifecycle Invariants

### Stack
- **Runtime:** React 18+ + TypeScript (strict) + Vite (`base: './'` in `vite.config.ts` so GitHub Pages subpath hosting never 404s)
- **Styling:** Tailwind CSS (mobile-first, portrait + landscape-safe for Tebak di Kepala)
- **Icons:** `lucide-react` (npm-bundled only)
- **State:** React Context + `useReducer` (`src/state/sessionStore.ts`) + `localStorage` auto-snapshot
- **Browser APIs:** Web Audio API, `DeviceMotionEvent`, `navigator.wakeLock`, Web Speech API (`id-ID`), HTML5 Canvas 2D, `navigator.vibrate?.()`
- **Bundling:** All dependencies npm-bundled via `package.json`. **NO** `<script type="importmap">` or external CDN scripts.

### Required `metadata.json`
```json
{
  "name": "MainBertiga",
  "description": "Game pesta keluarga 3 pemain untuk anak SD-SMP (7-15 tahun) dalam 1 HP, 100% offline-ready tanpa backend.",
  "requestFramePermissions": ["microphone"]
}
```

### Forbidden Patterns (HARD RULES)
1. **NO** `window.alert()`, `window.confirm()`, or `window.open()`. Use custom in-app React modals (`ConfirmModal.tsx`).
2. **NO** TypeScript `const enum` or `import type` on runtime values. Always use string literal union types (`type ScreenState = 'HOME' | ...`).
3. **NO** `Set`, `Map`, or `Date` objects inside persisted `SessionState` or `activeGameSnapshot` (`JSON.stringify(new Set())` silently outputs `"{}"`). Store `string[]` or `number` timestamps only; convert to `Set` only inside ephemeral memos/hooks.
4. **NO** `// TODO`, `// FIXME`, placeholder buttons, `"Coming Soon"` screens, or truncated arrays (`...`).
5. **NO** modifying, refactoring, or deleting completed game files (`src/games/<completed>.tsx`) or core modules when adding new games in later phases.
6. **NO** hardcoded API keys or runtime `fetch()` calls (Speech API must gracefully degrade when offline).

### React 18 StrictMode Cleanup Invariants (MANDATORY)
- **`history.pushState` / `popstate`:** Guard push with `if (!history.state?.mbGuard)` so StrictMode double-mount never pushes duplicate history entries. Remove `popstate` listener on unmount; **NEVER** call `history.back()` inside unmount cleanup.
- **`AudioContext`:** Single lazy singleton inside `src/audio/soundEngine.ts`; **NEVER** call `ctx.close()` on component unmount. Check `ctx.state === 'suspended'` and call `ctx.resume()` inside the first user tap.
- **`DeviceMotionEvent`:** Every subscription returns an idempotent `unsubscribe()` function invoked in `useEffect` cleanup.
- **`WakeLockSentinel`:** Use `let cancelled = false` inside `useEffect`; if the promise resolves after unmount (`cancelled === true`), immediately call `sentinel.release()`. Fail silently inside restricted preview iframes.
- **`SpeechRecognition`:** In `useEffect` cleanup AND right before `PrivacyHandoff`, null out handlers (`onresult = onerror = onend = null`) and call **`recognition.abort()`** (NEVER `stop()`).

## 3. Unified Directory Tree

```text
metadata.json
index.html
package.json
tsconfig.json
vite.config.ts                    # MUST include base: './'
public/
├── manifest.webmanifest          # PWA metadata (Phase 5B)
└── sw.js                         # Zero-dependency runtime-caching SW (Phase 5B)
src/
├── main.tsx                      # Production-only SW registration (import.meta.env.PROD)
├── App.tsx
├── index.css                     # Color tokens, clamp() scale, tactile utilities, overscroll-behavior-x: none
├── types/
│   └── game.ts                   # Exact shared TypeScript interfaces & union types
├── state/
│   └── sessionStore.ts           # Context + useReducer, 3P scores, turnOffset, medleyQueue, Custom Deck CRUD, localStorage
├── audio/
│   └── soundEngine.ts            # Singleton Web Audio API synth (6 SFX) + gesture unlock + safe vibrate
├── utils/
│   ├── sensors.ts                # Cross-platform iOS/Android baseline tilt + polarity + hysteresis + WakeLock
│   ├── speechEngine.ts           # Web Speech API (id-ID) PTT + crbug-safe deduplication + offline fallback
│   ├── textNorm.ts               # Fisher-Yates derangement, Smart Hint, ID letter pools, ID affix normalizer, PUEBI getLastSyllable
│   └── medleyScoring.ts          # Normalized Medley Rank Points (3/2/1) + Co-op Team Bonus + NormRatio tiebreaker
├── components/
│   ├── Layout.tsx                # Mobile shell, top bar (Home, Sound toggle, Settings)
│   ├── TactileButton.tsx         # 56px min-height Duolingo-style 3D lip button
│   ├── PlayerBadge.tsx           # Okabe-Ito color + redundant shape (● / ▲ / ◆) + score pill
│   ├── PlayerSetupModal.tsx      # 3-player name & SD/SMP tier editor
│   ├── PrivacyHandoff.tsx        # Anti-peek curtain: 0.6s hold OR double-tap, confirmLockRef, iOS callout block
│   ├── PauseOverlay.tsx          # Auto-pause modal (visibilitychange / popstate / manual pause)
│   ├── ConfirmModal.tsx          # In-app replacement for window.confirm()
│   ├── ClueMicBar.tsx            # PTT mic button, lockedWords chips + 1-tap ✕ Undo + manual fallback
│   ├── RoundSummary.tsx          # End-of-round recap & normalized/raw score deltas
│   ├── PodiumScreen.tsx          # Final 3-player podium + wholesome non-score titles + "Juara Bersama" support
│   ├── HomeLobby.tsx             # Game hub reading src/games/registry.ts, pack chips, Medley & Custom Deck entry
│   └── CustomDeckModal.tsx       # Family custom word-pack CRUD saved in localStorage (Phase 5A)
├── games/
│   ├── registry.ts               # Central MiniGameId registry (append-only across phases)
│   ├── TebakDiKepala.tsx         # (1) Heads Up! (Phase 1C)
│   ├── AbcLimaDasar.tsx          # (2) ABC 5 Dasar & Acak Huruf / ABCD + Voice Lock (Phase 1C)
│   ├── SambungKata.tsx           # (3) Sambung Kata + PUEBI Last Syllable + Voice Lock, Non-Elimination (Phase 2)
│   ├── TebakGaya.tsx             # (4) Tebak Gaya / Charades (Phase 2)
│   ├── Bunglon.tsx               # (5) Bunglon / The Chameleon 3P (Phase 3A)
│   ├── WavelengthCoop.tsx        # (6) Wavelength Co-op 3P SVG Dial (Phase 3A)
│   ├── JustOneCoop.tsx           # (7) Just One Co-op 3P (Phase 4)
│   └── TebakGambarTipuan.tsx     # (8) Tebak Gambar Tipuan / Drawful 3P (Phase 4)
└── data/
    └── packs/
        ├── index.ts              # Pack registry, custom deck merge & filter helper (SD / SMP / ALL)
        ├── packHewan.ts          # Hewan & Satwa Nusantara (Phase 1C) + packHewanExt.ts (Phase 5C)
        ├── packMakanan.ts        # Makanan & Jajanan Indonesia (Phase 1C) + packMakananExt.ts (Phase 5C)
        ├── packSehariHari.ts     # Benda & Aktivitas Sehari-hari (Phase 1C) + packSehariHariExt.ts (Phase 5C)
        ├── packBunglonGrids.ts   # 8 Indonesian 4×4 Bunglon grids (Phase 3B)
        ├── packWavelength.ts     # 40 Indonesian spectrum pairs (Phase 3B)
        └── packDrawful.ts        # 30 silly Indonesian prompts with 2+ decoys each (Phase 4)
```

## 4. Exact TypeScript Interfaces (`src/types/game.ts`)

```ts
export type AgeTier = 'SD' | 'SMP';
export type DifficultyFilter = 'SD' | 'SMP' | 'ALL';
export type PlayerIndex = 0 | 1 | 2;
export type PlayerShape = 'circle' | 'triangle' | 'diamond';

export interface Player {
  id: PlayerIndex;
  name: string;
  ageTier: AgeTier;
  color: '#0072B2' | '#E69F00' | '#009E73';
  lipColor: '#005586' | '#B57D00' | '#007354';
  textColor: '#FFFFFF' | '#1A2238';
  shape: PlayerShape;
  symbol: '●' | '▲' | '◆';
  score: number;
}

export type ScreenState = 'HOME' | 'PLAYING' | 'ROUND_RESULT' | 'FINAL_PODIUM';

export type MiniGameId =
  | 'tebak_di_kepala'
  | 'abc_lima_dasar'
  | 'sambung_kata'
  | 'tebak_gaya'
  | 'bunglon'
  | 'wavelength_coop'
  | 'just_one_coop'
  | 'tebak_gambar_tipuan';

export interface MiniGameMeta {
  id: MiniGameId;
  title: string;
  subtitle: string;
  mode: 'COMPETITIVE' | 'COOP';
  tags: string[];
  iconName: string;
  component: React.ComponentType<MiniGameProps>;
}

export interface RoundCompletePayload {
  gameId: MiniGameId;
  mode: 'COMPETITIVE' | 'COOP';
  rawScores: [number, number, number];
  validActions: [number, number, number]; // prevents passive 0-action AFK rank points
  coopScore?: number;
  coopMaxScore?: number;
  summary: string;
  highlights?: { label: string; status: 'correct' | 'skip' | 'info' }[];
}

export interface MiniGameProps {
  players: [Player, Player, Player];
  turnOffset: PlayerIndex; // rotates starting player (turnOffset + step) % 3
  difficultyFilter: DifficultyFilter;
  selectedPackIds: string[];
  ageAssistEnabled: boolean; // "Bantuan Usia" per-player SD ergonomics
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onRoundComplete: (payload: RoundCompletePayload) => void;
  onExitToMenu: () => void;
}

export interface PromptCard {
  id: string;
  word: string;
  display: string;
  category: string;
  ageTier: AgeTier;
  emoji: string;
  hint: string;
  choices: [string, string, string, string];
}

export interface WordPack {
  id: string;
  title: string;
  description: string;
  isBuiltIn: boolean;
  schemaVersion: number;
  items: PromptCard[];
}

export interface BunglonGrid {
  id: string;
  topic: string;
  ageTier: AgeTier;
  words: string[]; // exactly 16 words (4x4, 4 implicit sub-clusters of 4)
}

export interface WavelengthCard {
  id: string;
  leftLabel: string;
  rightLabel: string;
  ageTier: AgeTier;
}

export interface DrawfulPrompt {
  id: string;
  prompt: string;
  ageTier: AgeTier;
  decoyPool: [string, string]; // >= 2 pre-written Indonesian decoys
}

export interface MedleyState {
  active: boolean;
  queue: MiniGameId[]; // length 3; max 1 COOP game, NEVER in index 2 (Round 3)
  currentIndex: number;
  medleyPoints: [number, number, number];
  completedResults: RoundCompletePayload[];
}

export interface AppSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  invertTilt: boolean;
  ageAssistEnabled: boolean;
}

export interface SessionState {
  schemaVersion: number;
  screen: ScreenState;
  players: [Player, Player, Player];
  difficultyFilter: DifficultyFilter;
  selectedPackIds: string[];
  selectedGame: MiniGameId | null;
  turnOffset: PlayerIndex;
  settings: AppSettings; // single source of truth for sound, vibration, tilt, age assist
  customPacks: WordPack[];
  medley: MedleyState | null;
  lastRoundResult: RoundCompletePayload | null;
  lastSavedAt: number;
}
```

## 5. Visual Design System & Accessibility Tokens

### Palette (`src/index.css`)
- **Canvas Background:** `#FFFBF2` (warm cream, low glare)
- **Card Surface:** `#FFFFFF` (border `2px solid #E2E8F0`)
- **Primary Ink:** `#1A2238` (15.29:1 vs canvas)
- **Muted Text:** `#4A5568` (7.29:1 vs canvas)
- **Semantic:** Correct `#009E73` (lip `#007354`), Skip/Warn `#E69F00` (lip `#B57D00`), Stop/Danger `#D55E00` (lip `#A34800`)

### Colorblind-Safe 3-Player Tokens (Okabe-Ito — Always Pair Color + Symbol)
| Player | Fill Hex | Lip Hex | Text Ink | Shape | Symbol |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | `#0072B2` | `#005586` | `#FFFFFF` | Circle | `●` |
| P2 | `#E69F00` | `#B57D00` | `#1A2238` | Triangle | `▲` |
| P3 | `#009E73` | `#007354` | `#1A2238` | Diamond | `◆` |

### Tactile Button, Typography & Anti-Frustration Rules
- **Duolingo-Style 3D Button (`TactileButton.tsx`):** `min-h-[56px] px-5 rounded-2xl font-extrabold select-none touch-manipulation transition-[transform,box-shadow] duration-75 shadow-[0_4px_0_var(--lip)] active:translate-y-1 active:shadow-none`. Secondary icon buttons `min-w-[48px] min-h-[48px]`.
- **Responsive `clamp()` Typography:**
  - UI Body: `clamp(1rem, 3.8vw, 1.25rem)` (weight `500–600`, never thin weights)
  - Card Title: `clamp(1.5rem, 6vw, 2.25rem)`
  - Forehead / Tabletop Prompt (1–2 m): `clamp(2.5rem, 11vw, 5.5rem)`
  - Countdown `3-2-1`: `clamp(4.5rem, 22vw, 9rem)`
- **Privacy Handoff (`PrivacyHandoff.tsx`) Hardening:**
  - Apply `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none;` to the entire handoff wrapper (prevents iOS Safari long-press text-selection leaks) plus `onContextMenu={(e) => e.preventDefault()}` for Android.
  - Unlock ONLY via **0.6s press-and-hold** (`onPointerDown` + `setTimeout(600)` canceled on `onPointerUp`/`onPointerCancel`/`onPointerLeave`) OR **rapid double-tap** (`<= 350ms`). Guard unlock callback with a `confirmLockRef` so double-taps never fire `onUnlock` twice.

## 6. Hardened Core Engine Contracts

### 6.1 `src/audio/soundEngine.ts` (Web Audio API Synth — 0 KB External Files)
- Single source of truth: read `soundEnabled` / `vibrationEnabled` from settings (never duplicate mute flags in mini-games).
- Lazy singleton `AudioContext` unlocked on first user tap (`unlockAudio()`). Never call `ctx.close()`.
- Always start `exponentialRampToValueAtTime` from `0.0001` (never `0`). Wrap `navigator.vibrate?.()` in `try/catch` (Android only; unsupported on iOS Safari).
- **6 Synthesized SFX:**
  | Key | Waveform | Frequency (Hz) | Attack / Decay (ms) | Notes |
  | :--- | :--- | :--- | :--- | :--- |
  | `tap` | `sine` | `523.25 → 261.63` | `4 / 55` | Gain `0.18` |
  | `tick` | `triangle` | 3 & 2: `659.25`; GO: `1046.50` | `5 / 90` (GO `220`) | Gain `0.22` |
  | `correct` | `sine` + `triangle` | `523.25 → +90ms 783.99` | `8 / 180` each | Gain `0.22` |
  | `skip` | `triangle` + LowPass `600Hz` | `220.00 → +70ms 174.61` | `10 / 140` each | Soft non-harsh buzz, Gain `0.16` |
  | `roundOver` | `triangle` (chord) | `392.00 + 523.25 → +140ms 659.25` | `15 / 380` | Gain `0.22` |
  | `fanfare` | `triangle` | `523.25 → 659.25 → 783.99 → 1046.50` (+90ms) | `8 / 180` (last `550`) | Gain `0.24` |

### 6.2 `src/utils/sensors.ts` (Cross-Platform iOS/Android Tilt + Baseline Calibration + Wake Lock)
- **iOS vs Android Sign Inversion Fix:** Android Chrome follows W3C spec (`+9.81` flat), while iOS Safari reports opposite sign (`-9.81` flat).
  1. Detect default polarity: `const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); const defaultPolarity = isIOS ? -1 : 1;`
  2. Multiply by `settings.invertTilt ? -1 : 1` (expose `"Balik Arah Sensor"` toggle in Settings).
  3. During the 1-second `"Siap di Dahi"` neutral countdown, sample `accelerationIncludingGravity.z` to record `baselineZ`.
  4. Apply low-pass filter (`0.25 * rawZ + 0.75 * prevZ`), compute signed delta `delta = (filteredZ - baselineZ) * polarity`.
  5. **Trigger thresholds:** `delta >= 4.2` (`BENAR`), `delta <= -4.2` (`LEWAT`); **Hysteresis reset:** return to `|delta| <= 1.8` before re-arming; **Cooldown:** `700ms`.
- **iOS Permission:** Call `DeviceMotionEvent.requestPermission()` strictly inside the Start button `onClick` handler. Always display large left (`LEWAT`) and right (`BENAR`) tap fallback buttons.
- **Wake Lock:** Request `navigator.wakeLock?.request('screen')` during active rounds, track `cancelled` flag for StrictMode cleanup, re-acquire on `visibilitychange`, fail silently in preview iframes.

### 6.3 `src/utils/speechEngine.ts` (Web Speech API `id-ID` PTT — Android `crbug` Safe)
- Feature-detect `window.SpeechRecognition || window.webkitSpeechRecognition` AND `navigator.onLine`. If unsupported or offline, hide/dim Mic button and keep full manual text/tap input working.
- **Config:** `lang = 'id-ID'`, `continuous = false` (prevents Android Chrome auto-beep loop), **`interimResults = false`** (avoids Chromium Android bug #40272768 that duplicates `isFinal` chunks!).
- Handle `onerror` cleanly (`'no-speech'` shows `"Suara tidak terdengar, coba lagi"` without advancing turn).
- Always call `recognition.abort()` + null handlers on unmount and before `PrivacyHandoff`.
- Maintain `lockedWords: string[]` (serializable array, NOT `Set` in persisted state), deduplicate via `normalizeIdAffix`, reject duplicates with soft buzz + `"Sudah disebut!"`, and provide **1-tap `✕` Undo** on the latest chip.

### 6.4 `src/utils/textNorm.ts`
- **Fisher-Yates Derangement (`scrambleWord`):** Unbiased shuffle up to 25 tries until `result !== original` (fallback 1-char rotation).
- **Smart Hint:** Reveal index `0` first, then unrevealed non-space indices, capped at `Math.floor(word.length / 2)`.
- **Indonesian Letter Pools:** `SD` (20 letters, excl. `Q, X, V, Z, F, Y`), `SMP` (22 letters, excl. `Q, X, V, Z`).
- **Indonesian Affix Normalizer (`normalizeIdAffix`):** Lowercase, strip punctuation, strip at most 1 prefix (`me, pe, ber, ter, di`) and 1 suffix (`kan, an, i`) ONLY if remaining root length `>= 3`.
- **PUEBI Indonesian Last-Syllable Extractor (`getLastSyllable` for `SambungKata`):**
  - Tokenize atomic digraphs (`ng, ny, sy, kh`) as `C` and word-final diphthongs (`ai, au, ei, oi`) as `V` (while mid-word `ai/au` like *main* splits as hiatus `ma-in` → `in`).
  - Between the last two vowel tokens `(prevV, lastV)`: `gap === 0` → split at `lastV` (*bu-ah* → `ah`); `gap === 1` → split at `lastV - 1` (*ma-kan* → `kan`, *ku-cing* → `cing`, *se-pe-da* → `da`); `gap >= 2` → split at `prevV + 2` (*pan-tai* → `tai`, *an-jing* → `jing`, *ul-tra* → `tra`). Always display the extracted target syllable clearly with a host `"Sah / Tolak"` override.

### 6.5 `src/utils/medleyScoring.ts` (Cross-Game Normalized Medley System)
- **Competitive Round → Rank Points (`medleyPts`):**
  - Standard Competition Ranking: `rank = 1 + players.filter(o => o.raw > p.raw).length`.
  - `pts = (raw === 0 && validActions === 0) ? 0 : (4 - rank)` → `1st = 3, 2nd = 2, 3rd = 1` (ties share higher rank, e.g., `3-3-1` or `3-2-2`).
- **Co-op Round (`WavelengthCoop`, `JustOneCoop`) → Shared `teamBonus`:**
  - `< Silver` = `+0` each; `Silver` (`>= 60%` max Wavelength / `>= 50%` Just One) = `+2` each; `Gold` (`>= 80%` Wavelength / `>= 75%` Just One) = `+3` each.
  - **Medley Queue Rule:** Maximum **1 Co-op game** per 3-round Medley, slotted strictly in **Round 1 or Round 2** (NEVER Round 3).
- **Deterministic Final Podium Tiebreaker:** (1) Total `medleyPts` → (2) Scale-invariant `NormRatio = sum(raw_p / max(1, max_raw_in_round))` across Competitive rounds → (3) Most 1st-place Competitive rounds → (4) Celebrate **`Juara Bersama`** (never use RNG).

## 7. Exact 3-Player Rules, Edge Cases & SD–SMP Fairness (8 Mini-Games)

1. **`TebakDiKepala.tsx` (Heads Up!):** 1 Guesser holds phone at forehead, 2 give clues; rotates across all 3 players. Selectable timer (`60s / 90s / 120s / Tanpa Timer`). Uses `sensors.ts` (1s baseline calibration + iOS/Android polarity) + mandatory tap fallback + Wake Lock. `+1` per correct word.
2. **`AbcLimaDasar.tsx` (ABC 5 Dasar & Acak Huruf / ABCD):**
   - Sub-mode A (*ABC 5 Dasar*): SD/SMP letter pool + category + `ClueMicBar` (Voice Word Lock + text/tap fallback + duplicate block).
   - Sub-mode B (*Acak Huruf / ABCD*): Toggle between Letter-Tile Scramble (`scrambleWord` + Smart Hint; `SD` players get **1st Smart Hint free with 0 point penalty**) and 4-choice A/B/C/D quiz.
3. **`SambungKata.tsx` (Word Chain — Non-Elimination):** Circular turns across all 3 players, **NO elimination** (timeout = `0` pts, turn passes). Toggle *Huruf Terakhir* vs *Suku Kata Terakhir* (`getLastSyllable`). Per-player timer: `12s` (`SD`) / `8s` (`SMP`). Uses `ClueMicBar` + `normalizeIdAffix` duplicate rejection + 1-tap `✕` Undo + host Sah/Tolak.
4. **`TebakGaya.tsx` (Charades):** 1 Actor peeks via `PrivacyHandoff` (if `actor.ageTier === 'SD'`, prioritize SD concrete cards; 1st Skip is free), acts silently with hold-to-peek button. Tap which guesser answered right (`+2` guesser, `+1` actor) or Skip (`0`).
5. **`Bunglon.tsx` (The Chameleon 3P):** Shared **`4×4` (16-word)** grid (using SD-friendly decks when an SD player is present). 2 Warga see secret word; 1 Bunglon sees `"KAMU BUNGLON!"`.
   - **Mandatory 3P Invariants:** (a) Bunglon NEVER speaks 1st (`speakerOrder[0] !== chameleonId`), (b) secret vote (no self-vote), (c) **on `1-1-1` vote tie**: trigger **1× Sudden-Death Re-Clue (15s)** + 1 re-vote; if still `1-1-1`, declare `TIDAK TERTUDUH` (Bunglon escapes with reduced `+1` pt, Warga `0`), (d) if Bunglon is caught (`2-1-0`), Bunglon gets **2 grid taps**—and if `bunglon.ageTier === 'SD'`, auto-eliminate **4 wrong decoy tiles after Miss #1** (balancing hit probability to `14.77%` vs `12.50%` SMP). Scoring: Full escape `+2`; Caught & right `+1`; Caught & miss = Warga `+2` each.
6. **`WavelengthCoop.tsx` (Wavelength Co-op 3P):** Strictly Co-op (1 Psychic + 2 Guessers, 6 rounds = 2 Psychic turns each). Inline SVG 180° semicircle (`viewBox="0 0 320 180"`, `cx=160, cy=165`, `touch-action: none`, `setPointerCapture`, `atan2` drag + `<` `>` nudge buttons). 5 wedges `2-3-4-3-2`, width `W = 9°` (SD/ALL) or `7.5°` (SMP), boundary favors higher score, target clamped `[10°, 170°]`.
7. **`JustOneCoop.tsx` (Just One Co-op 3P):** Strictly Co-op (6 rounds). Official 3P rule: each of the 2 Clue-Givers enters **2 single-word clues** (`4` total) via `PrivacyHandoff` (reject self-duplicates; allow Indonesian hyphenated reduplications like `kupu-kupu` as 1 word; optional Mic dictation). Mandatory **Clue Review** screen auto-flags duplicates/root leaks via `normalizeIdAffix` + manual toggle-cancel. If **all 4 clues cancel**, show comedic notice and auto-pass/redraw (no penalty, max 2 consecutive redraws). **Verbal Guess + Jury Buttons** (`BENAR / SALAH / LEWATI`) by default so SD kids don't struggle with spelling.
8. **`TebakGambarTipuan.tsx` (Drawful 3P):**
   - **Hardened Canvas:** Cap `dpr = Math.min(window.devicePixelRatio || 1, 2)`, map via `getBoundingClientRect()`, `touch-action: none`, `setPointerCapture`, `quadraticCurveTo()` stroke smoothing, store vector strokes (`Point[][]`) and replay on `ResizeObserver` so rotation NEVER wipes art! Fill `#FFFFFF` background and export compressed `image/jpeg` (`0.7`) fallback (since iOS Safari does NOT support `image/webp` in `toDataURL()`).
   - **3P Decoy & Collision Rules:** 2 non-artists each type 1 fake title (`+10s` for `SD` players). If fake matches real answer → reject with `+10s` re-prompt. **If both non-artists write identical fake titles → merge into `SHARED_LIE` (`ownerIds: [B, C]`) and pull a 2nd unused system decoy** so voting ALWAYS shows **4 distinct shuffled options**. Block Artist from voting & disable self-vote. Scoring: Real answer = Voter `+2`, Artist `+1`; Fooled rival = Fake author(s) `+1`; System decoy = `0`.

## 8. Zero-Dependency Vite PWA Contract (`public/sw.js`, Phase 5B)

- **Vite Config:** Set `base: './'` in `vite.config.ts`.
- **Registration (`src/main.tsx`):** Strictly gate behind `if (import.meta.env.PROD && 'serviceWorker' in navigator)` using `${import.meta.env.BASE_URL}sw.js` (never register in dev/preview iframes).
- **Runtime Caching Strategy (NEVER hardcode unhashed `/assets/index.js`):**
  - `install`: `self.skipWaiting()` + precache only stable `public/` shell (`./`, `./index.html`, `./manifest.webmanifest`).
  - `activate`: delete old cache versions + `self.clients.claim()`.
  - `fetch` (same-origin `GET` only): **Network-First** (with cached `index.html` fallback) for `req.mode === 'navigate'`; **Cache-First** for Vite hashed `/assets/*` bundles (`res.ok && res.type === 'basic'`); **Stale-While-Revalidate** for manifest/icons.
