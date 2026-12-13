// Ashen Banner — game orchestration: selection, movement animation, combat
// resolution, abilities, enemy phase, campaign flow and screenshot staging.
import { COLS, ROWS, TILE, CLASSES, HEROES, MAPS } from './data.js';
import { movementRange, pathTo, attackTiles, canHit, combatPreview, rollAttack, unitAt, terrainAt, dist, key } from './rules.js';
import { planEnemyTurn, heraldBrandTarget } from './ai.js';
import { draw, setPhaseHint } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));

const state = {
  mapIndex: 0, map: MAPS[0], units: [], turn: 1, phase: 'player',
  selected: null, hover: null, moveTiles: null, attackTiles: null, abilityTiles: null,
  armedAbility: false, busy: false, over: false, particles: [], floaters: [],
  heroHp: {}, // carries between maps
};

function makeUnit(def, side) {
  const cls = CLASSES[def.cls];
  return {
    id: def.id || def.name + '-' + def.x + '-' + def.y, name: def.name, cls: def.cls, side,
    color: def.color, x: def.x, y: def.y, px: def.x * TILE, py: def.y * TILE,
    hp: side === 'hero' && state.heroHp[def.id] != null ? state.heroHp[def.id] : cls.hp,
    moved: false, acted: false, stunned: false,
  };
}

function loadMap(index, keepHp = true) {
  state.mapIndex = index; state.map = MAPS[index];
  state.turn = 1; state.phase = 'player'; state.over = false; state.busy = false;
  state.selected = null; state.moveTiles = state.attackTiles = state.abilityTiles = null;
  state.armedAbility = false; state.particles = []; state.floaters = [];
  if (!keepHp) state.heroHp = {};
  state.units = [
    ...HEROES.map(h => makeUnit(h, 'hero')),
    ...state.map.foes.map(f => makeUnit(f, 'foe')),
  ];
  $('mission-line').textContent = `${state.map.name} — ${state.map.objective}`;
  $('overlay').hidden = true;
  log(`⚑ ${state.map.name}. ${state.map.objective}`, 'sys');
  refreshPanels();
}

function log(text, kind = '') {
  const li = document.createElement('li');
  li.textContent = text; if (kind) li.className = kind;
  const list = $('log'); list.prepend(li);
  while (list.children.length > 40) list.lastChild.remove();
}

function toast(text) {
  const el = $('toast'); el.textContent = text; el.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { el.hidden = true; }, 1500);
}

function burst(unit, color, n = 16) {
  for (let i = 0; i < n; i++) state.particles.push({
    x: unit.px + TILE / 2, y: unit.py + TILE / 2,
    vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4 - 1,
    r: 2 + Math.random() * 3.5, life: 1, color,
  });
}
function floater(unit, text, color = '#fff', size = 22) {
  state.floaters.push({ x: unit.px + TILE / 2, y: unit.py + 8, text, color, size, life: 1.15 });
}

// ---------- panels ----------
function refreshPanels() {
  $('phase-label').textContent = state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
  $('phase-banner').classList.toggle('enemy', state.phase !== 'player');
  $('turn-label').textContent = `Turn ${state.turn} · Map ${state.mapIndex + 1} of 3`;
  setPhaseHint(state.phase === 'player');
  const order = [...state.units].filter(u => u.hp > 0)
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  $('turn-order').innerHTML = order.map(u =>
    `<li class="${u.side} ${(u.moved && u.acted) || u.stunned ? 'done' : ''} ${state.selected === u ? 'active' : ''}">${u.side === 'hero' ? '◆' : '✦'} ${u.name}</li>`).join('');
  renderUnitPanel();
}

