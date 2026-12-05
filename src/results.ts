import { getLevel, LEVEL_COUNT } from './levels.ts';
import type { GameSettings } from './settings.ts';

export interface GameResult {
  finishedAt: number;
  outcome: 'won' | 'dead';
  crystals: number;
  enemiesDefeated: number;
  settings: GameSettings;
  level?: number;
}

export const DEFEAT_CRYSTAL_COST = 5;
const storagePrefix = 'flying-dragon-game:result:v1:';
const unsaved = new Map<string, GameResult>();

export function saveResult(result: GameResult): void {
  // Separate keys let two tabs save results without overwriting each other.
  const key = storagePrefix + crypto.getRandomValues(new Uint32Array(4)).join('-');
  try {
    localStorage.setItem(key, JSON.stringify(result));
  } catch {
    unsaved.set(key, result);
  }
}

function isResult(value: unknown): value is GameResult {
  if (!value || typeof value !== 'object') return false;
  const { finishedAt, outcome, crystals, enemiesDefeated, settings, level } = value as Partial<GameResult>;
  const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  return (outcome === 'won' || outcome === 'dead')
    && count(finishedAt) && count(crystals) && count(enemiesDefeated)
    && (level === undefined || (Number.isInteger(level) && level >= 1 && level <= LEVEL_COUNT))
    && !!settings && count(settings.enemyCount) && count(settings.enemySpeed) && count(settings.enemyDamage);
}

export function loadResults(): GameResult[] {
  const results = new Map(unsaved);
  try {
    const storage = localStorage;
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(storagePrefix)) continue;
      try {
        const result: unknown = JSON.parse(storage.getItem(key) ?? 'null');
        if (isResult(result)) results.set(key, result);
      } catch {
        // A damaged record should not hide the rest of the history.
      }
    }
  } catch {
    // The current session still has its results when storage is disabled.
  }
  return [...results.values()];
}

export function campaignProgress(results: readonly GameResult[]) {
  const wins = new Set(results.filter(result => result.outcome === 'won').map(result => result.level));
  let completed = 0;
  while (completed < LEVEL_COUNT && wins.has(completed + 1)) completed++;
  return { completed, level: getLevel(Math.min(completed + 1, LEVEL_COUNT)) };
}

export function summarizeResults(results: readonly GameResult[]) {
  const stats = {
    games: results.length, wins: 0, losses: 0, crystals: 0, crystalBalance: 0,
    bestCrystalStreak: 0, enemiesDefeated: 0, bestEnemyStreak: 0,
  };
  let crystalStreak = 0;
  let enemyStreak = 0;
  for (const result of [...results].sort((a, b) => a.finishedAt - b.finishedAt)) {
    stats.crystals += result.crystals;
    stats.crystalBalance += result.crystals;
    stats.enemiesDefeated += result.enemiesDefeated;
    crystalStreak += result.crystals;
    enemyStreak += result.enemiesDefeated;
    stats.bestCrystalStreak = Math.max(stats.bestCrystalStreak, crystalStreak);
    stats.bestEnemyStreak = Math.max(stats.bestEnemyStreak, enemyStreak);
    if (result.outcome === 'won') {
      stats.wins++;
    } else {
      stats.losses++;
      if (result.level !== undefined) stats.crystalBalance = Math.max(0, stats.crystalBalance - DEFEAT_CRYSTAL_COST);
      crystalStreak = 0;
      enemyStreak = 0;
    }
  }
  return stats;
}
