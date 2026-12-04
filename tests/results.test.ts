import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeResults } from '../src/results.ts';
import type { GameResult } from '../src/results.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';

test('crystal and enemy records track their best streaks across defeats independently', () => {
  const game = (finishedAt: number, outcome: GameResult['outcome'], crystals: number, enemiesDefeated: number): GameResult =>
    ({ finishedAt, outcome, crystals, enemiesDefeated, settings: DEFAULT_SETTINGS });
  assert.deepEqual(summarizeResults([
    game(4, 'won', 10, 5), game(2, 'won', 10, 2), game(1, 'won', 10, 1), game(3, 'dead', 3, 1),
  ]), {
    games: 4, wins: 3, losses: 1, crystals: 33, bestCrystalStreak: 23, enemiesDefeated: 9, bestEnemyStreak: 5,
  });
});