function renderUnitPanel() {
  const u = state.selected || (state.hover && unitAt(state.units, state.hover.x, state.hover.y));
  const row = $('ability-row'); row.innerHTML = '';
  if (!u) {
    $('unit-name').textContent = 'Select a unit';
    $('unit-body').innerHTML = '<p class="muted">Click one of your five heroes. Blue tiles are movement, red tiles weapon range.</p>';
    return;
  }
  const cls = CLASSES[u.cls];
  $('unit-name').textContent = `${u.name} · ${cls.label}`;
  const ground = terrainAt(state.map, u.x, u.y);
  $('unit-body').innerHTML = `
    <div class="hpbar ${u.hp / cls.hp <= 0.35 ? 'low' : ''}"><i style="width:${100 * u.hp / cls.hp}%"></i></div>
    <div class="stat-grid">
      <div class="stat"><b>${u.hp}/${cls.hp}</b><span>Health</span></div>
      <div class="stat"><b>${cls.atk}</b><span>Attack</span></div>
      <div class="stat"><b>${cls.def}</b><span>Defence</span></div>
      <div class="stat"><b>${cls.move}</b><span>Move</span></div>
      <div class="stat"><b>${cls.range[0]}–${cls.range[1]}</b><span>Range</span></div>
      <div class="stat"><b>${cls.spd}</b><span>Speed</span></div>
      <div class="stat"><b>${ground.name}</b><span>Ground</span></div>
      <div class="stat"><b>${u.stunned ? 'Stunned' : u.acted ? 'Acted' : 'Ready'}</b><span>Status</span></div>
    </div>
    <p class="muted">${cls.weapon}${cls.ability ? ` · <b>${cls.ability}</b> — ${cls.abilityText}` : ''}</p>`;
  if (state.selected === u && u.side === 'hero' && state.phase === 'player' && !state.busy) {
    if (!u.acted && cls.ability) {
      const b = document.createElement('button');
      b.className = 'ability' + (state.armedAbility ? ' armed' : '');
      b.textContent = `✦ ${cls.ability}${state.armedAbility ? ' — pick a target' : ''}`;
      b.onclick = () => armAbility();
      row.appendChild(b);
    }
    if (!(u.moved && u.acted)) {
      const w = document.createElement('button');
      w.textContent = 'Wait (W)'; w.onclick = () => waitUnit(u);
      row.appendChild(w);
    }
  }
}

function renderPreview(attacker, defender, opts = {}) {
  const p = combatPreview(state.map, attacker, defender, opts);
  const counter = p.counter
    ? `<tr><th>Counter</th><td class="big">${p.counter.hit}%</td><td class="big">${p.counter.damage}</td><td>${defender.name} strikes back</td></tr>` : '';
  $('preview-body').innerHTML = `
    <table>
      <tr><th></th><th>Hit</th><th>Damage</th><th></th></tr>
      <tr><th>${attacker.name} → ${defender.name}</th><td class="big">${p.hit}%</td><td class="big">${p.damage}${p.lethal ? ' ☠' : ''}</td><td>${p.crit}% crit</td></tr>
      ${counter}
    </table>
    ${p.reasons.length ? `<p class="why">${p.reasons.join(' · ')}</p>` : ''}`;
}

// ---------- selection & overlays ----------
function select(unit) {
  state.selected = unit; state.armedAbility = false; state.abilityTiles = null;
  state.moveTiles = unit && !unit.moved ? movementRange(state.map, state.units, unit) : null;
  state.attackTiles = unit && !unit.acted ? attackTiles(state.map, unit) : null;
  if (unit) sfx.select();
  refreshPanels();
}

function armAbility() {
  const u = state.selected; if (!u) return;
  state.armedAbility = !state.armedAbility;
  if (!state.armedAbility) { state.abilityTiles = null; refreshPanels(); return; }
  if (u.cls === 'mage') { // Emberfall: any tile within 3
    state.abilityTiles = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
      if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 3) state.abilityTiles.push({ x, y });
  } else if (u.cls === 'cleric') { // Mend: allies within 3
    state.abilityTiles = state.units.filter(a => a.side === 'hero' && a.hp > 0 && dist(a, u) <= 3)
      .map(a => ({ x: a.x, y: a.y }));
  } else {
    state.abilityTiles = attackTiles(state.map, u);
  }
  refreshPanels();
}

function waitUnit(u) {
  u.moved = true; u.acted = true;
  log(`${u.name} holds position.`);
  select(null); checkAutoEnd();
}

// ---------- animation & combat ----------
async function animateMove(unit, path) {
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    for (let i = 1; i <= 8; i++) {
      unit.px = fromX + (step.x * TILE - fromX) * i / 8;
      unit.py = fromY + (step.y * TILE - fromY) * i / 8;
      await wait(22);
    }
    unit.x = step.x; unit.y = step.y;
  }
  unit.px = unit.x * TILE; unit.py = unit.y * TILE;
}

