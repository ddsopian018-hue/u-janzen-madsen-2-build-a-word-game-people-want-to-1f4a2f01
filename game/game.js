// game.js — the climb itself: state, input, the clock, and what a CLIMB press does.
//
// A climb lasts 90 seconds (60 in Blitz). Letters sit in a rack; the player clicks them
// (or types their letters) into the tray, then presses CLIMB. A real dictionary word climbs
// the tower — one floor, two when the word is 6 letters or longer — and scores its letter
// values × the streak multiplier plus 10 per floor reached. Twist floors (3, 6, 9, 12)
// demand more: 2+ vowels, a doubled letter, a 6+ letter boss word, a 5+ letter summit
// word worth triple. A word that is not in the dictionary costs one of three hearts and
// breaks the streak; three lost hearts, or the clock running out, ends the climb. Long
// words earn gems, spent on Shuffle (fresh rack), Peek (a word the rack can spell) and
// +10 seconds. Reach floor 12 and the summit bonus pays out the time you have left.
//
// ?seed=N fixes the deal. ?shot=start|play|end stages a deterministic scene for screenshots
// instead of running the loop (see shots.js) and sets window.__shotReady when painted.

import { createRandom, dealRack, refillRack } from './letters.js';
import {
  BLITZ_RACK_SIZE, GEM_COSTS, LONG_WORD_LENGTH, MAX_FLOORS, MAX_HEARTS, MIN_WORD_LENGTH,
  climbFor, gemsFor, nextStreak, rackSizeForFloor, scoreFor, trayWord, twistForFloor,
} from './scoring.js';
import { WORD_COUNT, WORDS, findWordFromTiles, isWord } from './words.js';
import { LETTER_VALUES } from './scoring.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_START, paintEnd, paintPlay, paintStart } from './render.js';
import { stageShot } from './shots.js';

/** A climb lasts 90 seconds; a blitz lasts 60. */
export const CLIMB_SECONDS = 90;
export const BLITZ_SECONDS = 60;

/** The tray holds at most this many tiles. */
export const TRAY_MAX = 10;

const BEST_KEY = 'word-tower-best';

