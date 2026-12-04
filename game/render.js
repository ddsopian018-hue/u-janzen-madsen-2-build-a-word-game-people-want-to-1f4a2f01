// render.js — everything the player sees: the three screens, the tower, and the live board.
//
// The page holds three screens (start, play, end) as plain HTML in index.html; this module
// switches between them and paints the live numbers — score, timer, floor, streak, gems,
// hearts, the rack tiles, the tray, the feedback line and the words found — from the game
// state. The tower is painted as a stack of floor blocks: climbed floors glow gold, the
// floor you stand on pulses, twist floors carry their badge, and the summit wears a flag.
// Nothing here decides the rules; it only shows what game.js decided.

import { MAX_FLOORS, trayWord, twistForFloor } from './scoring.js';

/** The three screens the game moves between. */
export const SCREEN_START = 'start';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

function showOnly(screen) {
  for (const name of [SCREEN_START, SCREEN_PLAY, SCREEN_END]) {
    const element = document.getElementById(`screen-${name}`);
    if (element) element.classList.toggle('hidden', name !== screen);
  }
}

function setText(id, text) {
  const element = document.getElementById(id);
  if (element) element.textContent = text;
}

/** Hearts are shown as three hearts: whole ones are red, lost ones are grey outlines. */
function paintHearts(heartsLeft, maxHearts) {
  const element = document.getElementById('hearts');
  if (!element) return;
  element.innerHTML = '';
  for (let i = 0; i < maxHearts; i += 1) {
    const heart = document.createElement('span');
    heart.className = i < heartsLeft ? 'heart whole' : 'heart lost';
    heart.textContent = i < heartsLeft ? '♥' : '♡';
    heart.title = i < heartsLeft ? 'Heart intact' : 'Heart lost';
    element.appendChild(heart);
  }
}

/** The tower: one block per floor, top floor first, with twist badges and the summit flag.
 *  Floors are painted highest-first so the summit sits at the top of the column and the
 *  climb reads bottom-to-top, the way a tower does. */
function paintTower(floor) {
  const element = document.getElementById('tower');
  if (!element) return;
  element.innerHTML = '';
  for (let level = MAX_FLOORS; level >= 1; level -= 1) {
    const block = document.createElement('div');
    const twist = twistForFloor(level);
    block.className = 'tower-floor'
      + (level < floor ? ' climbed' : '')
      + (level === floor ? ' current' : '')
      + (twist ? ` twist-${twist.id}` : '')
      + (level === MAX_FLOORS ? ' summit' : '');
    const label = document.createElement('span');
    label.className = 'tower-label';
    label.textContent = level === MAX_FLOORS ? `★ ${level} SUMMIT` : `${level}`;
    block.appendChild(label);
    if (twist) {
      const badge = document.createElement('span');
      badge.className = 'tower-twist';
      badge.textContent = twist.name;
      block.appendChild(badge);
    }
    if (level === floor) {
      const you = document.createElement('span');
      you.className = 'tower-you';
      you.textContent = 'YOU ▲';
      block.appendChild(you);
    }
    element.appendChild(block);
  }
}

function paintRack(rack, onPick) {
  const element = document.getElementById('rack');
  if (!element) return;
  element.innerHTML = '';
  for (const tile of rack) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = tile.wild ? 'tile wild' : 'tile';
    button.textContent = tile.wild ? '✦' : tile.letter;
    button.title = tile.wild ? 'Wild tile — counts as any letter' : `Letter ${tile.letter}`;
    button.setAttribute('aria-label', tile.wild ? 'Wild tile' : `Tile ${tile.letter}`);
    button.addEventListener('click', () => onPick(tile.id));
    element.appendChild(button);
  }
}

function paintTray(tray, onReturn) {
  const element = document.getElementById('tray');
  if (!element) return;
  element.innerHTML = '';
  if (tray.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'tray-hint';
    hint.textContent = 'Click tiles below to build a word…';
    element.appendChild(hint);
    return;
  }
  for (const tile of tray) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = tile.wild ? 'tile tray-tile wild' : 'tile tray-tile';
    button.textContent = tile.wild ? '✦' : tile.letter;
    button.title = 'Click to send this tile back to the rack';
    button.setAttribute('aria-label', `Return ${tile.wild ? 'wild tile' : tile.letter} to the rack`);
    button.addEventListener('click', () => onReturn(tile.id));
    element.appendChild(button);
  }
}

