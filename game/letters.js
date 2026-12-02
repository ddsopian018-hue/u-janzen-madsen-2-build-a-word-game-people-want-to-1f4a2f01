// letters.js — the tile conveyor: what letters get dealt, in what order, and the wild tile.
//
// A round deals from a small bag of weighted letters (common letters come up more often, and
// the letters that make short palindromes — vowels and the mirror-friendly consonants — are
// weighted a little higher so a good word is usually one or two tiles away). Every deal is driven
// by a seeded random generator, so the same seed always deals the same conveyor: screenshots
// taken with ?seed=N are reproducible, and a fresh round just picks a fresh seed.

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
  A: 9, E: 11, I: 8, O: 8, U: 5,
  B: 2, C: 3, D: 4, F: 2, G: 3, H: 3, J: 1, K: 2, L: 5, M: 4,
  N: 6, P: 3, Q: 1, R: 6, S: 6, T: 7, V: 2, W: 2, X: 1, Y: 3, Z: 1,
};

const LETTER_BAG = [];
for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
  for (let i = 0; i < weight; i += 1) LETTER_BAG.push(letter);
}

/** How many tiles the conveyor holds at once. */
export const CONVEYOR_SIZE = 9;

/** One tile in twelve is wild: the gold star tile that counts as any letter. */
export const WILD_CHANCE = 1 / 12;

/** A tile: a letter, or a wild tile (letter is null, wild is true). */
export function drawTile(random) {
  if (random() < WILD_CHANCE) return { id: nextTileId(), letter: null, wild: true };
  const letter = LETTER_BAG[Math.floor(random() * LETTER_BAG.length)];
  return { id: nextTileId(), letter, wild: false };
}

let tileCounter = 0;
function nextTileId() {
  tileCounter += 1;
  return tileCounter;
}

/** Deal a fresh conveyor of tiles. */
export function dealConveyor(random) {
  const tiles = [];
  for (let i = 0; i < CONVEYOR_SIZE; i += 1) tiles.push(drawTile(random));
  return tiles;
}

/** Refill the conveyor to full after tiles were taken, keeping the tiles still on it. */
export function refillConveyor(conveyor, random) {
  while (conveyor.length < CONVEYOR_SIZE) conveyor.push(drawTile(random));
  return conveyor;
}
