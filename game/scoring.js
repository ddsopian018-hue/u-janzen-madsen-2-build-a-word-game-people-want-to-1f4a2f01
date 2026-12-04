// scoring.js — the climb rules: what a word is worth, and what each floor demands.
//
// Word Tower is a climb, not a spelling test with one trick. Every word you spell climbs
// the tower: +1 floor, +1 more when the word is 6 letters or longer. Points come from the
// letters themselves (rare letters pay more, the Scrabble way), multiplied by your streak
// (up to ×5), plus 10 points for every floor you stand on. Four floors carry a twist — a
// condition the word must meet before it climbs — and the summit triples the word's points.
// Gems are the economy: long words earn them, Shuffle / Peek / +10s spend them.

/** Shortest word that can climb. */
export const MIN_WORD_LENGTH = 3;

/** The tower has this many floors; reaching the top is the win. */
export const MAX_FLOORS = 12;

/** A word of this length or more climbs an extra floor and earns a gem. */
export const LONG_WORD_LENGTH = 6;

/** A word of this length or more earns two gems instead of one. */
export const GEM_BONUS_LENGTH = 8;

/** How many hearts a bad word costs; at zero the climb ends. */
export const MAX_HEARTS = 3;

/** Streak multiplier caps here: five good words in a row pays ×5. */
export const MAX_STREAK = 5;

/** Letter values: common letters pay 1, rare letters pay up to 10. */
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

/** Gem prices for the three lifelines. */
export const GEM_COSTS = { shuffle: 1, peek: 2, time: 3 };

/** A floor's twist: the condition a word must meet to climb from that floor. */
export const FLOOR_TWISTS = {
  3: {
    id: 'vowel-lock',
    name: 'VOWEL LOCK',
    hint: 'Floor 3 wants a word with at least 2 vowels.',
    check: (word) => (word.match(/[AEIOU]/g) ?? []).length >= 2,
    fail: 'Vowel Lock needs 2+ vowels — try a word with more A, E, I, O or U.',
  },
  6: {
    id: 'double-up',
    name: 'DOUBLE UP',
    hint: 'Floor 6 wants a word with a doubled letter (LL, EE, OO…).',
    check: (word) => /(.)\1/.test(word),
    fail: 'Double Up needs a doubled letter — LL, EE, SS or OO inside the word.',
  },
  9: {
    id: 'boss-word',
    name: 'BOSS WORD',
    hint: 'Floor 9 is a boss: only a word of 6+ letters climbs past it.',
    check: (word) => word.length >= 6,
    fail: 'The boss floor only accepts words of 6 letters or more.',
  },
  12: {
    id: 'summit',
    name: 'SUMMIT',
    hint: 'The summit takes a word of 5+ letters — and triples its points.',
    check: (word) => word.length >= 5,
    fail: 'The summit needs a word of 5 letters or more.',
  },
};

/** The twist on this floor, if it has one. */
export function twistForFloor(floor) {
  return FLOOR_TWISTS[floor] ?? null;
}

/** The word the tray spells, with wild tiles shown as ✦. */
export function trayWord(tiles) {
  return tiles.map((tile) => (tile.wild ? '✦' : tile.letter)).join('');
}

/** Base points of a word: the sum of its letter values (a wild tile is worth 2). */
export function letterPoints(word, tiles) {
  let points = 0;
  for (let i = 0; i < word.length; i += 1) {
    points += tiles && tiles[i] && tiles[i].wild ? 2 : (LETTER_VALUES[word[i]] ?? 1);
  }
  return points;
}

/**
 * Points for a word spelled on this floor at this streak: letter values × streak,
 * plus 10 per floor climbed to, tripled on the summit floor. A 7-letter word on floor 9
 * at streak ×3 is worth (letters ≈ 12) × 3 + 90 = about 126. In Blitz the floor keeps
 * rising past 12, so the +10-per-floor term keeps paying as the climb goes endless.
 */
export function scoreFor(word, tiles, floor, streak) {
  const mult = Math.max(1, Math.min(MAX_STREAK, streak));
  const base = letterPoints(word, tiles) * mult + 10 * floor;
  return floor === MAX_FLOORS ? base * 3 : base;
}

/** Floors climbed by a word: 1, or 2 when the word is 6 letters or longer. */
export function climbFor(wordLength) {
  return wordLength >= LONG_WORD_LENGTH ? 2 : 1;
}

/** Gems earned by a word: 0 under 6 letters, 1 at 6–7, 2 at 8 or more. */
export function gemsFor(wordLength) {
  if (wordLength >= GEM_BONUS_LENGTH) return 2;
  if (wordLength >= LONG_WORD_LENGTH) return 1;
  return 0;
}

/** Rack size for a floor in Climb/Daily mode: the pool shrinks as you climb. */
export function rackSizeForFloor(floor) {
  return Math.max(6, 11 - floor);
}

/** Rack size for Blitz mode: a steady 9-letter rack, refreshed after every word. */
export const BLITZ_RACK_SIZE = 9;

/** The next streak after a scored word: one more, capped at ×5. */
export function nextStreak(streak) {
  return Math.min(MAX_STREAK, streak + 1);
}
