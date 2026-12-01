// Server-only. Never import this from src/client, or the answers ship to the browser.
import data from './movies.json';

export type Movie = {
  title: string;
  year: number;
  genre: string;
  clue: string;
};

export const MOVIES: readonly Movie[] = data as Movie[];
