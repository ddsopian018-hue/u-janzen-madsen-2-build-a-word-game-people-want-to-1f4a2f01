// shots.js — deterministic screenshot scenes: start, play and end, from a fixed seed.
//
// Each scene builds a real game state through the same state the live game uses and hands it
// to the same renderer, so a screenshot shows what a short game really looks like — the
// how-to-play screen, a round in progress with a half-built mirror and feedback, and the
// end-of-round results. The scenes are fixed, not random: the same ?shot=…&seed=… always
// paints the same frame.

import { MAX_STRIKES } from './scoring.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START } from './render.js';

/** One tile object, the same shape letters.js deals: a letter, or a wild tile. */
function tile(letter, wild = false) {
  return { id: tile._next = (tile._next ?? 1000) + 1, letter: wild ? null : letter, wild };
}

/** The play scene's conveyor: the letters to finish RACECAR are on it, plus a wild tile. */
function playConveyor() {
  return [
    tile('C'), tile('A'), tile('R'), tile('M'), tile('K'),
    tile(null, true), tile('E'), tile('Y'), tile('A'),
  ];
}

/**
 * Stage the named scene and return the state to paint and the best score to show.
 * `state` is the live round state (reused so the scene keeps its seeded conveyor shape);
 * `random` is kept for symmetry with the live boot path and is not consumed here.
 */
export function stageShot(name, state, random) {
  void random;
  if (name === 'play') {
    return {
      best: 75,
      state: {
        ...state,
        screen: SCREEN_PLAY,
        conveyor: playConveyor(),
        tray: [tile('R'), tile('A'), tile('C'), tile('E')],
        score: 75,
        streak: 2,
        strikesLeft: MAX_STRIKES - 1,
        maxStrikes: MAX_STRIKES,
        timeLeft: 61,
        wordsFound: [
          { word: 'LEVEL', points: 25, streak: 1 },
          { word: 'RADAR', points: 50, streak: 2 },
        ],
        bestWord: 'RADAR',
        bestPoints: 50,
        feedback: 'RADAR mirrors! +50 points · combo now ×2. Finish RACECAR — C A R are on the conveyor.',
        feedbackTone: 'good',
      },
    };
  }
  if (name === 'end') {
    return {
      best: 222,
      state: {
        ...state,
        screen: SCREEN_END,
        conveyor: playConveyor(),
        tray: [],
        score: 222,
        streak: 3,
        strikesLeft: MAX_STRIKES - 1,
        maxStrikes: MAX_STRIKES,
        timeLeft: 0,
        wordsFound: [
          { word: 'LEVEL', points: 25, streak: 1 },
          { word: 'RADAR', points: 50, streak: 2 },
          { word: 'RACECAR', points: 147, streak: 3 },
        ],
        bestWord: 'RACECAR',
        bestPoints: 147,
        feedback: 'Time up — the round is over.',
        feedbackTone: 'info',
      },
    };
  }
  return {
    best: 0,
    state: { ...state, screen: SCREEN_START },
  };
}