async function dealDamage(attacker, defender, opts = {}) {
  const preview = combatPreview(state.map, attacker, defender, opts);
  const roll = opts.alwaysHit ? { hit: true, crit: false, damage: preview.damage } : rollAttack(preview);
  if (!roll.hit) {
    floater(defender, 'MISS', '#bfe9f7', 20); sfx.miss();
    log(`${attacker.name} misses ${defender.name} — ${preview.reasons[0] || 'the blow goes wide'}.`, defender.side === 'hero' ? 'good' : 'bad');
    await wait(420); return false;
  }
  defender.hp = Math.max(0, defender.hp - roll.damage);
  floater(defender, `${roll.crit ? 'CRIT ' : ''}−${roll.damage}`, roll.crit ? '#ffd24c' : '#ff8a7a', roll.crit ? 28 : 23);
  burst(defender, defender.side === 'hero' ? '#5ec8e6' : '#ff7a3c');
  sfx.hit();
  log(`${attacker.name} hits ${defender.name} for ${roll.damage}${roll.crit ? ' (critical!)' : ''}.`, defender.side === 'foe' ? 'good' : 'bad');
  await wait(460);
  if (defender.hp <= 0) {
    floater(defender, 'FALLEN', '#e8b64c', 24); burst(defender, '#e8b64c', 26); sfx.death();
    log(`${defender.name} falls!`, defender.side === 'foe' ? 'good' : 'bad');
    await wait(420);
  }
  return true;
}

async function strike(attacker, defender, opts = {}) {
  if (attacker.cls === 'archer') sfx.bow();
  else if (attacker.cls === 'mage' || attacker.cls === 'cultist' || attacker.cls === 'boss') sfx.fire();
  else sfx.sword();
  const hit = await dealDamage(attacker, defender, opts);
  if (hit && opts.stun && defender.hp > 0) {
    defender.stunned = true; floater(defender, 'STUNNED', '#ffe9a8', 19); sfx.stun();
    log(`${defender.name} is stunned and loses its next turn.`, 'good');
    await wait(380);
  }
  if (opts.splash) {
    for (const other of state.units.filter(u => u.side === defender.side && u !== defender && u.hp > 0 && dist(u, defender) === 1)) {
      other.hp = Math.max(0, other.hp - opts.splash);
      floater(other, `−${opts.splash}`, '#ffd24c', 19); burst(other, '#ffd24c', 8);
      log(`Volley splashes ${other.name} for ${opts.splash}.`, 'good');
    }
    await wait(380);
  }
  // Counterattack, if the defender lives and can reach.
  if (!opts.noCounter && defender.hp > 0 && canHit(state.map, defender, attacker)) {
    log(`${defender.name} counterattacks!`);
    await dealDamage(defender, attacker, { noCounter: true });
  }
  refreshPanels();
}

function checkEnd() {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  const foes = state.units.filter(u => u.side === 'foe' && u.hp > 0);
  if (!foes.length && !state.over) { state.over = true; victory(); return true; }
  if (!heroes.length && !state.over) { state.over = true; defeat(); return true; }
  return false;
}

function victory() {
  sfx.victory();
  for (const h of state.units.filter(u => u.side === 'hero'))
    state.heroHp[h.id] = h.hp > 0 ? Math.min(CLASSES[h.cls].hp, h.hp + 10) : Math.ceil(CLASSES[h.cls].hp / 2);
  const last = state.mapIndex >= MAPS.length - 1;
  $('overlay-title').textContent = last ? '⚑ THE BANNER ENDURES' : 'Victory!';
  $('overlay-text').textContent = last
    ? `The Ashen Herald is ash on the wind. In ${state.turn} turns on the final map, five heroes carried the banner through three battles — and it still flies.`
    : `${state.map.name} is yours in ${state.turn} turns. The wounded are tended (+10 HP); the fallen rise at half strength. The Host gathers again…`;
  $('overlay-btn').textContent = last ? 'Play again' : 'Next map ▸';
  $('overlay-btn').onclick = () => { $('overlay').hidden = true; loadMap(last ? 0 : state.mapIndex + 1, !last); };
  $('overlay').hidden = false;
  log('Victory — the field is yours.', 'sys');
}
function defeat() {
  sfx.defeat();
  $('overlay-title').textContent = 'The banner falls';
  $('overlay-text').textContent = 'Ash covers the field. But banners are raised again — rethink the ground: forests hide, hills reach, ruins blunt, and a stunned brute is a harmless one.';
  $('overlay-btn').textContent = 'Retry this map';
  $('overlay-btn').onclick = () => { $('overlay').hidden = true; loadMap(state.mapIndex); };
  $('overlay').hidden = false;
}

