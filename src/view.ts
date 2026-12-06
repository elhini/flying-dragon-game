import { RULES, dangerRadiiFor } from './game.ts';
import type { GameState, Sprite } from './game.ts';
import { LEVEL_COUNT } from './levels.ts';
import { sizesFor } from './geometry.ts';
import type { Point, Size } from './geometry.ts';

export function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing game element: ${selector}`);
  return found;
}

function place(node: HTMLElement, point: Point, size: Size): void {
  Object.assign(node.style, { left: `${point.x}px`, top: `${point.y}px`, width: `${size.width}px`, height: `${size.height}px` });
}

export function createView() {
  const player = element('#player');
  const pickupHalo = element('.pickup-halo');
  const field = element('#field');
  const won = element('#game-won');
  const dead = element('#game-over');
  const victoryTitle = element('#game-victory-title');
  const nextAction = element('#game-next-action');
  const itemsText = element('#items-scale-text');
  const itemsFill = element('#items-scale-fill');
  const healthText = element('#player-health-scale-text');
  const healthFill = element('#player-health-scale-fill');
  const levelLabel = element('#level-label');
  const items = new Map<number, HTMLDivElement>();
  const enemies = new Map<number, HTMLDivElement>();
  const fires = new Map<number, HTMLDivElement>();
  let previousCollected = 0;
  let pickupPulse: Animation | undefined;

  function sync<T extends { id: number }>(cache: Map<number, HTMLDivElement>, entities: readonly T[], className: string, update: (node: HTMLDivElement, entity: T) => void): void {
    const ids = new Set(entities.map(entity => entity.id));
    for (const [id, node] of cache) {
      if (!ids.has(id)) { node.remove(); cache.delete(id); }
    }
    for (const entity of entities) {
      let node = cache.get(entity.id);
      if (!node) {
        node = document.createElement('div');
        node.className = className;
        node.dataset.id = String(entity.id);
        field.append(node);
        cache.set(entity.id, node);
      }
      update(node, entity);
    }
  }

  const sprite = (node: HTMLDivElement, entity: Sprite, size: Size) => {
    place(node, entity, size);
    node.dataset.type = String(entity.type);
  };

  return {
    render(state: GameState): void {
      field.dataset.terrain = state.terrain;
      const sizes = sizesFor(state.viewport);
      const radii = dangerRadiiFor(sizes);
      place(player, state.player, sizes.player);
      player.style.setProperty('--danger-diameter', `${2 * radii.player}px`);
      player.style.transform = `rotate(${state.player.angle}deg)`;
      player.classList.toggle('finished', state.status !== 'playing');
      player.classList.toggle('dead', state.status === 'dead');
      player.classList.toggle('won', state.status === 'won');
      player.classList.toggle('hitting', state.enemies.some(enemy => enemy.hitting));
      if (state.collected !== previousCollected) {
        pickupPulse?.cancel();
        pickupPulse = state.collected > previousCollected
          ? pickupHalo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' })
          : undefined;
        previousCollected = state.collected;
      }
      won.hidden = state.status !== 'won';
      dead.hidden = state.status !== 'dead';
      if (state.status === 'won') {
        const finalLevel = state.level.number === LEVEL_COUNT;
        victoryTitle.textContent = finalLevel ? 'Глава пройдена!' : 'Ты победил, поздравляю!';
        nextAction.hidden = finalLevel;
      }
      levelLabel.textContent = `Уровень ${state.level.number}`;
      itemsText.textContent = `${state.collected} / ${state.level.crystals}`;
      itemsFill.style.width = `${100 * state.collected / state.level.crystals}%`;
      healthText.textContent = `${state.player.health} / ${RULES.health}`;
      healthFill.style.width = `${100 * state.player.health / RULES.health}%`;
      sync(items, state.items, 'item', (node, item) => sprite(node, item, sizes.item));
      sync(enemies, state.enemies, 'enemy', (node, enemy) => {
        sprite(node, enemy, sizes.enemy);
        node.style.setProperty('--danger-diameter', `${2 * radii.enemy}px`);
        node.style.transform = `rotate(${enemy.angle}deg)`;
        node.classList.toggle('hitting', enemy.hitting);
      });
      sync(fires, state.fires, 'fire', (node, fire) => {
        place(node, fire, sizes.fire);
        const fade = fire.fadingMs === null ? 0 : fire.fadingMs / RULES.fadeMs;
        node.style.opacity = String(fire.fadingMs === null ? Math.min(1, fire.ageMs / 200) : 1 - fade);
        node.style.transform = `scale(${1 + fade})`;
      });
    },
  };
}
