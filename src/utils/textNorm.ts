import type { AgeTier } from '../types/game';

/** 20 concrete Indonesian letters for SD (excludes Q, X, V, Z, F, Y). */
export const LETTER_POOL_SD: readonly string[] = [
  'A', 'B', 'C', 'D', 'E', 'G', 'H', 'I', 'J', 'K',
  'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'W',
];

/** 22 Indonesian letters for SMP (excludes Q, X, V, Z). */
export const LETTER_POOL_SMP: readonly string[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K',
  'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'W', 'Y',
];

export function getLetterPool(ageTier: AgeTier): readonly string[] {
  return ageTier === 'SD' ? LETTER_POOL_SD : LETTER_POOL_SMP;
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Unbiased Fisher-Yates derangement: retries up to 25 times until result !== original
 * (with a deterministic 1-character rotation fallback).
 */
export function scrambleWord(word: string): string {
  const upper = word.toUpperCase();
  const chars = Array.from(upper);
  const nonSpaceUnique = new Set(chars.filter((c) => c !== ' '));
  if (chars.length <= 1 || nonSpaceUnique.size <= 1) return upper;

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const shuffled = [...chars];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    const candidate = shuffled.join('');
    if (candidate !== upper) return candidate;
  }

  // Fallback 1-char rotation preserving spaces
  const nonSpaceIndices = chars
    .map((c, idx) => (c !== ' ' ? idx : -1))
    .filter((idx) => idx >= 0);
  const fallback = [...chars];
  const lastIdx = nonSpaceIndices[nonSpaceIndices.length - 1];
  const lastChar = chars[lastIdx];
  for (let k = nonSpaceIndices.length - 1; k > 0; k -= 1) {
    fallback[nonSpaceIndices[k]] = chars[nonSpaceIndices[k - 1]];
  }
  fallback[nonSpaceIndices[0]] = lastChar;
  return fallback.join('');
}

/**
 * Smart Hint: reveals index 0 first, then unrevealed non-space indices,
 * strictly capped at Math.floor(word.length / 2).
 */
export function getNextSmartHintIndex(word: string, revealedIndices: readonly number[]): number | null {
  const cap = Math.floor(word.length / 2);
  if (cap <= 0 || revealedIndices.length >= cap) return null;

  const revealedSet = new Set(revealedIndices);
  if (word[0] && word[0] !== ' ' && !revealedSet.has(0)) {
    return 0;
  }

  for (let i = 1; i < word.length; i += 1) {
    if (word[i] !== ' ' && !revealedSet.has(i)) {
      return i;
    }
  }
  return null;
}

/**
 * Indonesian Affix Normalizer:
 * Lowercases, strips punctuation, removes at most 1 prefix (me, pe, ber, ter, di)
 * and 1 suffix (kan, an, i) ONLY if remaining root length >= 3.
 */
export function normalizeIdAffix(input: string): string {
  let clean = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, ' ');

  if (!clean) return '';

  // Single-word check for hyphenated reduplications (e.g., kupu-kupu -> kupukupu)
  const compact = clean.replace(/-/g, '');
  if (clean.includes(' ')) {
    return clean.replace(/\s+/g, '');
  }

  let root = compact;
  const prefixes = ['ber', 'ter', 'me', 'pe', 'di'];
  for (const prefix of prefixes) {
    if (root.startsWith(prefix) && root.length - prefix.length >= 3) {
      root = root.slice(prefix.length);
      break;
    }
  }

  const suffixes = ['kan', 'an', 'i'];
  for (const suffix of suffixes) {
    if (root.endsWith(suffix) && root.length - suffix.length >= 3) {
      root = root.slice(0, root.length - suffix.length);
      break;
    }
  }

  return root;
}

export function isSingleIndonesianWord(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  if (/\s/.test(trimmed)) return false;
  return /^[a-zA-Z]+(?:-[a-zA-Z]+)*$/.test(trimmed);
}

interface SyllToken {
  text: string;
  kind: 'C' | 'V';
}

const VOWELS = new Set(['a', 'i', 'u', 'e', 'o']);
const DIGRAPHS = new Set(['ng', 'ny', 'sy', 'kh']);
const FINAL_DIPHTHONGS = new Set(['ai', 'au', 'ei', 'oi']);

/**
 * PUEBI Indonesian Last-Syllable Extractor for SambungKata:
 * - Atomic digraphs (ng, ny, sy, kh) treated as a single C token
 * - Word-final diphthongs (ai, au, ei, oi) treated as a single V token
 *   while mid-word ai/au (e.g., "main") splits as hiatus (ma-in -> "in")
 * - Between last two vowel tokens (prevV, lastV):
 *   gap === 0 -> split at lastV (bu-ah -> "ah")
 *   gap === 1 -> split at lastV - 1 (ma-kan -> "kan", ku-cing -> "cing", se-pe-da -> "da")
 *   gap >= 2  -> split at prevV + 2 (pan-tai -> "tai", an-jing -> "jing", ul-tra -> "tra")
 */
export function getLastSyllable(rawWord: string): string {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return '';

  const tokens: SyllToken[] = [];
  let i = 0;
  while (i < word.length) {
    const pair = word.slice(i, i + 2);
    if (pair.length === 2 && DIGRAPHS.has(pair)) {
      tokens.push({ text: pair, kind: 'C' });
      i += 2;
      continue;
    }
    if (pair.length === 2 && i + 2 === word.length && FINAL_DIPHTHONGS.has(pair)) {
      tokens.push({ text: pair, kind: 'V' });
      i += 2;
      continue;
    }
    const ch = word[i];
    tokens.push({ text: ch, kind: VOWELS.has(ch) ? 'V' : 'C' });
    i += 1;
  }

  const vowelPositions: number[] = [];
  tokens.forEach((t, idx) => {
    if (t.kind === 'V') vowelPositions.push(idx);
  });

  if (vowelPositions.length <= 1) {
    return word;
  }

  const prevV = vowelPositions[vowelPositions.length - 2];
  const lastV = vowelPositions[vowelPositions.length - 1];
  const gap = lastV - prevV - 1;

  let splitAt: number;
  if (gap === 0) {
    splitAt = lastV;
  } else if (gap === 1) {
    splitAt = lastV - 1;
  } else {
    splitAt = prevV + 2;
  }

  return tokens
    .slice(splitAt)
    .map((t) => t.text)
    .join('');
}