function paintWordsFound(words) {
  const element = document.getElementById('words-found');
  if (!element) return;
  element.innerHTML = '';
  if (words.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'words-empty';
    empty.textContent = 'No words yet — CAT climbs one floor, TOWER climbs two.';
    element.appendChild(empty);
    return;
  }
  for (const found of words) {
    const item = document.createElement('li');
    const word = document.createElement('strong');
    word.textContent = found.word;
    const points = document.createElement('span');
    points.textContent = `+${found.points} · floor ${found.floor} · streak ×${found.streak}`;
    item.appendChild(word);
    item.appendChild(points);
    element.appendChild(item);
  }
}

/** Paint the whole play screen from the current state. */
export function paintPlay(state, handlers) {
  showOnly(SCREEN_PLAY);
  setText('score', String(state.score));
  setText('timer', `${Math.max(0, Math.ceil(state.timeLeft))}s`);
  setText('floor', `${Math.min(state.floor, MAX_FLOORS)}/${MAX_FLOORS}`);
  setText('streak', `×${Math.max(1, state.streak)}`);
  setText('gems', `◆ ${state.gems}`);
  setText('tray-word', trayWord(state.tray));
  setText('best-word', state.bestWord ? `${state.bestWord} (+${state.bestPoints})` : '—');
  setText('mode-name', state.modeLabel);
  const twist = twistForFloor(state.floor);
  const twistElement = document.getElementById('twist-banner');
  if (twistElement) {
    twistElement.textContent = twist
      ? `${twist.name} — ${twist.hint}`
      : `Floor ${state.floor}: any real word of 3+ letters climbs.`;
    twistElement.className = twist ? 'twist-banner twist-on' : 'twist-banner';
  }
  const feedback = document.getElementById('feedback');
  if (feedback) {
    feedback.textContent = state.feedback;
    feedback.className = `feedback ${state.feedbackTone}`;
  }
  const timer = document.getElementById('timer');
  if (timer) timer.classList.toggle('low', state.timeLeft <= 10);
  const shuffle = document.getElementById('shuffle-button');
  if (shuffle) shuffle.disabled = state.gems < 1;
  const peek = document.getElementById('peek-button');
  if (peek) peek.disabled = state.gems < 2;
  const time = document.getElementById('time-button');
  if (time) time.disabled = state.gems < 3 || state.timeBoosts >= 2;
  paintHearts(state.heartsLeft, state.maxHearts);
  paintTower(state.floor);
  paintRack(state.rack, handlers.pickTile);
  paintTray(state.tray, handlers.returnTile);
  paintWordsFound(state.wordsFound);
}

/** Paint the start screen: the how-to-play panel, the modes, and the best score so far. */
export function paintStart(best, wordCount) {
  showOnly(SCREEN_START);
  setText('start-best', best > 0 ? `Best score so far: ${best}` : 'First climb? The tower is waiting.');
  setText('word-count', `${wordCount.toLocaleString('en-US')} words`);
}

/** Paint the end-of-round screen: result, final score, best word, every word found. */
export function paintEnd(state) {
  showOnly(SCREEN_END);
  setText('end-kicker', state.won ? 'SUMMIT REACHED' : state.reasonShort);
  setText('end-title', state.won ? 'YOU CLIMBED IT!' : 'CLIMB OVER');
  setText('final-score', String(state.score));
  setText('final-floor', `Floor ${Math.min(state.floor, MAX_FLOORS)} of ${MAX_FLOORS}`);
  setText('final-best', state.bestWord ? `${state.bestWord} (+${state.bestPoints})` : 'No word scored');
  setText('final-count', `${state.wordsFound.length} word${state.wordsFound.length === 1 ? '' : 's'} spelled`);
  setText('final-gems', `◆ ${state.gems} gems banked`);
  const list = document.getElementById('final-words');
  if (list) {
    list.innerHTML = '';
    if (state.wordsFound.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No words this climb — try CAT, then TOWER, then a 6-letter word.';
      list.appendChild(empty);
    }
    for (const found of state.wordsFound) {
      const item = document.createElement('li');
      const word = document.createElement('strong');
      word.textContent = found.word;
      const points = document.createElement('span');
      points.textContent = `+${found.points} · floor ${found.floor} · streak ×${found.streak}`;
      item.appendChild(word);
      item.appendChild(points);
      list.appendChild(item);
    }
  }
}
