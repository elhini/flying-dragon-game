import { getLevel, LEVEL_COUNT } from './levels.ts';
import type { Level } from './levels.ts';
import { decodeDifficulty, DEFAULT_SETTINGS, normalizeSettings, resolveDifficulty } from './settings.ts';
import type { Difficulty, GameSettings, Preset } from './settings.ts';
import { element } from './view.ts';
import { campaignProgress, summarizeResults } from './results.ts';
import type { GameResult } from './results.ts';

const storageKey = 'flying-dragon-game:settings';

export function loadSettings(): Difficulty {
  try { return decodeDifficulty(JSON.parse(localStorage.getItem(storageKey) ?? 'null')); }
  catch { return 'normal'; }
}

export function setupSettings(onStart: (difficulty: Difficulty, level: Level) => void) {
  const dialog = element<HTMLDialogElement>('#game-home');
  const form = element<HTMLFormElement>('#difficulty-settings');
  const updateButton = element<HTMLButtonElement>('#update-game');
  const playButton = element<HTMLButtonElement>('.settings-play');
  const progressLabel = element('#home-progress');
  const startAction = element('#home-start-action');
  const chapterComplete = element('#chapter-complete');
  const fields = {
    enemyCount: element<HTMLInputElement>('#enemy-count'),
    enemySpeed: element<HTMLInputElement>('#enemy-speed'),
    enemyDamage: element<HTMLInputElement>('#enemy-damage'),
  };
  const presets = dialog.querySelectorAll<HTMLButtonElement>('[data-preset]');
  const events = new AbortController();
  let level = getLevel(1);
  let difficulty: Difficulty = 'normal';
  function render(): void {
    const settings = resolveDifficulty(difficulty, level.maxEnemies);
    const labels = {
      enemyCount: String(settings.enemyCount),
      enemySpeed: `${Math.round(settings.enemySpeed / DEFAULT_SETTINGS.enemySpeed * 100)}%`,
      enemyDamage: `${Math.round(settings.enemyDamage / DEFAULT_SETTINGS.enemyDamage * 100)}%`,
    };
    for (const key of Object.keys(fields) as (keyof GameSettings)[]) {
      fields[key].value = String(settings[key]);
      fields[key].setAttribute('aria-valuetext', labels[key]);
      element(`#${fields[key].id}-value`).textContent = labels[key];
    }
    for (const button of presets) {
      button.setAttribute('aria-pressed', String(button.dataset.preset === difficulty));
    }
  }
  form.addEventListener('input', () => {
    difficulty = normalizeSettings(Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.valueAsNumber])), level.maxEnemies);
    render();
  }, { signal: events.signal });
  for (const button of presets) button.addEventListener('click', () => {
    difficulty = button.dataset.preset as Preset;
    render();
  }, { signal: events.signal });
  // A new game always starts explicitly with the Play button.
  dialog.addEventListener('cancel', event => event.preventDefault(), { signal: events.signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (form.hidden) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ difficulty })); }
    catch { /* Storage restrictions must not prevent playing. */ }
    dialog.close();
    document.body.append(updateButton);
    onStart(difficulty, level);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, { signal: events.signal });
  return {
    open(selection: Difficulty, results: readonly GameResult[]): void {
      const progress = campaignProgress(results);
      level = progress.level;
      difficulty = selection;
      fields.enemyCount.max = String(level.maxEnemies);
      playButton.textContent = level.number === 1 ? 'Играть' : `Продолжить с уровня ${level.number}`;
      const completed = progress.completed === LEVEL_COUNT;
      form.hidden = completed;
      startAction.hidden = completed;
      chapterComplete.hidden = !completed;
      progressLabel.textContent = `Уровней пройдено ${progress.completed} из ${LEVEL_COUNT}`;
      render();
      for (const [key, count] of Object.entries(summarizeResults(results))) {
        element(`[data-stat="${key}"]`).textContent = count.toLocaleString('ru');
      }
      // A modal makes outside elements inert; keep the update action in its top layer.
      dialog.append(updateButton);
      if (!dialog.open) dialog.showModal();
    },
    dispose(): void { events.abort(); dialog.close(); document.body.append(updateButton); },
  };
}
