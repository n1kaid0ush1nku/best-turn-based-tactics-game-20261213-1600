// Canvas rendering: painted terrain, distinct unit silhouettes, range overlays
// that never hide the board, floating combat text and particle bursts.
import { COLS, ROWS, TILE, CLASSES } from './data.js';
import { key } from './rules.js';

const TERRAIN_FILL = { '.': ['#4a5d3a', '#435636'], 'F': ['#37502f', '#31482b'], 'H': ['#6b6242', '#635a3c'], '~': ['#2a5a7a', '#26526f'], 'R': ['#5c5548', '#544e42'], '=': ['#7a6a4a', '#716142'], '^': ['#6a6f7a', '#60656f'] };

function seeded(x, y, n) { let s = (x * 73856093) ^ (y * 19349663) ^ (n * 83492791); s = (s ^ (s >> 13)) * 1274126177; return ((s ^ (s >> 16)) >>> 0) / 4294967295; }

function drawTerrain(ctx, map, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = map.grid[y][x], px = x * TILE, py = y * TILE;
    ctx.fillStyle = TERRAIN_FILL[ch][(x + y) % 2];
    ctx.fillRect(px, py, TILE, TILE);
    if (ch === '.') { // grass flecks
      ctx.fillStyle = '#5a7048';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 6 + seeded(x, y, i) * 58, py + 8 + seeded(y, x, i) * 54, 3, 6);
    } else if (ch === 'F') { // pines
      for (const [ox, oy, s] of [[18, 30, 1], [46, 24, 0.8], [34, 48, 0.9]]) {
        ctx.fillStyle = '#4a3620'; ctx.fillRect(px + ox - 2, py + oy + 12 * s, 4, 8);
        ctx.fillStyle = '#22401e';
        for (let i = 0; i < 3; i++) {
          const w = (22 - i * 5) * s, ty = py + oy + 12 * s - i * 11 * s;
          ctx.beginPath(); ctx.moveTo(px + ox - w / 2, ty); ctx.lineTo(px + ox + w / 2, ty); ctx.lineTo(px + ox, ty - 16 * s); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#2e5a28';
        ctx.beginPath(); ctx.moveTo(px + ox - 6 * s, py + oy - 8 * s); ctx.lineTo(px + ox + 6 * s, py + oy - 8 * s); ctx.lineTo(px + ox, py + oy - 22 * s); ctx.closePath(); ctx.fill();
      }
    } else if (ch === 'H') { // hill mound
      ctx.fillStyle = '#7d7350';
      ctx.beginPath(); ctx.ellipse(px + 36, py + 46, 28, 16, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#8f845c';
      ctx.beginPath(); ctx.ellipse(px + 36, py + 44, 19, 11, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#a89a6c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 22, py + 40); ctx.lineTo(px + 36, py + 30); ctx.lineTo(px + 50, py + 40); ctx.stroke();
    } else if (ch === '~') { // animated river
      ctx.strokeStyle = '#7fc4e8'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.75;
      for (let i = 0; i < 3; i++) {
        const wy = py + 16 + i * 20, off = Math.sin(time / 500 + x + i) * 4;
        ctx.beginPath(); ctx.moveTo(px + 8 + off, wy);
        ctx.quadraticCurveTo(px + 26 + off, wy - 6, px + 42 + off, wy);
        ctx.quadraticCurveTo(px + 54 + off, wy + 5, px + 64 + off, wy); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (ch === 'R') { // broken columns
      ctx.fillStyle = '#8a8172';
      ctx.fillRect(px + 12, py + 18, 10, 38); ctx.fillRect(px + 46, py + 28, 10, 28);
      ctx.fillStyle = '#a39a86';
      ctx.fillRect(px + 9, py + 13, 16, 7); ctx.fillRect(px + 43, py + 23, 16, 7);
      ctx.fillRect(px + 26, py + 52, 22, 8);
      ctx.strokeStyle = '#6e6656'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 12, py + 18, 10, 38);
    } else if (ch === '=') { // ford stones
      ctx.fillStyle = '#9a8a68';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(px + 12 + seeded(x, y, i) * 48, py + 12 + seeded(y, x, i) * 48, 8, 5, 0, 0, 7); ctx.fill(); }
    } else if (ch === '^') { // peak
      ctx.fillStyle = '#848a96';
      ctx.beginPath(); ctx.moveTo(px + 6, py + 62); ctx.lineTo(px + 36, py + 8); ctx.lineTo(px + 66, py + 62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef2f8';
      ctx.beginPath(); ctx.moveTo(px + 27, py + 24); ctx.lineTo(px + 36, py + 8); ctx.lineTo(px + 45, py + 24); ctx.lineTo(px + 36, py + 30); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20,16,28,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}

function drawOverlays(ctx, state) {
  const { moveTiles, attackTiles, abilityTiles, hover, selected } = state;
  if (moveTiles) for (const t of moveTiles.values()) {
    ctx.fillStyle = 'rgba(94,200,230,0.34)';
    ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(160,230,250,0.8)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
  }
  const paint = (tiles, fill, stroke) => {
    if (!tiles) return;
    for (const t of tiles) {
      ctx.fillStyle = fill; ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  };
  paint(attackTiles, 'rgba(255,70,60,0.30)', 'rgba(255,150,130,0.85)');
  paint(abilityTiles, 'rgba(255,170,60,0.36)', 'rgba(255,210,120,0.9)');
  if (hover) {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
    ctx.strokeRect(hover.x * TILE + 2, hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (selected) {
    ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3.5;
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(selected.x * TILE + 2, selected.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.setLineDash([]);
  }
}

// One silhouette per class — readable at a glance, hero colour vs ashen red.
function drawFigure(ctx, unit, cx, cy, time) {
  const bob = Math.sin(time / 420 + unit.x * 2 + unit.y) * 1.6;
  const hero = unit.side === 'hero';
  const body = hero ? unit.color : (unit.cls === 'boss' ? '#8a1f2d' : '#5c3a42');
  const dark = hero ? '#26324a' : '#2c1a20';
  ctx.save(); ctx.translate(cx, cy + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 24, 17, 6, 0, 0, 7); ctx.fill();
  const cloak = () => { ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-13, 24); ctx.quadraticCurveTo(-16, -6, 0, -12); ctx.quadraticCurveTo(16, -6, 13, 24); ctx.closePath(); ctx.fill(); };
  const torso = () => { ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-10, 22); ctx.lineTo(-8, -6); ctx.quadraticCurveTo(0, -11, 8, -6); ctx.lineTo(10, 22); ctx.closePath(); ctx.fill(); };
  const head = (skin = hero ? '#f2c99a' : '#c9b8a8') => { ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -16, 8, 0, 7); ctx.fill(); };
  switch (unit.cls) {
    case 'knight': case 'husk': {
      cloak(); torso();
      ctx.fillStyle = '#c8d2dc'; ctx.beginPath(); ctx.arc(0, -17, 9, Math.PI, 0); ctx.fill(); ctx.fillRect(-9, -17, 18, 5);
      ctx.fillStyle = hero ? '#e8b64c' : '#7a2a2a'; ctx.fillRect(-2, -30, 4, 12); // plume / crest
      ctx.fillStyle = body; ctx.fillRect(-20, -8, 11, 22); // shield
      ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2; ctx.strokeRect(-20, -8, 11, 22);
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(24, -16); ctx.stroke(); // sword
      break;
    }
    case 'archer': case 'stalker': {
      cloak(); torso(); head();
      ctx.fillStyle = hero ? '#3a6b2e' : '#3a2430';
      ctx.beginPath(); ctx.moveTo(-10, -18); ctx.quadraticCurveTo(0, -30, 10, -18); ctx.lineTo(6, -12); ctx.lineTo(-6, -12); ctx.closePath(); ctx.fill(); // hood
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(14, -2, 17, -1.25, 1.25); ctx.stroke(); // bow
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(14 + 17 * Math.cos(-1.25), -2 + 17 * Math.sin(-1.25)); ctx.lineTo(14 + 17 * Math.cos(1.25), -2 + 17 * Math.sin(1.25)); ctx.stroke();
      break;
    }
    case 'mage': case 'cultist': case 'boss': {
      cloak(); torso(); head();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.moveTo(-13, -19); ctx.lineTo(4, -40); ctx.lineTo(13, -19); ctx.closePath(); ctx.fill(); // tall hat / crown
      ctx.fillRect(-14, -21, 28, 4);
      if (unit.cls === 'boss') { ctx.fillStyle = '#ff5a3c'; for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(dx - 3, -21); ctx.lineTo(dx, -34); ctx.lineTo(dx + 3, -21); ctx.fill(); } }
      ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 22); ctx.lineTo(16, -22); ctx.stroke(); // staff
      ctx.fillStyle = hero ? '#ffb03c' : '#ff4a6a';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(16, -26, 5.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      break;
    }
    case 'cleric': {
      cloak(); torso(); head();
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5; ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.ellipse(0, -28, 10, 3.5, 0, 0, 7); ctx.stroke(); ctx.shadowBlur = 0; // halo
      ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(12, 20); ctx.lineTo(15, -14); ctx.stroke();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(15, -18, 6, 0, 7); ctx.fill(); // sun mace
      break;
    }
    case 'scout': {
      cloak(); torso(); head();
      ctx.fillStyle = '#7a4a9a'; ctx.fillRect(-9, -24, 18, 6); // headband
      ctx.strokeStyle = '#e8eef4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(-22, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(22, -8); ctx.stroke(); // twin fangs
      break;
    }
    case 'brute': {
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-18, 24); ctx.quadraticCurveTo(-22, -10, 0, -16); ctx.quadraticCurveTo(22, -10, 18, 24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-15, 22); ctx.lineTo(-12, -8); ctx.quadraticCurveTo(0, -14, 12, -8); ctx.lineTo(15, 22); ctx.closePath(); ctx.fill();
      head('#b89a86');
      ctx.strokeStyle = '#d8cfc0'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-8, -20); ctx.quadraticCurveTo(-18, -28, -15, -34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -20); ctx.quadraticCurveTo(18, -28, 15, -34); ctx.stroke(); // horns
      ctx.strokeStyle = '#5c4630'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(26, -14); ctx.stroke();
      ctx.fillStyle = '#8a4a2a'; ctx.fillRect(20, -26, 13, 15); // slag maul
      break;
    }
  }
  ctx.restore();
}

function drawUnit(ctx, unit, time) {
  const cx = unit.px + TILE / 2, cy = unit.py + TILE / 2 + 4;
  const spent = unit.side === 'hero' && unit.moved && unit.acted;
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  // team ring
  ctx.strokeStyle = unit.side === 'hero' ? '#5ec8e6' : '#ff5a5a';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 25, 19, 7, 0, 0, 7); ctx.stroke();
  drawFigure(ctx, unit, cx, cy, time);
  ctx.restore();
  // name + HP bar
  const max = CLASSES[unit.cls].hp, frac = Math.max(0, unit.hp / max);
  ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,8,16,0.72)';
  const label = unit.cls === 'boss' ? 'ASHEN HERALD' : unit.name;
  ctx.fillRect(cx - 30, unit.py + 1, 60, 15);
  ctx.fillStyle = unit.side === 'hero' ? '#cfeefb' : '#f7c4c4';
  ctx.fillText(label, cx, unit.py + 13);
  ctx.fillStyle = '#120d1a'; ctx.fillRect(cx - 24, unit.py + TILE - 11, 48, 7);
  ctx.fillStyle = frac > 0.35 ? '#57c84c' : '#ff7a3c';
  ctx.fillRect(cx - 23, unit.py + TILE - 10, 46 * frac, 5);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Georgia';
  ctx.fillText(`${unit.hp}/${max}`, cx, unit.py + TILE - 14);
  if (unit.stunned) { ctx.font = '16px Georgia'; ctx.fillText('💫', cx + 22, unit.py + 20); }
  if (unit.side === 'hero' && !unit.acted && state_phase_is_player()) {
    ctx.fillStyle = '#e8b64c'; ctx.beginPath(); ctx.arc(cx + 24, unit.py + 10, 4, 0, 7); ctx.fill();
  }
}
let phaseIsPlayer = true;
export function setPhaseHint(v) { phaseIsPlayer = v; }
function state_phase_is_player() { return phaseIsPlayer; }

export function draw(ctx, state, time) {
  drawTerrain(ctx, state.map, time);
  drawOverlays(ctx, state);
  const units = [...state.units].filter(u => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const unit of units) drawUnit(ctx, unit, time);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `bold ${f.size}px Georgia`; ctx.textAlign = 'center';
    ctx.strokeStyle = '#120d1a'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  // vignette
  const grad = ctx.createRadialGradient(432, 324, 340, 432, 324, 640);
  grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(10,6,18,0.42)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}
export { key };
