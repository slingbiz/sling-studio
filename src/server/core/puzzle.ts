import { MOVIES, type Movie } from '../data/movies';

export type { Movie };

const isLetter = (ch: string) => /[\p{L}\p{N}]/u.test(ch);

/** Indexes of maskable characters (letters/digits) in the title. */
export const letterPositions = (title: string) =>
  [...title].flatMap((ch, i) => (isLetter(ch) ? [i] : []));

export const buildMask = (title: string, revealedPositions: Set<number>) =>
  [...title].map((ch, i) =>
    !isLetter(ch) || revealedPositions.has(i) ? ch : null
  );

/** Trim, lowercase, NFD-normalize; return the char if it's exactly one letter/digit, else null. */
export const normalizeLetter = (s: string): string | null => {
  const ch = s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  return /^[\p{L}\p{N}]$/u.test(ch) ? ch : null;
};

/** Lowercase, strip accents/punctuation, treat "&" as "and", ignore a leading "the". */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '')
    .replace(/ /g, '');

export const isCorrect = (guess: string, title: string) => {
  const g = normalize(guess);
  return g.length > 0 && g === normalize(title);
};

/** Fisher-Yates; the order is stored server-side per player. */
export const shuffled = <T>(items: readonly T[]) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

export { MOVIES };
