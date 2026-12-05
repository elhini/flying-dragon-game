import { test, expect } from '@playwright/test';
import { expectOfflineReady, holdKey, openGame, restartGame } from './fixtures.ts';

test('the home screen retains levels, totals and the crystal balance offline', async ({ context, page }) => {
  const later = new Date(Date.now() + 60_000);
  const stat = (name: string) => page.locator(`[data-stat="${name}"]`);
  await openGame(page, {
    items: [{ x: 900, y: 310 }],
    enemies: [{ x: 605, y: 150 }, ...Array.from({ length: 5 }, () => ({ x: 1100, y: 600 }))],
  }, false);
  await expect(stat('games')).toHaveText('0');
  await page.getByRole('button', { name: 'Играть', exact: true }).click();
  await page.keyboard.press('Space');
  await page.clock.runFor(400);
  await expect(page.locator('.enemy')).toHaveCount(4);
  await holdKey(page, 'ArrowRight', 2000);
  await expect(page.locator('#game-won')).toBeVisible();
  await page.clock.runFor(3000);
  await page.getByRole('button', { name: 'Главный экран' }).click();
  await expect(stat('games')).toHaveText('1');
  await expect(stat('wins')).toHaveText('1');
  await expect(stat('crystalBalance')).toHaveText('10');
  await expect(stat('bestCrystalStreak')).toHaveText('10');
  await expect(stat('enemiesDefeated')).toHaveText('1');
  await expect(stat('bestEnemyStreak')).toHaveText('1');

  const defeat = await context.newPage();
  await openGame(defeat, { level: 2, items: [{ x: 1100, y: 600 }], enemies: [{ x: 650, y: 310 }] });
  await defeat.clock.setSystemTime(later);
  await holdKey(defeat, 'ArrowRight', 1600);
  await expect(defeat.locator('#game-over')).toBeVisible();
  await restartGame(defeat, 'click', 2);
  await defeat.close();

  await expectOfflineReady(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Драконьи камни' })).toBeVisible();
  await expect(page.locator('#home-progress')).toHaveText('Уровней пройдено 1 из 5');
  await expect(page.getByRole('slider', { name: 'Количество врагов' })).toHaveAttribute('max', '6');
  await expect(page.getByRole('button', { name: 'Продолжить с уровня 2' })).toBeVisible();
  await expect(page.locator('.stats-grid dt').nth(3)).toHaveText('Кристаллов');
  for (const [name, value] of Object.entries({
    games: '2', wins: '1', losses: '1', crystals: '10', crystalBalance: '5',
    bestCrystalStreak: '10', enemiesDefeated: '1', bestEnemyStreak: '1',
  })) {
    await expect(stat(name)).toHaveText(value);
  }
});
