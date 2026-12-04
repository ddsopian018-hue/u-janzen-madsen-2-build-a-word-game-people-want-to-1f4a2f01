// shots.js — deterministic screenshot scenes: start, play and end, from a fixed seed.
//
// Each scene builds a real game state through the same state the live game uses and hands it
// to the same renderer, so a screenshot shows what a short game really looks like — the
// how-to-play screen with the modes and the feature inventory, a climb in progress on a
// twist floor with a half-built word and feedback, and the end of a climb with the summit
// reached. The scenes are fixed, not random: the same ?shot=…&seed=… always paints the
// same frame. Every number in the scenes is one the scoring rules really produce: CAT on
// floor 1 at streak ×1 is 15, STONE on floor 2 at ×2 is 30, TOWER on floor 3 at ×3 is 54,
// GARDEN on floor 4 at ×4 is 72 (and climbs two floors, earning a gem), LETTER on floor 6
// at ×5 is 90, PLANET on floor 8 at ×5 is 120, WINDOW on floor 10 at ×5 is 165, and
// FLOWER on the summit at ×5 is 540 — letter values × streak + 10 per floor, tripled.

import { MAX_HEARTS } from './scoring.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START } from './render.js';

/** One tile object, the same shape letters.js deals: a letter, or a wild tile. */
function tile(letter, wild = false) {
  return { id: tile._next = (tile._next ?? 1000) + 1, letter: wild ? null : letter, wild };
}

/**
 * The play scene's rack: exactly the letters to finish LETTER are on it (L, E, T, T, E,
 * R), plus a wild tile and spares — the tray below is spellable from this rack.
 */
function playRack() {
  return [
    tile('L'), tile('E'), tile('T'), tile('T'), tile('E'),
    tile('R'), tile(null, true), tile('A'), tile('S'), tile('N'),
  ];
}

/**
 * Stage the named scene and return the state to paint and the best score to show.
 * `state` is the live climb state (reused so the scene keeps its seeded rack shape);
 * `random` is kept for symmetry with the live boot path and is not consumed here.
 */
export function stageShot(name, state, random) {
  void random;
  if (name === 'play') {
    return {
      best: 171,
      state: {
        ...state,
        screen: SCREEN_PLAY,
        mode: 'climb',
        modeLabel: 'CLIMB',
        rack: playRack(),
        tray: [tile('L'), tile('E'), tile('T'), tile('T'), tile('E'), tile('R')],
        score: 171,
        streak: 5,
        heartsLeft: MAX_HEARTS,
        maxHearts: MAX_HEARTS,
        floor: 6,
        gems: 1,
        timeBoosts: 0,
        timeLeft: 58,
        wordsFound: [
          { word: 'CAT', points: 15, streak: 1, floor: 1 },
          { word: 'STONE', points: 30, streak: 2, floor: 2 },
          { word: 'TOWER', points: 54, streak: 3, floor: 3 },
          { word: 'GARDEN', points: 72, streak: 4, floor: 4 },
        ],
        bestWord: 'GARDEN',
        bestPoints: 72,
        won: false,
        reasonShort: 'TIME UP',
        feedback: 'GARDEN climbs! +72 points · floor 6 · streak ×5 · +1 gem ◆ — floor 6 is DOUBLE UP: your word needs a doubled letter. LETTER is on the rack.',
        feedbackTone: 'good',
      },
    };
  }
  if (name === 'end') {
    return {
      best: 1191,
      state: {
        ...state,
        screen: SCREEN_END,
        mode: 'climb',
        modeLabel: 'CLIMB',
        rack: playRack(),
        tray: [],
        score: 1191,
        streak: 5,
        heartsLeft: MAX_HEARTS - 1,
        maxHearts: MAX_HEARTS,
        floor: 12,
        gems: 4,
        timeBoosts: 1,
        timeLeft: 21,
        wordsFound: [
          { word: 'CAT', points: 15, streak: 1, floor: 1 },
          { word: 'STONE', points: 30, streak: 2, floor: 2 },
          { word: 'TOWER', points: 54, streak: 3, floor: 3 },
          { word: 'GARDEN', points: 72, streak: 4, floor: 4 },
          { word: 'LETTER', points: 90, streak: 5, floor: 6 },
          { word: 'PLANET', points: 120, streak: 5, floor: 8 },
          { word: 'WINDOW', points: 165, streak: 5, floor: 10 },
          { word: 'FLOWER', points: 540, streak: 5, floor: 12 },
        ],
        bestWord: 'FLOWER',
        bestPoints: 540,
        won: true,
        reasonShort: 'SUMMIT REACHED',
        feedback: 'Summit reached! Time bonus +105.',
        feedbackTone: 'good',
      },
    };
  }
  return {
    best: 0,
    state: { ...state, screen: SCREEN_START },
  };
}
