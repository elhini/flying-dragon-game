import './style.css';
import { advanceGame, applyCommand, createGame, resizeGame } from './game.ts';
import { createInput, setupKeyboard } from './input.ts';
import { setupTouchControls } from './touch-controls.ts';
import { setupPointerControls } from './pointer-controls.ts';
import { createView, element } from './view.ts';
import { setupPwa } from './pwa.ts';
import { loadSettings, setupSettings } from './settings-ui.ts';
import { campaignProgress, loadResults, saveResult } from './results.ts';
import { getLevel, LEVEL_COUNT } from './levels.ts';
import type { Level } from './levels.ts';
import { resolveDifficulty } from './settings.ts';

const removePwa = setupPwa();

const viewport = () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });
let difficulty = loadSettings();
const initialResults = loadResults();
const initialLevel = campaignProgress(initialResults).level;
let configuring = true;
let state = createGame(viewport(), Math.random, resolveDifficulty(difficulty, initialLevel.maxEnemies), initialLevel);
let previous: number | undefined;
const view = createView();
const input = createInput(command => {
  if (configuring || state.status !== 'playing') return;
  applyCommand(state, command);
  view.render(state);
});
const removeKeyboard = setupKeyboard(input);
const touch = setupTouchControls({
  isFinished: () => configuring || state.status !== 'playing',
  onDirection: direction => input.setJoystick(direction),
  onFire: () => input.fire(),
});
const pointer = setupPointerControls({ isFinished: () => configuring || state.status !== 'playing', onTarget: point => input.setTarget(point) });
function resetInput(): void { input.reset(); touch.reset(); pointer.reset(); }
function beginLevel(level: Level): void {
  resetInput();
  state = createGame(viewport(), Math.random, resolveDifficulty(difficulty, level.maxEnemies), level);
  previous = undefined;
  configuring = false;
  view.render(state);
}
const settingsUi = setupSettings((chosen, level) => {
  difficulty = chosen;
  beginLevel(level);
});

element('#game-controls-help').textContent = window.matchMedia('(pointer: coarse)').matches
  ? 'Лети джойстиком или удерживай палец на поле. Стреляй кнопкой «Огонь».'
  : 'Зажми левую кнопку мыши, чтобы лететь к курсору, или используй стрелки. Стреляй пробелом.';

const events = new AbortController();
document.querySelectorAll<HTMLButtonElement>('.game-home-open').forEach(button => {
  button.addEventListener('click', () => {
    resetInput();
    configuring = true;
    settingsUi.open(difficulty, loadResults());
  }, { signal: events.signal });
});
const restart = element<HTMLButtonElement>('.game-restart');
restart.addEventListener('click', () => {
  if (configuring || state.status !== 'dead') return;
  restart.blur();
  beginLevel(state.level);
}, { signal: events.signal });
const next = element<HTMLButtonElement>('.game-next');
next.addEventListener('click', () => {
  if (configuring || state.status !== 'won' || state.level.number === LEVEL_COUNT) return;
  next.blur();
  beginLevel(getLevel(state.level.number + 1));
}, { signal: events.signal });
window.addEventListener('resize', () => {
  resizeGame(state, viewport());
  view.render(state);
}, { signal: events.signal });
window.addEventListener('blur', resetInput, { signal: events.signal });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetInput();
}, { signal: events.signal });

let frameId = 0;
function frame(now: number): void {
  // Resume a hidden tab without simulating an unbounded backlog of frames.
  if (previous !== undefined && !configuring && !document.hidden && advanceGame(state, Math.min(now - previous, 100))) {
    // advanceGame stops returning changes once the game has ended.
    if (state.status !== 'playing') {
      saveResult({
        finishedAt: Date.now(),
        outcome: state.status,
        crystals: state.collected,
        enemiesDefeated: state.enemiesDefeated,
        settings: state.settings,
        level: state.level.number,
      });
      resetInput();
    }
    view.render(state);
  }
  previous = now;
  frameId = requestAnimationFrame(frame);
}
view.render(state);
settingsUi.open(difficulty, initialResults);
frameId = requestAnimationFrame(frame);

// Vite replaces this module during development; release all listeners and timers.
if (import.meta.hot) import.meta.hot.dispose(() => {
  cancelAnimationFrame(frameId);
  events.abort();
  removeKeyboard();
  touch.dispose();
  pointer.dispose();
  removePwa();
  settingsUi.dispose();
});
