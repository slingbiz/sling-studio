import { redis } from '@devvit/web/server';
import {
  RULES,
  scoreFor,
  type GuessOutcome,
  type PuzzleView,
  type Stats,
  type Status,
} from '../../shared/api';
import {
  buildMask,
  isCorrect,
  letterPositions,
  MOVIES,
  normalizeLetter,
  shuffled,
} from './puzzle';

type Round = {
  movieIndex: number;
  startedAt: number;
  order: number[];
  manualReveals: number;
  wrongGuesses: number;
  lettersTried: string[];
  letterHits: number[];
  status: Exclude<Status, 'new'>;
  endedAt?: number;
  shared?: boolean;
  counted?: boolean;
};

// ─── Redis helpers ────────────────────────────────────────────────────────────

const roundKey = (uid: string) => `round:${uid}`;
const seenKey = (uid: string) => `seen:${uid}`;
const statsKey = (uid: string) => `stats:${uid}`;

const loadRound = async (uid: string): Promise<Round | null> => {
  const raw = await redis.get(roundKey(uid));
  return raw ? (JSON.parse(raw) as Round) : null;
};
const saveRound = (uid: string, r: Round) =>
  redis.set(roundKey(uid), JSON.stringify(r));

const loadSeen = async (uid: string): Promise<number[]> => {
  const raw = await redis.get(seenKey(uid));
  return raw ? (JSON.parse(raw) as number[]) : [];
};
const saveSeen = (uid: string, seen: number[]) =>
  redis.set(seenKey(uid), JSON.stringify(seen));

const loadStats = async (uid: string): Promise<Stats> => {
  const raw = await redis.get(statsKey(uid));
  return raw ? (JSON.parse(raw) as Stats) : { totalScore: 0, played: 0, solved: 0 };
};
const saveStats = (uid: string, stats: Stats) =>
  redis.set(statsKey(uid), JSON.stringify(stats));

// ─── Core game logic ──────────────────────────────────────────────────────────

/**
 * Full set of revealed positions. Starts from letterHits (letter guesses),
 * then walks order skipping already-revealed positions until timed+button
 * slots are consumed. Frozen at endedAt once the round is over.
 */
const revealedSet = (r: Round, now: number): Set<number> => {
  const t = r.endedAt ?? now;
  const extra =
    Math.floor((t - r.startedAt) / RULES.revealEveryMs) + r.manualReveals;
  const set = new Set<number>(r.letterHits);
  let added = 0;
  for (const pos of r.order) {
    if (added >= extra) break;
    if (!set.has(pos)) {
      set.add(pos);
      added++;
    }
  }
  return set;
};

const finish = (r: Round, status: 'won' | 'lost', now: number) => {
  r.status = status;
  r.endedAt = now;
};

const settle = (r: Round, now: number): boolean => {
  if (r.status !== 'playing') return false;
  if (revealedSet(r, now).size < r.order.length) return false;
  finish(r, 'lost', now);
  return true;
};

export const scoreOf = (r: Round, now: number): number => {
  if (r.status === 'lost') return 0;
  const elapsed = (r.endedAt ?? now) - r.startedAt;
  return scoreFor(elapsed, revealedSet(r, now).size, r.wrongGuesses);
};

export const shareText = (r: Round): string => {
  const now = Date.now();
  const secs = Math.round(((r.endedAt ?? now) - r.startedAt) / 1000);
  const outcome = r.status === 'won' ? `✅ Solved in ${secs}s` : '❌ Stumped';
  const revealed = revealedSet(r, now).size;
  return `🎬 Guess the Movie | Score: ${scoreOf(r, now)}/${RULES.startScore} | Letters Revealed: ${revealed}/${r.order.length} | ${outcome}`;
};

/** Credit stats exactly once per finished round (guarded by counted flag). */
const creditIfDone = async (uid: string, r: Round): Promise<void> => {
  if (r.status === 'playing' || r.counted) return;
  r.counted = true;
  const stats = await loadStats(uid);
  stats.played += 1;
  if (r.status === 'won') {
    stats.solved += 1;
    stats.totalScore += scoreOf(r, Date.now());
  }
  await Promise.all([saveRound(uid, r), saveStats(uid, stats)]);
};

export const viewFor = (
  r: Round | null,
  stats: Stats,
  username: string | null
): PuzzleView => {
  if (!r) {
    return {
      year: 0,
      genre: '',
      clue: '',
      mask: [],
      totalLetters: 0,
      revealed: 0,
      wrongGuesses: 0,
      lettersTried: [],
      status: 'new',
      elapsedMs: 0,
      nextRevealInMs: null,
      score: RULES.startScore,
      title: null,
      shared: false,
      username,
      stats,
    };
  }

  const now = Date.now();
  const movie = MOVIES[r.movieIndex]!;
  const positions = letterPositions(movie.title);
  const revSet = revealedSet(r, now);
  const over = r.status === 'won' || r.status === 'lost';
  const mask = over ? [...movie.title] : buildMask(movie.title, revSet);
  const elapsedMs = (r.endedAt ?? now) - r.startedAt;

  return {
    year: movie.year,
    genre: movie.genre,
    clue: movie.clue,
    mask,
    totalLetters: positions.length,
    revealed: revSet.size,
    wrongGuesses: r.wrongGuesses,
    lettersTried: r.lettersTried,
    status: r.status,
    elapsedMs,
    nextRevealInMs:
      r.status === 'playing'
        ? RULES.revealEveryMs - (elapsedMs % RULES.revealEveryMs)
        : null,
    score: scoreOf(r, now),
    title: over ? movie.title : null,
    shared: r.shared ?? false,
    username,
    stats,
  };
};

