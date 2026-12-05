import { getLevel, LEVEL_COUNT } from './levels.ts';

export interface GameSettings {
  enemyCount: number;
  enemySpeed: number;
  enemyDamage: number;
}

export const DEFAULT_SETTINGS = { enemyCount: getLevel(1).maxEnemies, enemySpeed: 60, enemyDamage: 5 } as const;
const LEGACY_PRESETS = {
  calm: { enemyCount: 0, enemySpeed: 0, enemyDamage: 0 },
  easy: { enemyCount: 3, enemySpeed: 30, enemyDamage: 2 },
  normal: { ...DEFAULT_SETTINGS, enemyCount: 6 },
} as const;
export type Preset = keyof typeof LEGACY_PRESETS;
export type Difficulty = Preset | GameSettings;

export function resolveDifficulty(difficulty: Difficulty, maxEnemies: number): GameSettings {
  if (typeof difficulty !== 'string') return normalizeSettings(difficulty, maxEnemies);
  const enemyCount = { calm: 0, easy: Math.round(maxEnemies / 2), normal: maxEnemies }[difficulty];
  return { ...LEGACY_PRESETS[difficulty], enemyCount };
}

export function decodeDifficulty(value: unknown): Difficulty {
  if (!value || typeof value !== 'object') return 'normal';
  if ('difficulty' in value) {
    const difficulty = value.difficulty;
    if (difficulty === 'calm' || difficulty === 'easy' || difficulty === 'normal') return difficulty;
    if (difficulty && typeof difficulty === 'object') return normalizeSettings(difficulty, getLevel(LEVEL_COUNT).maxEnemies);
    return 'normal';
  }
  const oldSettings = normalizeSettings(value, LEGACY_PRESETS.normal.enemyCount);
  for (const [name, preset] of Object.entries(LEGACY_PRESETS)) {
    if (preset.enemyCount === oldSettings.enemyCount && preset.enemySpeed === oldSettings.enemySpeed
      && preset.enemyDamage === oldSettings.enemyDamage) return name as Preset;
  }
  return oldSettings;
}

export function normalizeSettings(value: unknown, maxEnemies = DEFAULT_SETTINGS.enemyCount): GameSettings {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const number = (key: keyof GameSettings, max: number, step = 1) => {
    const raw = source[key];
    return typeof raw === 'number' && Number.isFinite(raw)
      ? Math.max(0, Math.min(max, Math.round(raw / step) * step))
      : max;
  };
  return {
    enemyCount: number('enemyCount', maxEnemies),
    enemySpeed: number('enemySpeed', DEFAULT_SETTINGS.enemySpeed, 10),
    enemyDamage: number('enemyDamage', DEFAULT_SETTINGS.enemyDamage),
  };
}
