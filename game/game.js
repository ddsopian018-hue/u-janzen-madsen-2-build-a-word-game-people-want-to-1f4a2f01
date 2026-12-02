// game.js — the round itself: state, input, the clock, and what a MIRROR press does.
//
// A round lasts 90 seconds. Tiles arrive on a conveyor; the player clicks them (or types
// their letters) into the tray, then presses MIRROR. A tray that reads the same forwards and
// backwards scores length² × the current combo and raises the combo; anything else costs one
// of three strikes and breaks the combo. Three strikes, or the clock running out, ends the
// round. The wild tile ✦ counts as any letter, so it is the way out of a near-miss.
//
// ?seed=N fixes the deal. ?shot=start|play|end stages a deterministic scene for screenshots
// instead of running the loop (see shots.js) and sets window.__shotReady when painted.

import { createRandom, dealConveyor, refillConveyor } from './letters.js';
import { MAX_STRIKES, MIN_WORD_LENGTH, isMirrorWord, scoreFor, trayWord } from './scoring.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START, paintEnd, paintPlay, paintStart } from './render.js';
import { stageShot } from './shots.js';

/** A round lasts 90 seconds. */
export const ROUND_SECONDS = 90;

/** The tray holds at most this many tiles. */
export const TRAY_MAX = 9;

const BEST_KEY = 'mirror-words-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

