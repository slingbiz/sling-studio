import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  const post = await reddit.submitCustomPost({
    title: '🎬 Guess the Movie: how fast can you get it?',
    postData: {},
    textFallback: {
      text: 'Open in the Reddit app to play Guess the Movie.',
    },
  });
  return { postId: post.id };
};