function checkAutoEnd() {
  if (state.phase !== 'player' || state.over) return;
  const ready = state.units.some(u => u.side === 'hero' && u.hp > 0 && !(u.moved && u.acted));
  if (!ready) endPlayerPhase();
}

// ---------- player actions ----------
async function playerMove(unit, tile) {
  state.busy = true;
  const path = pathTo(state.moveTiles, tile.x, tile.y);
  state.moveTiles = null; state.attackTiles = null;
  sfx.move();
  await animateMove(unit, path);
  unit.moved = true; state.busy = false;
  log(`${unit.name} moves to ${terrainAt(state.map, unit.x, unit.y).name.toLowerCase()}.`);
  select(unit);
  if (unit.acted) { select(null); checkAutoEnd(); }
}

async function playerAct(unit, target, tile) {
  state.busy = true;
  const ability = state.armedAbility;
  state.armedAbility = false; state.abilityTiles = null; state.attackTiles = null; state.moveTiles = null;
  if (ability && unit.cls === 'mage') { // Emberfall cross
    sfx.fire();
    const caught = state.units.filter(u => u.side === 'foe' && u.hp > 0 && dist(u, tile) <= 1);
    for (const foe of caught) {
      foe.hp = Math.max(0, foe.hp - 8);
      floater(foe, '−8 🔥', '#ffb03c', 22); burst(foe, '#ff7a3c', 18);
      log(`Emberfall burns ${foe.name} for 8.`, 'good');
      if (foe.hp <= 0) { floater(foe, 'FALLEN', '#e8b64c', 24); sfx.death(); }
    }
    if (!caught.length) log('Emberfall scorches empty ground.');
    await wait(560);
  } else if (ability && unit.cls === 'cleric' && target && target.side === 'hero') {
    const healed = Math.min(14, CLASSES[target.cls].hp - target.hp);
    target.hp += healed; floater(target, `+${healed}`, '#a8e063', 24); burst(target, '#a8e063', 14); sfx.heal();
    log(`Fen mends ${target.name} for ${healed}.`, 'good');
    await wait(500);
  } else if (target) {
    const opts = {};
    if (ability && unit.cls === 'knight') { opts.scale = 0.6; opts.stun = true; }
    if (ability && unit.cls === 'archer') opts.splash = 4;
    await strike(unit, target, opts);
  }
  unit.acted = true; state.busy = false;
  refreshPanels();
  if (checkEnd()) return;
  if (ability && unit.cls === 'scout') { unit.moved = false; select(unit); log('Wren dashes — move again!'); return; }
  if (!unit.moved) { select(unit); return; }
  select(null); checkAutoEnd();
}

