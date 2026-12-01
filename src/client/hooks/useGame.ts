import { useCallback, useEffect, useState } from 'react';
import { showToast } from '@devvit/web/client';
import {
  RULES,
  scoreFor,
  type GuessOutcome,
  type GuessResponse,
  type PuzzleView,
} from '../../shared/api';
import { call } from '../api';

const errorText = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong';

export const useGame = () => {
  const [view, setView] = useState<PuzzleView | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  const apply = useCallback((v: PuzzleView) => {
    setView(v);
    setFetchedAt(Date.now());
  }, []);

  const refresh = useCallback(() => {
    call<PuzzleView>('state')
      .then(apply)
      .catch((e) => showToast(errorText(e)));
  }, [apply]);

  useEffect(refresh, [refresh]);

  const playing = view?.status === 'playing';

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (!playing || view.nextRevealInMs === null) return;
    const id = setTimeout(refresh, view.nextRevealInMs + 100);
    return () => clearTimeout(id);
  }, [playing, view, refresh]);

  const run = useCallback(
    async <T>(fn: () => Promise<T>) => {
      if (busy) return undefined;
      setBusy(true);
      try {
        return await fn();
      } catch (e) {
        showToast(errorText(e));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  const next = () => run(async () => apply(await call<PuzzleView>('next', {})));
  const reveal = () => run(async () => apply(await call<PuzzleView>('reveal', {})));

  const guess = (text: string): Promise<GuessOutcome | undefined> =>
    run(async () => {
      const res = await call<GuessResponse>('guess', { guess: text });
      apply(res.view);
      if (res.view.status === 'playing') {
        const letter = text.trim().toUpperCase();
        if (res.outcome === 'wrong') {
          showToast(`Nope! −${RULES.perWrongGuess}`);
        } else if (res.outcome === 'letter-hit') {
          if (res.hits.length === 0) {
            showToast(`${letter} is already showing`);
          } else {
            showToast(
              `${res.hits.length} × ${letter}! −${res.hits.length * RULES.perLetter}`
            );
          }
        } else if (res.outcome === 'letter-miss') {
          showToast(`No ${letter} in this title. −${RULES.perWrongGuess}`);
        } else if (res.outcome === 'letter-repeat') {
          showToast(`You already tried ${letter}`);
        }
      }
      return res.outcome;
    }) as Promise<GuessOutcome | undefined>;

  const markShared = () => setView((v) => v && { ...v, shared: true });

  const elapsedMs = view
    ? view.elapsedMs + (playing ? Math.max(0, now - fetchedAt) : 0)
    : 0;
  const liveScore =
    view && playing
      ? scoreFor(elapsedMs, view.revealed, view.wrongGuesses)
      : (view?.score ?? 0);

  return { view, busy, elapsedMs, liveScore, next, reveal, guess, markShared } as const;
};
