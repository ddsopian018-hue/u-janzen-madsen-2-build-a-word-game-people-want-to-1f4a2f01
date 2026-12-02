// scoring.js — the mirror rule: what counts as a word, and what it is worth.
//
// There is no dictionary in Mirror Words, so validity is a property of the word itself: a word
// scores only when it reads the same forwards and backwards. A wild tile (✦) counts as any
// letter, so it always matches whatever its mirror partner needs — it is the joker that lets a
// near-miss become a mirror.
//
// Score = length² × combo. The combo is the count of palindromes in a row: the first mirror in
// a streak is worth ×1, the next ×2, then ×3, and so on. One bad submission breaks the streak
// and costs a strike, so the tension is always between banking a safe short mirror now and
// holding out for a long one while the clock runs.

/** Shortest word that can score. */
export const MIN_WORD_LENGTH = 3;

/** How many strikes end a round early. */
export const MAX_STRIKES = 3;

/**
 * Is this tray of tiles a mirror word? Tiles are compared from both ends; a wild tile
 * matches any letter, so a pair only fails when both tiles are real letters that differ.
 * A word shorter than MIN_WORD_LENGTH never scores, however mirror-shaped it is.
 */
export function isMirrorWord(tiles) {
  if (tiles.length < MIN_WORD_LENGTH) return false;
  let left = 0;
  let right = tiles.length - 1;
  while (left < right) {
    const a = tiles[left];
    const b = tiles[right];
    if (!a.wild && !b.wild && a.letter !== b.letter) return false;
    left += 1;
    right -= 1;
  }
  return true;
}

/** The word the tray spells, with wild tiles shown as ✦. */
export function trayWord(tiles) {
  return tiles.map((tile) => (tile.wild ? '✦' : tile.letter)).join('');
}

/**
 * Points for a mirror word of this length at this streak: length² times the streak count.
 * LEVEL (5 letters, streak 1) is 25; RACECAR (7 letters, streak 3) is 147.
 */
export function scoreFor(length, streak) {
  return length * length * Math.max(1, streak);
}

/** The next streak after a scored mirror: one more than the streak it was scored at. */
export function nextStreak(streak) {
  return streak + 1;
}
