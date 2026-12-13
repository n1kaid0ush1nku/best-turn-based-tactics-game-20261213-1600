// Pure tactics rules: movement flood-fill, weapon ranges, combat maths.
import { COLS, ROWS, TERRAIN, CLASSES } from './data.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (map, x, y) => TERRAIN[map.grid[y][x]] || TERRAIN['.'];
export const unitAt = (units, x, y) => units.find(u => u.hp > 0 && u.x === x && u.y === y);

// Dijkstra over terrain costs; foes block passage, allies may be passed through.
export function movementRange(map, units, unit) {
  const budget = CLASSES[unit.cls].move;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(map, x, y).cost;
      if (step >= 99) continue;
      const occupant = unitAt(units, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        queue.push({ x, y, cost });
      }
    }
  }
  // Cannot end the move on an occupied tile.
  for (const [k, tile] of [...best]) {
    const occupant = unitAt(units, tile.x, tile.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && range.has(k)) { const t = range.get(k); path.unshift({ x: t.x, y: t.y }); k = t.from; }
  return path;
}

// Hills extend ranged weapons by one tile — positioning that matters.
export function weaponRange(map, unit, from = unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = hi > 1 && terrainAt(map, from.x, from.y).rangeBonus ? 1 : 0;
  return [lo, hi + bonus];
}

export function attackTiles(map, unit, from = unit) {
  const [lo, hi] = weaponRange(map, unit, from);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

export function canHit(map, attacker, defender, from = attacker) {
  const [lo, hi] = weaponRange(map, attacker, from);
  const d = Math.abs(defender.x - from.x) + Math.abs(defender.y - from.y);
  return d >= lo && d <= hi;
}

// The full preview the player sees before committing — and why a shot misses.
export function combatPreview(map, attacker, defender, opts = {}) {
  const aCls = CLASSES[attacker.cls], dCls = CLASSES[defender.cls];
  const ground = terrainAt(map, defender.x, defender.y);
  const power = opts.power ?? aCls.atk;
  const damage = Math.max(1, Math.round(power * (opts.scale ?? 1)) - dCls.def - ground.def);
  const hit = Math.max(35, Math.min(100, 92 + (aCls.spd - dCls.spd) * 2 - ground.evade));
  const crit = Math.max(0, (aCls.spd - dCls.spd) * 2);
  const reasons = [];
  if (ground.evade) reasons.push(`${ground.name} cover: −${ground.evade}% to be hit`);
  if (ground.def) reasons.push(`${ground.name}: −${ground.def} damage`);
  if (aCls.spd > dCls.spd) reasons.push(`${attacker.name} is faster: +${(aCls.spd - dCls.spd) * 2}% hit, ${crit}% crit`);
  const counter = !opts.noCounter && canHit(map, defender, attacker)
    ? combatPreview(map, defender, attacker, { noCounter: true }) : null;
  return { damage, hit, crit, reasons, counter, lethal: damage >= defender.hp };
}

export function rollAttack(preview, rng = Math.random) {
  if (rng() * 100 >= preview.hit) return { hit: false, damage: 0, crit: false };
  const crit = rng() * 100 < preview.crit;
  return { hit: true, crit, damage: crit ? Math.round(preview.damage * 1.6) : preview.damage };
}
