// Enemy AI: score every reachable tile × target, prefer kills, weak heroes,
// good ground; the Herald also splashes Emberfall-style when heroes cluster.
import { CLASSES } from './data.js';
import { movementRange, canHit, combatPreview, terrainAt, dist } from './rules.js';

export function planEnemyTurn(map, units, foe) {
  const heroes = units.filter(u => u.side === 'hero' && u.hp > 0);
  if (!heroes.length) return { moveTo: { x: foe.x, y: foe.y }, target: null };
  const range = movementRange(map, units, foe);
  let best = null;
  for (const tile of range.values()) {
    const groundBonus = terrainAt(map, tile.x, tile.y).evade / 4 + terrainAt(map, tile.x, tile.y).def * 2;
    for (const hero of heroes) {
      if (!canHit(map, foe, hero, tile)) continue;
      const preview = combatPreview(map, foe, hero);
      let score = preview.damage * (preview.hit / 100) * 3 + groundBonus;
      if (preview.lethal) score += 60;                       // finish the wounded
      score += (1 - hero.hp / CLASSES[hero.cls].hp) * 14;     // focus fire
      if (hero.cls === 'cleric' || hero.cls === 'mage') score += 7; // hunt the back line
      if (preview.counter) score -= preview.counter.damage * 0.7;
      if (!best || score > best.score) best = { moveTo: tile, target: hero, score };
    }
  }
  if (best) return best;
  // No shot: advance on the nearest hero, favouring cover on the way.
  let advance = null;
  for (const tile of range.values()) {
    const nearest = Math.min(...heroes.map(h => dist(tile, h)));
    const score = -nearest * 4 + terrainAt(map, tile.x, tile.y).evade / 5;
    if (!advance || score > advance.score) advance = { moveTo: tile, target: null, score };
  }
  return advance;
}

// The Herald brands a cross when two or more heroes stand together.
export function heraldBrandTarget(units, boss) {
  const heroes = units.filter(u => u.side === 'hero' && u.hp > 0 && dist(u, boss) <= 3);
  for (const hero of heroes) {
    const caught = heroes.filter(h => dist(h, hero) <= 1);
    if (caught.length >= 2) return { centre: hero, caught };
  }
  return null;
}
