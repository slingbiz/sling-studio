// Types and rules shared by client and server. No answers in here.

export const RULES = {
  startScore: 1000,
  revealEveryMs: 8000,
  perSecond: 2, // points lost per second elapsed
  perLetter: 30, // points lost per letter revealed
  perWrongGuess: 50,
} as const;

export const scoreFor = (
  elapsedMs: number,
  revealed: number,
  wrongGuesses: number
) =>
  Math.max(
    0,
    Math.round(
      RULES.startScore -
        Math.floor(elapsedMs / 1000) * RULES.perSecond -
        revealed * RULES.perLetter -
        wrongGuesses * RULES.perWrongGuess
    )
  );

export type Status = 'new' | 'playing' | 'won' | 'lost';

export type Stats = { totalScore: number; played: number; solved: number };

export type PuzzleView = {
  year: number;
  genre: string;
  clue: string;
  /** One entry per title character: a revealed char, or null if still hidden. */
  mask: (string | null)[];
  totalLetters: number;
  revealed: number;
  wrongGuesses: number;
  lettersTried: string[];
  status: Status;
  elapsedMs: number;
  nextRevealInMs: number | null;
  score: number;
  /** Only sent once the game is over. */
  title: string | null;
  shared: boolean;
  username: string | null;
  stats: Stats;
};

export type GuessOutcome =
  | 'correct'
  | 'wrong'
  | 'letter-hit'
  | 'letter-miss'
  | 'letter-repeat';

export type GuessRequest = { guess: string };
export type GuessResponse = { outcome: GuessOutcome; hits: number[]; view: PuzzleView };
export type ShareRequest = { asUser: boolean };
export type ShareResponse = { commentId: string };
export type ErrorResponse = { error: string };