/** A fresh round state: full conveyor, empty tray, full clock, three mirrors intact. */
export function newRound(random) {
  return {
    screen: SCREEN_PLAY,
    conveyor: dealConveyor(random),
    tray: [],
    score: 0,
    streak: 1,
    strikesLeft: MAX_STRIKES,
    maxStrikes: MAX_STRIKES,
    timeLeft: ROUND_SECONDS,
    wordsFound: [],
    bestWord: '',
    bestPoints: 0,
    feedback: 'Build a word that reads the same backwards — then press MIRROR.',
    feedbackTone: 'info',
  };
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

const random = createRandom(seed);
let state = newRound(random);
let best = readBest();
let timerId = null;
let lastTick = 0;

const handlers = {
  pickTile,
  returnTile,
};

/** Move a tile from the conveyor into the tray, if the tray has room. */
function pickTile(tileId) {
  if (state.screen !== SCREEN_PLAY) return;
  if (state.tray.length >= TRAY_MAX) {
    setFeedback('The tray is full — MIRROR it or clear it first.', 'warn');
    paint();
    return;
  }
  const index = state.conveyor.findIndex((tile) => tile.id === tileId);
  if (index === -1) return;
  const [tile] = state.conveyor.splice(index, 1);
  state.tray.push(tile);
  refillConveyor(state.conveyor, random);
  setFeedback(`Tray: ${trayWord(state.tray)} — press MIRROR when it reads the same backwards.`, 'info');
  paint();
}

/** Send a tray tile back to the conveyor. */
function returnTile(tileId) {
  if (state.screen !== SCREEN_PLAY) return;
  const index = state.tray.findIndex((tile) => tile.id === tileId);
  if (index === -1) return;
  const [tile] = state.tray.splice(index, 1);
  state.conveyor.push(tile);
  setFeedback(state.tray.length === 0 ? 'Tray cleared — build your next mirror.' : `Tray: ${trayWord(state.tray)}`, 'info');
  paint();
}

/** Empty the tray, sending every tile back to the conveyor. */
function clearTray() {
  if (state.screen !== SCREEN_PLAY) return;
  while (state.tray.length > 0) {
    const tile = state.tray.pop();
    state.conveyor.push(tile);
  }
  setFeedback('Tray cleared — build your next mirror.', 'info');
  paint();
}

/** The MIRROR press: score the tray, or lose a strike and break the combo. */
function submitWord() {
  if (state.screen !== SCREEN_PLAY) return;
  const word = trayWord(state.tray);
  if (state.tray.length < MIN_WORD_LENGTH) {
    setFeedback(`"${word || '…'}" is too short — a mirror needs at least ${MIN_WORD_LENGTH} letters.`, 'warn');
    paint();
    return;
  }
  if (isMirrorWord(state.tray)) {
    const points = scoreFor(state.tray.length, state.streak);
    const scoredStreak = state.streak;
    state.score += points;
    state.wordsFound.push({ word, points, streak: scoredStreak });
    if (points > state.bestPoints) {
      state.bestWord = word;
      state.bestPoints = points;
    }
    state.streak += 1;
    setFeedback(`${word} mirrors! +${points} points · combo now ×${state.streak}.`, 'good');
  } else {
    state.strikesLeft -= 1;
    state.streak = 1;
    setFeedback(`"${word}" is not a mirror — one mirror cracks! ${state.strikesLeft} left.`, 'bad');
    if (state.strikesLeft <= 0) {
      endRound('All three mirrors cracked.');
      return;
    }
  }
  state.tray = [];
  paint();
}

function setFeedback(text, tone) {
  state.feedback = text;
  state.feedbackTone = tone;
}

/** Start a fresh round from the title screen or the end screen. */
function startRound() {
  stopClock();
  state = newRound(random);
  state.screen = SCREEN_PLAY;
  lastTick = performance.now();
  timerId = window.setInterval(tick, 100);
  paint();
}

/** Return to the how-to-play screen from the end screen. */
function showStart() {
  stopClock();
  state.screen = SCREEN_START;
  paintStart(best);
}

/** End the round: stop the clock, save the best score, show the results. */
function endRound(reason) {
  stopClock();
  state.screen = SCREEN_END;
  state.feedback = reason;
  if (state.score > best) {
    best = state.score;
    saveBest(best);
  }
  paintEnd(state);
}

function stopClock() {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function tick() {
  if (state.screen !== SCREEN_PLAY) return;
  const now = performance.now();
  state.timeLeft -= (now - lastTick) / 1000;
  lastTick = now;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    paint();
    endRound('Time up — the round is over.');
    return;
  }
  paint();
}

function paint() {
  if (state.screen === SCREEN_PLAY) paintPlay(state, handlers);
  else if (state.screen === SCREEN_END) paintEnd(state);
  else paintStart(best);
}

/** Keyboard play: type a letter to take its tile, Enter to MIRROR, Backspace to undo. */
function onKeyDown(event) {
  if (state.screen === SCREEN_START && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startRound();
    return;
  }
  if (state.screen === SCREEN_END && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startRound();
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    submitWord();
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    const last = state.tray[state.tray.length - 1];
    if (last) returnTile(last.id);
  } else if (event.key === 'Escape') {
    clearTray();
  } else if (/^[a-zA-Z]$/.test(event.key)) {
    const letter = event.key.toUpperCase();
    const tile = state.conveyor.find((t) => !t.wild && t.letter === letter);
    if (tile) pickTile(tile.id);
  }
}

function wireButtons() {
  const bind = (id, fn) => {
    const element = document.getElementById(id);
    if (element) element.addEventListener('click', fn);
  };
  bind('start-button', startRound);
  bind('mirror-button', submitWord);
  bind('clear-button', clearTray);
  bind('restart-button', showStart);
  bind('again-button', startRound);
  document.addEventListener('keydown', onKeyDown);
}

/** Screenshot mode: stage the named scene, paint it, and signal readiness. */
function runShot(name) {
  const staged = stageShot(name, state, random);
  state = staged.state;
  best = staged.best;
  let painted = 0;
  function paintOnce() {
    if (state.screen === SCREEN_PLAY) paintPlay(state, handlers);
    else if (state.screen === SCREEN_END) paintEnd(state);
    else paintStart(best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintOnce);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintOnce);
}

wireButtons();
if (shot) runShot(shot);
else paintStart(best);
