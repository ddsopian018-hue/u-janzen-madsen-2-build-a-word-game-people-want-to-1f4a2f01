// letters.js — the letter rack: what letters get dealt, and how the pool shrinks.
//
// A climb deals a rack of letters from a weighted bag (common letters come up more often).
// In Climb and Daily mode the rack shrinks a tile every floor — 10 letters at the foot of
// the tower, 6 near the summit — so the higher you climb, the fewer letters you have to
// spell with. After every word the rack refills to its floor's size. One tile in fourteen
// is a gold ✦ wild tile that counts as any letter, the way out of a bad rack. Every deal
// is driven by a seeded random generator, so the same seed always deals the same rack:
// screenshots taken with ?seed=N are reproducible, and Daily mode is the same rack for
// everyone who plays that day.

/** A tiny seeded generator (mulberry32): the same seed always gives the same stream. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Letter weights: how often each letter appears when a tile is drawn. */
const LETTER_WEIGHTS = {
  A: 9, E: 12, I: 9, O: 8, U: 4,
  B: 2, C: 3, D: 4, F: 2, G: 3, H: 3, J: 1, K: 2, L: 5, M: 3,
  N: 6, P: 3, Q: 1, R: 6, S: 6, T: 7, V: 2, W: 2, X: 1, Y: 3, Z: 1,
};

const LETTER_BAG = [];
for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
  for (let i = 0; i < weight; i += 1) LETTER_BAG.push(letter);
}

/** One tile in fourteen is wild: the gold star tile that counts as any letter. */
export const WILD_CHANCE = 1 / 14;

let tileCounter = 0;
function nextTileId() {
  tileCounter += 1;
  return tileCounter;
}

/** A tile: a letter, or a wild tile (letter is null, wild is true). */
export function drawTile(random) {
  if (random() < WILD_CHANCE) return { id: nextTileId(), letter: null, wild: true };
  const letter = LETTER_BAG[Math.floor(random() * LETTER_BAG.length)];
  return { id: nextTileId(), letter, wild: false };
}

/** Deal a fresh rack of this many tiles. The size comes from rackSizeForFloor: the rack
 *  shrinks a tile every floor in Climb/Daily mode, so the deal itself is the difficulty. */
export function dealRack(random, size) {
  const tiles = [];
  for (let i = 0; i < size; i += 1) tiles.push(drawTile(random));
  return tiles;
}

/** Refill the rack to its size after tiles were taken, keeping the tiles still on it. */
export function refillRack(rack, random, size) {
  while (rack.length < size) rack.push(drawTile(random));
  return rack;
}

/** Shuffle the rack's tiles in place (the Shuffle lifeline re-deals a fresh rack instead). */
export function shuffleRack(rack, random) {
  for (let i = rack.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [rack[i], rack[j]] = [rack[j], rack[i]];
  }
  return rack;
}