// ─── Exported API-layer functions ─────────────────────────────────────────────

const pickNext = async (uid: string): Promise<number> => {
  let seen = await loadSeen(uid);
  if (seen.length >= MOVIES.length) seen = [];
  const seenSet = new Set(seen);
  const unseen = Array.from({ length: MOVIES.length }, (_, i) => i).filter(
    (i) => !seenSet.has(i)
  );
  const idx = unseen[Math.floor(Math.random() * unseen.length)]!;
  seen.push(idx);
  await saveSeen(uid, seen);
  return idx;
};

export const getView = async (
  userId: string | undefined,
  username: string | null
): Promise<PuzzleView> => {
  if (!userId) return viewFor(null, { totalScore: 0, played: 0, solved: 0 }, null);
  const [r, stats] = await Promise.all([loadRound(userId), loadStats(userId)]);
  if (r && settle(r, Date.now())) {
    await creditIfDone(userId, r);
    if (!r.counted) await saveRound(userId, r);
  }
  return viewFor(r ?? null, stats, username);
};

export const startNext = async (
  userId: string,
  username: string | null
): Promise<PuzzleView> => {
  const existing = await loadRound(userId);
  if (existing?.status === 'playing') {
    const stats = await loadStats(userId);
    return viewFor(existing, stats, username);
  }
  if (existing) await creditIfDone(userId, existing);
  const movieIndex = await pickNext(userId);
  const movie = MOVIES[movieIndex]!;
  const r: Round = {
    movieIndex,
    startedAt: Date.now(),
    order: shuffled(letterPositions(movie.title)),
    manualReveals: 0,
    wrongGuesses: 0,
    lettersTried: [],
    letterHits: [],
    status: 'playing',
  };
  await saveRound(userId, r);
  const stats = await loadStats(userId);
  return viewFor(r, stats, username);
};

export const revealLetter = async (
  userId: string,
  username: string | null
): Promise<PuzzleView> => {
  const r = await loadRound(userId);
  if (!r) throw new Error('No round in progress');
  settle(r, Date.now());
  if (r.status === 'playing') {
    r.manualReveals += 1;
    settle(r, Date.now());
  }
  await creditIfDone(userId, r);
  if (!r.counted) await saveRound(userId, r); // save manualReveals if game still going
  const stats = await loadStats(userId);
  return viewFor(r, stats, username);
};

export const submitGuess = async (
  userId: string,
  username: string | null,
  guess: string
): Promise<{ outcome: GuessOutcome; hits: number[]; view: PuzzleView }> => {
  const r = await loadRound(userId);
  if (!r) throw new Error('No round in progress');
  settle(r, Date.now());

  let outcome: GuessOutcome = 'wrong';
  let hits: number[] = [];

  if (r.status === 'playing') {
    const letter = normalizeLetter(guess);
    if (letter !== null) {
      if (r.lettersTried.includes(letter)) {
        outcome = 'letter-repeat';
      } else {
        r.lettersTried.push(letter);
        const now = Date.now();
        const movie = MOVIES[r.movieIndex]!;
        const title = [...movie.title];
        const revSet = revealedSet(r, now);
        hits = letterPositions(movie.title).filter(
          (pos) => normalizeLetter(title[pos]!) === letter && !revSet.has(pos)
        );
        if (hits.length === 0) {
          outcome = 'letter-miss';
          r.wrongGuesses += 1;
        } else {
          outcome = 'letter-hit';
          r.letterHits.push(...hits);
        }
        settle(r, now);
      }
    } else {
      const correct = isCorrect(guess, MOVIES[r.movieIndex]!.title);
      if (correct) {
        outcome = 'correct';
        finish(r, 'won', Date.now());
      } else {
        outcome = 'wrong';
        r.wrongGuesses += 1;
      }
    }
  }

  await creditIfDone(userId, r);
  if (!r.counted) await saveRound(userId, r);
  const stats = await loadStats(userId);
  return { outcome, hits, view: viewFor(r, stats, username) };
};

export const claimShare = async (userId: string): Promise<Round | null> => {
  const r = await loadRound(userId);
  if (!r || r.status === 'playing' || r.shared) return null;
  r.shared = true;
  await saveRound(userId, r);
  return r;
};

export const unclaimShare = async (userId: string): Promise<void> => {
  const r = await loadRound(userId);
  if (!r) return;
  r.shared = false;
  await saveRound(userId, r);
};
