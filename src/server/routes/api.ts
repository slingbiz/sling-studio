import { Hono, type Context } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  ErrorResponse,
  GuessRequest,
  GuessResponse,
  PuzzleView,
  ShareRequest,
  ShareResponse,
} from '../../shared/api';
import {
  claimShare,
  getView,
  revealLetter,
  shareText,
  startNext,
  submitGuess,
  unclaimShare,
} from '../core/game';

export const api = new Hono();

const fail = (c: Context, error: string, status: 400 | 401 = 400) =>
  c.json<ErrorResponse>({ error }, status);

const user = () => {
  const { userId, username } = context;
  return userId && username ? { userId, username } : null;
};

api.get('/state', async (c) => {
  const u = user();
  return c.json<PuzzleView>(await getView(u?.userId, u?.username ?? null));
});

api.post('/next', async (c) => {
  const u = user();
  if (!u) return fail(c, 'Log in to play', 401);
  return c.json<PuzzleView>(await startNext(u.userId, u.username));
});

api.post('/reveal', async (c) => {
  const u = user();
  if (!u) return fail(c, 'Log in to play', 401);
  try {
    return c.json<PuzzleView>(await revealLetter(u.userId, u.username));
  } catch (err) {
    return fail(c, err instanceof Error ? err.message : 'Reveal failed');
  }
});

api.post('/guess', async (c) => {
  const u = user();
  if (!u) return fail(c, 'Log in to play', 401);
  const { guess } = await c.req.json<GuessRequest>();
  if (typeof guess !== 'string' || !guess.trim() || guess.length > 100) {
    return fail(c, 'Invalid guess');
  }
  try {
    const result = await submitGuess(u.userId, u.username, guess);
    return c.json<GuessResponse>(result);
  } catch (err) {
    return fail(c, err instanceof Error ? err.message : 'Guess failed');
  }
});

api.post('/share', async (c) => {
  const u = user();
  const { postId } = context;
  if (!u || !postId) return fail(c, 'Log in to share', 401);
  const { asUser } = await c.req.json<ShareRequest>();

  const r = await claimShare(u.userId);
  if (!r) return fail(c, 'Already shared, or the game is not finished');

  const text = shareText(r);
  try {
    const comment = asUser
      ? await reddit.submitComment({ id: postId, text, runAs: 'USER' })
      : await reddit.submitComment({
          id: postId,
          text: `u/${u.username}: ${text}`,
        });
    return c.json<ShareResponse>({ commentId: comment.id });
  } catch (err) {
    console.error('share failed', err);
    await unclaimShare(u.userId);
    return fail(c, 'Could not post the comment');
  }
});