// ---------- enemy phase ----------
async function endPlayerPhase() {
  if (state.phase !== 'player' || state.busy || state.over) return;
  select(null);
  state.phase = 'enemy'; state.busy = true;
  toast('ENEMY PHASE'); sfx.phase(); refreshPanels();
  await wait(750);
  const foes = state.units.filter(u => u.side === 'foe' && u.hp > 0)
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  for (const foe of foes) {
    if (foe.hp <= 0 || state.over) continue;
    if (foe.stunned) {
      foe.stunned = false; floater(foe, 'STUNNED', '#ffe9a8', 18);
      log(`${foe.name} reels, stunned, and loses its turn.`, 'good');
      await wait(550); continue;
    }
    state.selected = foe; refreshPanels();
    const brand = foe.cls === 'boss' ? heraldBrandTarget(state.units, foe) : null;
    if (brand) {
      sfx.fire();
      log('The Ashen Herald brands the clustered heroes!', 'bad');
      for (const hero of brand.caught) {
        hero.hp = Math.max(0, hero.hp - 7);
        floater(hero, '−7 🔥', '#ff8a7a', 22); burst(hero, '#ff4a6a', 16);
        if (hero.hp <= 0) { floater(hero, 'FALLEN', '#e8b64c', 24); sfx.death(); }
      }
      await wait(650);
      if (checkEnd()) break;
      continue;
    }
    const plan = planEnemyTurn(state.map, state.units, foe);
    if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y)) {
      const range = movementRange(state.map, state.units, foe);
      await animateMove(foe, pathTo(range, plan.moveTo.x, plan.moveTo.y));
    }
    if (plan.target && plan.target.hp > 0 && canHit(state.map, foe, plan.target)) {
      await strike(foe, plan.target);
      if (checkEnd()) break;
    } else {
      await wait(240);
    }
    refreshPanels();
  }
  state.selected = null; state.busy = false;
  if (state.over) return;
  state.turn++;
  state.phase = 'player';
  for (const u of state.units) { u.moved = false; u.acted = false; }
  toast(`TURN ${state.turn}`); sfx.phase();
  log(`— Turn ${state.turn}: your move, commander.`, 'sys');
  refreshPanels();
}

// ---------- input ----------
function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) * COLS * TILE / rect.width / TILE);
  const y = Math.floor((e.clientY - rect.top) * ROWS * TILE / rect.height / TILE);
  return { x, y };
}

canvas.addEventListener('mousemove', e => {
  state.hover = tileFromEvent(e);
  const sel = state.selected;
  const target = unitAt(state.units, state.hover.x, state.hover.y);
  if (sel && target && target.side === 'foe' && !sel.acted && canHit(state.map, sel, target)) {
    const opts = state.armedAbility && sel.cls === 'knight' ? { scale: 0.6 } : {};
    renderPreview(sel, target, opts);
  }
  renderUnitPanel();
});

canvas.addEventListener('click', async e => {
  if (state.busy || state.over || state.phase !== 'player') return;
  const tile = tileFromEvent(e);
  const clicked = unitAt(state.units, tile.x, tile.y);
  const sel = state.selected;
  if (sel) {
    if (state.armedAbility) {
      const inAbility = state.abilityTiles && state.abilityTiles.some(t => t.x === tile.x && t.y === tile.y);
      if (sel.cls === 'mage' && inAbility) return playerAct(sel, null, tile);
      if (sel.cls === 'cleric' && clicked && clicked.side === 'hero' && inAbility) return playerAct(sel, clicked, tile);
      if (clicked && clicked.side === 'foe' && canHit(state.map, sel, clicked)) return playerAct(sel, clicked, tile);
      if (sel.cls === 'scout') { state.armedAbility = false; } // dash arms after the strike
    }
    if (clicked && clicked.side === 'foe' && !sel.acted && canHit(state.map, sel, clicked)) {
      if (sel.cls === 'scout' && state.armedAbility) { /* dash flag consumed in playerAct */ }
      return playerAct(sel, clicked, tile);
    }
    if (!sel.moved && state.moveTiles && state.moveTiles.has(key(tile.x, tile.y)) && !clicked) {
      return playerMove(sel, tile);
    }
  }
  if (clicked && clicked.side === 'hero' && !(clicked.moved && clicked.acted)) select(clicked);
  else if (clicked) { state.selected = null; state.moveTiles = state.attackTiles = null; state.hover = tile; refreshPanels(); }
  else select(null);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter') endPlayerPhase();
  else if (e.key === 'Tab') {
    e.preventDefault();
    const ready = state.units.filter(u => u.side === 'hero' && u.hp > 0 && !(u.moved && u.acted));
    if (ready.length) select(ready[(ready.indexOf(state.selected) + 1) % ready.length]);
  }
  else if (e.key === 'w' || e.key === 'W') { if (state.selected) waitUnit(state.selected); }
  else if (e.key === 'h' || e.key === 'H') $('help').hidden = !$('help').hidden;
  else if (e.key === 'm' || e.key === 'M') $('btn-mute').textContent = toggleMute() ? '♪ Muted' : '♪ Sound';
  else if (e.key === 'r' || e.key === 'R') loadMap(state.mapIndex);
  else if (e.key === 'Escape') select(null);
});
$('btn-end').onclick = endPlayerPhase;
$('btn-restart').onclick = () => loadMap(state.mapIndex);
$('btn-help').onclick = () => { $('help').hidden = false; };
$('help-close').onclick = () => { $('help').hidden = true; };
$('btn-mute').onclick = () => { $('btn-mute').textContent = toggleMute() ? '♪ Muted' : '♪ Sound'; };

