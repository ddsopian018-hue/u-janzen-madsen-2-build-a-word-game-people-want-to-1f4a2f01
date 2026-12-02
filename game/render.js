// render.js — everything the player sees: the three screens and the live board.
//
// The page holds three screens (start, play, end) as plain HTML in index.html; this module
// switches between them and paints the live numbers — score, timer, strikes, combo, the
// conveyor tiles, the tray, the feedback line and the words found — from the game state.
// Nothing here decides the rules; it only shows what game.js decided.

import { trayWord } from './scoring.js';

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

/** Strikes are shown as three mirrors: whole ones are bright, lost ones are cracked and dim. */
function paintStrikes(strikesLeft, maxStrikes) {
  const element = document.getElementById('strikes');
  if (!element) return;
  element.innerHTML = '';
  for (let i = 0; i < maxStrikes; i += 1) {
    const mirror = document.createElement('span');
    mirror.className = i < strikesLeft ? 'mirror whole' : 'mirror cracked';
    mirror.textContent = i < strikesLeft ? '◈' : '✕';
    mirror.title = i < strikesLeft ? 'Mirror intact' : 'Mirror cracked';
    element.appendChild(mirror);
  }
}

function paintConveyor(conveyor, onPick) {
  const element = document.getElementById('conveyor');
  if (!element) return;
  element.innerHTML = '';
  for (const tile of conveyor) {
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
    button.title = 'Click to send this tile back to the conveyor';
    button.setAttribute('aria-label', `Return ${tile.wild ? 'wild tile' : tile.letter} to the conveyor`);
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
    empty.textContent = 'No mirrors yet — LEVEL, RADAR and KAYAK are waiting.';
    element.appendChild(empty);
    return;
  }
  for (const found of words) {
    const item = document.createElement('li');
    item.innerHTML = '';
    const word = document.createElement('strong');
    word.textContent = found.word;
    const points = document.createElement('span');
    points.textContent = `+${found.points} · combo ×${found.streak}`;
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
  setText('combo', `×${Math.max(1, state.streak)}`);
  setText('tray-word', trayWord(state.tray));
  setText('best-word', state.bestWord ? `${state.bestWord} (+${state.bestPoints})` : '—');
  const feedback = document.getElementById('feedback');
  if (feedback) {
    feedback.textContent = state.feedback;
    feedback.className = `feedback ${state.feedbackTone}`;
  }
  const timer = document.getElementById('timer');
  if (timer) timer.classList.toggle('low', state.timeLeft <= 10);
  paintStrikes(state.strikesLeft, state.maxStrikes);
  paintConveyor(state.conveyor, handlers.pickTile);
  paintTray(state.tray, handlers.returnTile);
  paintWordsFound(state.wordsFound);
}

/** Paint the start screen: the how-to-play panel and the best score so far. */
export function paintStart(best) {
  showOnly(SCREEN_START);
  setText('start-best', best > 0 ? `Best score so far: ${best}` : 'First time? The mirror is waiting.');
}

/** Paint the end-of-round screen: final score, best mirror, every word found. */
export function paintEnd(state) {
  showOnly(SCREEN_END);
  setText('final-score', String(state.score));
  setText('final-best', state.bestWord ? `${state.bestWord} (+${state.bestPoints})` : 'No mirror found');
  setText('final-count', `${state.wordsFound.length} mirror${state.wordsFound.length === 1 ? '' : 's'} found`);
  const list = document.getElementById('final-words');
  if (list) {
    list.innerHTML = '';
    if (state.wordsFound.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No mirrors this round — try LEVEL, RADAR or KAYAK next time.';
      list.appendChild(empty);
    }
    for (const found of state.wordsFound) {
      const item = document.createElement('li');
      const word = document.createElement('strong');
      word.textContent = found.word;
      const points = document.createElement('span');
      points.textContent = `+${found.points} · combo ×${found.streak}`;
      item.appendChild(word);
      item.appendChild(points);
      list.appendChild(item);
    }
  }
}
