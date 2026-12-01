#!/usr/bin/env node
// Validates src/server/data/movies.json against all game rules.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dir = dirname(fileURLToPath(import.meta.url));
const path = join(__dir, '../src/server/data/movies.json');
const MOVIES = JSON.parse(readFileSync(path, 'utf8'));

const ALLOWED_GENRES = new Set([
  'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Drama',
  'Fantasy', 'Horror', 'Romance', 'Sci-Fi', 'Thriller', 'Musical',
  'War', 'Western', 'Mystery', 'Family',
]);

const IGNORE = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'to', 'on', 'by']);

const normalize = (s) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();

const errors = [];

// 1. Minimum count
if (MOVIES.length < 1000)
  errors.push(`Count: only ${MOVIES.length} entries (need 1000+)`);
else
  console.log(`✓ Count: ${MOVIES.length} entries`);

// 2. No duplicates
const seen = new Map();
for (let i = 0; i < MOVIES.length; i++) {
  const key = normalize(MOVIES[i].title);
  if (seen.has(key))
    errors.push(`[${i + 1}] Duplicate of [${seen.get(key) + 1}]: "${MOVIES[i].title}"`);
  else
    seen.set(key, i);
}

// 3. Field checks
for (let i = 0; i < MOVIES.length; i++) {
  const m = MOVIES[i];
  const tag = `[${i + 1}] "${m.title}"`;

  if (!m.title || typeof m.title !== 'string' || !m.title.trim())
    errors.push(`${tag}: empty title`);
  if (!m.clue || typeof m.clue !== 'string' || !m.clue.trim())
    errors.push(`${tag}: empty clue`);
  if (typeof m.year !== 'number' || m.year < 1920 || m.year > 2026)
    errors.push(`${tag}: year ${m.year} out of range`);
  if (!ALLOWED_GENRES.has(m.genre))
    errors.push(`${tag}: invalid genre "${m.genre}"`);
  if (m.clue && m.clue.length > 120)
    errors.push(`${tag}: clue too long (${m.clue.length} chars)`);

  // Title letter count
  const letterCount = (m.title ?? '').replace(/[^a-zA-Z]/g, '').length;
  if (letterCount > 30)
    errors.push(`${tag}: ${letterCount} letters in title (max 30)`);

  // Clue must not contain title words > 3 letters
  if (m.title && m.clue) {
    const titleWords = normalize(m.title)
      .split(' ')
      .filter((w) => w.length > 3 && !IGNORE.has(w));
    const clueWords = new Set(normalize(m.clue).split(' '));
    for (const w of titleWords) {
      if (clueWords.has(w))
        errors.push(`${tag}: clue contains title word "${w}"`);
    }
  }
}

if (errors.length === 0) {
  console.log(`✅ All ${MOVIES.length} movies pass all checks.`);
} else {
  console.error(`\n❌ ${errors.length} error(s):`);
  errors.slice(0, 50).forEach((e) => console.error('  ' + e));
  if (errors.length > 50) console.error(`  … and ${errors.length - 50} more`);
  process.exit(1);
}