// ---------- screenshot staging (?shot=cover|battle|ability|victory) ----------
function stageShot(name) {
  if (name === 'cover') {
    // Mid-battle tableau: Bram selected on the ford, ranges showing, preview up.
    const bram = state.units.find(u => u.id === 'bram');
    bram.x = 4; bram.y = 4; bram.px = 4 * TILE; bram.py = 4 * TILE;
    const sella = state.units.find(u => u.id === 'sella');
    sella.x = 2; sella.y = 2; sella.px = 2 * TILE; sella.py = 2 * TILE;
    const odile = state.units.find(u => u.id === 'odile');
    odile.x = 2; odile.y = 6; odile.px = 2 * TILE; odile.py = 6 * TILE;
    state.turn = 3;
    select(bram);
    const foe = state.units.find(u => u.side === 'foe' && u.x === 8);
    if (foe) { foe.x = 6; foe.y = 4; foe.px = 6 * TILE; foe.py = 4 * TILE; foe.hp = 17; renderPreview(bram, foe); }
    log('Bram holds the ford. Sella, the hill — shoot from there!', 'sys');
    log('Sella hits Cultist for 9 (critical!).', 'good');
    log('Husk misses Bram — Forest cover: −20% to be hit.', 'good');
  } else if (name === 'battle') {
    loadMap(1);
    const wren = state.units.find(u => u.id === 'wren');
    wren.x = 6; wren.y = 4; wren.px = 6 * TILE; wren.py = 4 * TILE;
    const bram = state.units.find(u => u.id === 'bram');
    bram.x = 5; bram.y = 5; bram.px = 5 * TILE; bram.py = 5 * TILE; bram.hp = 21;
    state.turn = 4;
    select(wren);
    const foe = state.units.find(u => u.side === 'foe' && u.cls === 'brute');
    if (foe) { foe.x = 8; foe.y = 5; foe.px = 8 * TILE; foe.py = 5 * TILE; foe.hp = 28; }
    log('Wren slips through the ruins — Dash ready after the cut.', 'sys');
    log('Brute hits Bram for 6. Ruins: −3 damage.', 'bad');
  } else if (name === 'ability') {
    loadMap(2);
    const odile = state.units.find(u => u.id === 'odile');
    odile.x = 5; odile.y = 4; odile.px = 5 * TILE; odile.py = 4 * TILE;
    const bram = state.units.find(u => u.id === 'bram');
    bram.x = 6; bram.y = 3; bram.px = 6 * TILE; bram.py = 3 * TILE; bram.hp = 26;
    state.turn = 6;
    select(odile); armAbility();
    log('Odile raises the Cinder Staff — Emberfall will burn the cross!', 'sys');
    log('The Ashen Herald brands the clustered heroes!', 'bad');
  } else if (name === 'victory') {
    loadMap(2);
    state.turn = 9;
    for (const foe of state.units.filter(u => u.side === 'foe')) foe.hp = 0;
    const bram = state.units.find(u => u.id === 'bram');
    bram.x = 7; bram.y = 4; bram.px = 7 * TILE; bram.py = 4 * TILE;
    victory();
  }
}

// ---------- main loop ----------
function frame(time) {
  state.particles = state.particles.filter(p => (p.life -= 0.022) > 0);
  for (const p of state.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; }
  state.floaters = state.floaters.filter(f => (f.life -= 0.016) > 0);
  for (const f of state.floaters) f.y -= 0.55;
  draw(ctx, state, time);
  requestAnimationFrame(frame);
}

loadMap(0, false);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);
