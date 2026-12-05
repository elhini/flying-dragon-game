import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaignProgress, summarizeResults } from '../src/results.ts';
import type { GameResult } from '../src/results.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';

test('crystal and enemy records track their best streaks across defeats independently', () => {
  const game = (finishedAt: number, outcome: GameResult['outcome'], crystals: number, enemiesDefeated: number): GameResult =>
    ({ finishedAt, outcome, crystals, enemiesDefeated, settings: DEFAULT_SETTINGS });
  assert.deepEqual(summarizeResults([
    game(4, 'won', 10, 5), game(2, 'won', 10, 2), game(1, 'won', 10, 1), game(3, 'dead', 3, 1),
  ]), {
    games: 4, wins: 3, losses: 1, crystals: 33, crystalBalance: 33,
    bestCrystalStreak: 23, enemiesDefeated: 9, bestEnemyStreak: 5,
  });
});

test('old wins preserve collected crystals and only consecutive level wins unlock progress', () => {
  const win: GameResult = { finishedAt: 1, outcome: 'won', crystals: 10, enemiesDefeated: 0, settings: DEFAULT_SETTINGS };
  assert.deepEqual(campaignProgress([win, { ...win, level: 2 }]), {
    completed: 0, level: { number: 1, maxEnemies: 5, crystals: 10 },
  });
  assert.deepEqual(campaignProgress([win, { ...win, level: 1 }, { ...win, level: 1 }]), {
    completed: 1, level: { number: 2, maxEnemies: 6, crystals: 12 },
  });
});

test('a defeat deducts up to five crystals from the balance after crediting the attempt', () => {
  const loss: GameResult = { level: 1, finishedAt: 1, outcome: 'dead', crystals: 2, enemiesDefeated: 0, settings: DEFAULT_SETTINGS };
  assert.equal(summarizeResults([loss]).crystalBalance, 0);
  const win: GameResult = { ...loss, outcome: 'won', crystals: 10, finishedAt: 2 };
  const stats = summarizeResults([{ ...loss, level: 2, finishedAt: 3 }, win, loss]);
  assert.equal(stats.crystalBalance, 7);
  assert.equal(stats.crystals, 14);
});