const MODES = {
  climb: { label: 'CLIMB', seconds: CLIMB_SECONDS, floors: MAX_FLOORS },
  blitz: { label: 'BLITZ 60s', seconds: BLITZ_SECONDS, floors: Infinity },
  daily: { label: 'DAILY', seconds: CLIMB_SECONDS, floors: MAX_FLOORS },
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

/** Today's date as a seed, so Daily deals the same rack to everyone, every day. */
function dailySeed() {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/** A fresh climb state: full rack, empty tray, full clock, three hearts intact. */
export function newRound(random, mode) {
  const config = MODES[mode];
  const rackSize = mode === 'blitz' ? BLITZ_RACK_SIZE : rackSizeForFloor(1);
  return {
    screen: SCREEN_PLAY,
    mode,
    modeLabel: config.label,
    seconds: config.seconds,
    rack: dealRack(random, rackSize),
    tray: [],
    score: 0,
    streak: 1,
    heartsLeft: MAX_HEARTS,
    maxHearts: MAX_HEARTS,
    floor: 1,
    gems: 0,
    timeBoosts: 0,
    timeLeft: config.seconds,
    wordsFound: [],
    bestWord: '',
    bestPoints: 0,
    won: false,
    reasonShort: 'TIME UP',
    feedback: 'Spell a real word from the rack — then press CLIMB.',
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
let state = newRound(random, 'climb');
let best = readBest();
let timerId = null;
let lastTick = 0;

const handlers = {
  pickTile,
  returnTile,
};

/** Move a tile from the rack into the tray, if the tray has room. */
function pickTile(tileId) {
  if (state.screen !== SCREEN_PLAY) return;
  if (state.tray.length >= TRAY_MAX) {
    setFeedback('The tray is full — CLIMB it or clear it first.', 'warn');
    paint();
    return;
  }
  const index = state.rack.findIndex((tile) => tile.id === tileId);
  if (index === -1) return;
  const [tile] = state.rack.splice(index, 1);
  state.tray.push(tile);
  setFeedback(`Tray: ${trayWord(state.tray)} — press CLIMB when it is a real word.`, 'info');
  paint();
}

/** Send a tray tile back to the rack. */
function returnTile(tileId) {
  if (state.screen !== SCREEN_PLAY) return;
  const index = state.tray.findIndex((tile) => tile.id === tileId);
  if (index === -1) return;
  const [tile] = state.tray.splice(index, 1);
  state.rack.push(tile);
  setFeedback(state.tray.length === 0 ? 'Tray cleared — build your next word.' : `Tray: ${trayWord(state.tray)}`, 'info');
  paint();
}

/** Empty the tray, sending every tile back to the rack. */
function clearTray() {
  if (state.screen !== SCREEN_PLAY) return;
  while (state.tray.length > 0) {
    const tile = state.tray.pop();
    state.rack.push(tile);
  }
  setFeedback('Tray cleared — build your next word.', 'info');
  paint();
}

/** Refill the rack to its size for the floor the player now stands on. */
function refillForFloor() {
  const size = state.mode === 'blitz' ? BLITZ_RACK_SIZE : rackSizeForFloor(state.floor);
  refillRack(state.rack, random, size);
}

/** The CLIMB press: score the tray, climb, or lose a heart and break the streak. */
function submitWord() {
  if (state.screen !== SCREEN_PLAY) return;
  const word = trayWord(state.tray);
  if (state.tray.length < MIN_WORD_LENGTH) {
    setFeedback(`"${word || '…'}" is too short — a word needs at least ${MIN_WORD_LENGTH} letters.`, 'warn');
    paint();
    return;
  }
  if (state.tray.some((tile) => tile.wild)) {
    // A wild tile is a stand-in, not a letter: the word is only real once it reads as one.
    // Resolve the wild as the letter that makes the tray a dictionary word, if any exists.
    const resolved = resolveWild(state.tray);
    if (resolved === null) {
      loseHeart(`"${word}" is not a word in the dictionary — one heart lost! ${state.heartsLeft - 1} left.`);
      return;
    }
    scoreWord(resolved, state.tray);
    return;
  }
  if (!isWord(word)) {
    loseHeart(`"${word}" is not a word in the dictionary — one heart lost! ${state.heartsLeft - 1} left.`);
    return;
  }
  scoreWord(word, state.tray);
}

/**
 * Find the dictionary word a tray with wild tiles can spell: the first dictionary word
 * of the same length whose fixed letters match the tray's, wild tiles standing in for
 * any letter. Returns the word, or null when no dictionary word fits the pattern —
 * however many wild tiles the tray holds.
 */
function resolveWild(tiles) {
  const pattern = tiles.map((tile) => (tile.wild ? null : tile.letter));
  for (const word of WORDS) {
    if (word.length !== tiles.length) continue;
    const upper = word.toUpperCase();
    let matches = true;
    for (let i = 0; i < upper.length; i += 1) {
      if (pattern[i] !== null && pattern[i] !== upper[i]) {
        matches = false;
        break;
      }
    }
    if (matches) return upper;
  }
  return null;
}

/** Bank a scored word: points, gems, floors, streak — and the summit check. */
function scoreWord(word, tiles) {
  const twist = twistForFloor(state.floor);
  if (twist && state.mode !== 'blitz' && !twist.check(word)) {
    setFeedback(twist.fail, 'warn');
    state.tray = [];
    paint();
    return;
  }
  if (state.mode === 'blitz' && state.floor % 5 === 0 && word.length < LONG_WORD_LENGTH) {
    setFeedback(`Blitz boss floor ${state.floor} only accepts words of 6+ letters.`, 'warn');
    state.tray = [];
    paint();
    return;
  }
  const scoredStreak = state.streak;
  const points = scoreFor(word, tiles, state.floor, scoredStreak);
  const climbed = climbFor(word.length);
  const earned = gemsFor(word.length);
  state.score += points;
  state.gems += earned;
  state.wordsFound.push({ word, points, streak: scoredStreak, floor: state.floor });
  if (points > state.bestPoints) {
    state.bestWord = word;
    state.bestPoints = points;
  }
  state.streak = nextStreak(state.streak);
  state.floor += climbed;
  state.tray = [];
  refillForFloor();
  const gemNote = earned > 0 ? ` +${earned} gem${earned > 1 ? 's' : ''} ◆` : '';
  setFeedback(`${word} climbs! +${points} points · floor ${Math.min(state.floor, MAX_FLOORS)} · streak ×${state.streak}${gemNote}`, 'good');
  if (state.mode !== 'blitz' && state.floor > MAX_FLOORS) {
    state.floor = MAX_FLOORS;
    state.won = true;
    const timeBonus = Math.ceil(state.timeLeft) * 5;
    state.score += timeBonus;
    endRound(`Summit reached! Time bonus +${timeBonus}.`);
    return;
  }
  paint();
}

/** A bad word costs a heart and breaks the streak; three lost hearts ends the climb. */
function loseHeart(message) {
  state.heartsLeft -= 1;
  state.streak = 1;
  state.tray = [];
  if (state.heartsLeft <= 0) {
    setFeedback(message, 'bad');
    endRound('All three hearts lost.');
    return;
  }
  setFeedback(message, 'bad');
  paint();
}

/** Shuffle lifeline: 1 gem, a fresh rack at the floor's size. */
function shuffleRack() {
  if (state.screen !== SCREEN_PLAY || state.gems < GEM_COSTS.shuffle) return;
  state.gems -= GEM_COSTS.shuffle;
  const size = state.mode === 'blitz' ? BLITZ_RACK_SIZE : rackSizeForFloor(state.floor);
  state.rack = dealRack(random, size);
  state.tray = [];
  setFeedback('Fresh rack dealt — find a word in these letters.', 'info');
  paint();
}

/** Peek lifeline: 2 gems, the game shows a word the rack can spell. */
function peekWord() {
  if (state.screen !== SCREEN_PLAY || state.gems < GEM_COSTS.peek) return;
  state.gems -= GEM_COSTS.peek;
  const hint = findWordFromTiles(state.rack, LETTER_VALUES);
  setFeedback(hint ? `Peek: the rack can spell ${hint} — click its letters.` : 'Peek: this rack spells nothing — Shuffle it.', hint ? 'good' : 'warn');
  paint();
}

/** +10 seconds lifeline: 3 gems, at most twice a climb. */
function buyTime() {
  if (state.screen !== SCREEN_PLAY || state.gems < GEM_COSTS.time || state.timeBoosts >= 2) return;
  state.gems -= GEM_COSTS.time;
  state.timeBoosts += 1;
  state.timeLeft += 10;
  setFeedback('+10 seconds bought — the clock gives you room.', 'good');
  paint();
}

function setFeedback(text, tone) {
  state.feedback = text;
  state.feedbackTone = tone;
}

/** Start a fresh climb from the title screen or the end screen. */
function startRound(mode) {
  stopClock();
  const modeRandom = mode === 'daily' ? createRandom(dailySeed()) : random;
  state = newRound(modeRandom, mode);
  state.screen = SCREEN_PLAY;
  lastTick = performance.now();
  timerId = window.setInterval(tick, 100);
  paint();
}

/** Return to the how-to-play screen from the end screen. */
function showStart() {
  stopClock();
  state.screen = SCREEN_START;
  paintStart(best, WORD_COUNT);
}

/** End the climb: stop the clock, save the best score, show the results. */
function endRound(reason) {
  stopClock();
  state.screen = SCREEN_END;
  state.reasonShort = state.won ? 'SUMMIT REACHED' : reason;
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
    endRound('Time up — the climb is over.');
    return;
  }
  paint();
}

function paint() {
  if (state.screen === SCREEN_PLAY) paintPlay(state, handlers);
  else if (state.screen === SCREEN_END) paintEnd(state);
  else paintStart(best, WORD_COUNT);
}

/** Keyboard play: type a letter to take its tile, Enter to CLIMB, Backspace to undo. */
function onKeyDown(event) {
  if (state.screen === SCREEN_START && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startRound('climb');
    return;
  }
  if (state.screen === SCREEN_END && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    startRound(state.mode);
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
    const tile = state.rack.find((t) => !t.wild && t.letter === letter);
    if (tile) pickTile(tile.id);
  }
}

function wireButtons() {
  const bind = (id, fn) => {
    const element = document.getElementById(id);
    if (element) element.addEventListener('click', fn);
  };
  bind('start-climb', () => startRound('climb'));
  bind('start-blitz', () => startRound('blitz'));
  bind('start-daily', () => startRound('daily'));
  bind('climb-button', submitWord);
  bind('clear-button', clearTray);
  bind('shuffle-button', shuffleRack);
  bind('peek-button', peekWord);
  bind('time-button', buyTime);
  bind('restart-button', showStart);
  bind('again-button', () => startRound(state.mode));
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
    else paintStart(best, WORD_COUNT);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintOnce);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintOnce);
}

wireButtons();
if (shot) runShot(shot);
else paintStart(best, WORD_COUNT);
