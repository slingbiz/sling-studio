import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';

export const menu = new Hono();

menu.post('/create-post', async (c) => {
  try {
    const { postId } = await createPost();
    return c.json<UiResponse>({
      showToast: 'Post created!',
      navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${postId}`,
    });
  } catch (err) {
    console.error('create-post failed', err);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
