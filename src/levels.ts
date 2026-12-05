export const LEVEL_COUNT = 5;

export function getLevel(number: number) {
  const maxEnemies = number + 4;
  return { number, maxEnemies, crystals: 2 * maxEnemies };
}

export type Level = ReturnType<typeof getLevel>;
