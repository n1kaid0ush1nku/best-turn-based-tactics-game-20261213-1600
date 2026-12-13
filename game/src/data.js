// Ashen Banner — classes, heroes, terrain and the three campaign maps.
// Terrain legend: . plain  F forest  H hill  ~ water  R ruin  = ford/bridge  ^ peak
export const COLS = 12, ROWS = 9, TILE = 72;

export const TERRAIN = {
  '.': { name: 'Plain',  cost: 1, def: 0, evade: 0 },
  'F': { name: 'Forest', cost: 2, def: 1, evade: 20 },
  'H': { name: 'Hill',   cost: 2, def: 1, evade: 10, rangeBonus: 1 },
  '~': { name: 'River',  cost: 99, def: 0, evade: 0 },
  'R': { name: 'Ruins',  cost: 1, def: 3, evade: 0 },
  '=': { name: 'Ford',   cost: 1, def: 0, evade: 0 },
  '^': { name: 'Peak',   cost: 99, def: 0, evade: 0 },
};

export const CLASSES = {
  knight: { label: 'Banner Knight', hp: 34, atk: 11, def: 5, spd: 5, move: 4, range: [1, 1], weapon: 'Oathblade', ability: 'Shield Bash', abilityText: 'Strike for 60% and stun: the foe loses its next turn.' },
  archer: { label: 'Thorn Archer', hp: 24, atk: 10, def: 2, spd: 8, move: 5, range: [2, 3], weapon: 'Thornbow', ability: 'Volley', abilityText: 'A shot that splashes 4 damage onto foes beside the target.' },
  mage:   { label: 'Ember Mage', hp: 22, atk: 13, def: 1, spd: 6, move: 4, range: [1, 2], weapon: 'Cinder Staff', ability: 'Emberfall', abilityText: 'Burn a cross of tiles: 8 damage to every foe caught, no miss.' },
  cleric: { label: 'Dawn Cleric', hp: 26, atk: 7, def: 3, spd: 7, move: 5, range: [1, 2], weapon: 'Sun Mace', ability: 'Mend', abilityText: 'Restore 14 HP to an ally within 3 tiles (or strike a foe).' },
  scout:  { label: 'Wren Scout', hp: 26, atk: 9, def: 2, spd: 10, move: 7, range: [1, 1], weapon: 'Twin Fangs', ability: 'Dash', abilityText: 'After striking, move again — slip in, cut, vanish.' },
  husk:   { label: 'Ash Husk', hp: 24, atk: 9, def: 2, spd: 4, move: 4, range: [1, 1], weapon: 'Rust Cleaver' },
  cultist:{ label: 'Cinder Cultist', hp: 20, atk: 11, def: 1, spd: 6, move: 4, range: [1, 2], weapon: 'Hex Bolt' },
  brute:  { label: 'Slag Brute', hp: 42, atk: 13, def: 4, spd: 3, move: 3, range: [1, 1], weapon: 'Slag Maul' },
  stalker:{ label: 'Gloam Stalker', hp: 22, atk: 10, def: 2, spd: 9, move: 6, range: [1, 1], weapon: 'Gloam Knife' },
  boss:   { label: 'The Ashen Herald', hp: 52, atk: 14, def: 5, spd: 6, move: 4, range: [1, 2], weapon: 'Herald’s Brand' },
};

export const HEROES = [
  { id: 'bram', name: 'Bram', cls: 'knight', color: '#5ec8e6', x: 1, y: 4 },
  { id: 'sella', name: 'Sella', cls: 'archer', color: '#a8e063', x: 0, y: 2 },
  { id: 'odile', name: 'Odile', cls: 'mage', color: '#ff9a3c', x: 0, y: 6 },
  { id: 'fen', name: 'Fen', cls: 'cleric', color: '#ffe9a8', x: 1, y: 7 },
  { id: 'wren', name: 'Wren', cls: 'scout', color: '#d8a8ff', x: 1, y: 1 },
];

export const MAPS = [
  {
    name: 'Map I · The Sunken Ford',
    objective: 'Rout the Ashen Host — hold the ford, use the forest.',
    grid: [
      '....F...F...',
      '.F......F.h.',
      '...~~..F....',
      '.F.~~....R..',
      '....==......',
      '..F.~~...F..',
      '....~~..H...',
      '.H..~~......',
      '....F...F.R.',
    ].map(r => r.replace('h', 'H')),
    foes: [
      { cls: 'husk', name: 'Husk', x: 8, y: 4 }, { cls: 'husk', name: 'Husk', x: 9, y: 2 },
      { cls: 'cultist', name: 'Cultist', x: 10, y: 5 }, { cls: 'stalker', name: 'Stalker', x: 8, y: 7 },
      { cls: 'husk', name: 'Husk', x: 10, y: 3 }, { cls: 'brute', name: 'Brute', x: 11, y: 4 },
    ],
  },
  {
    name: 'Map II · Ruins of Vesskar',
    objective: 'Ruins blunt blades — fight from the old stones.',
    grid: [
      '.R...F...R..',
      '...R...F....',
      '.F....R...H.',
      '....F.......',
      '..R....F..R.',
      '......R.....',
      '.H...F....F.',
      '....R...R...',
      '.F......F.R.',
    ],
    foes: [
      { cls: 'stalker', name: 'Stalker', x: 8, y: 1 }, { cls: 'cultist', name: 'Cultist', x: 10, y: 2 },
      { cls: 'husk', name: 'Husk', x: 9, y: 4 }, { cls: 'brute', name: 'Brute', x: 10, y: 5 },
      { cls: 'cultist', name: 'Cultist', x: 11, y: 7 }, { cls: 'husk', name: 'Husk', x: 8, y: 7 },
      { cls: 'stalker', name: 'Stalker', x: 11, y: 3 },
    ],
  },
  {
    name: 'Map III · The Herald’s Pyre',
    objective: 'The Ashen Herald waits beyond the peaks. End it.',
    grid: [
      '..^...F...^.',
      '.F....H.....',
      '...F....F...',
      '.H...RR...H.',
      '.....RR.....',
      '.F...RR..F..',
      '...H....H...',
      '.F....F.....',
      '..^...F...^.',
    ],
    foes: [
      { cls: 'cultist', name: 'Cultist', x: 8, y: 2 }, { cls: 'stalker', name: 'Stalker', x: 9, y: 6 },
      { cls: 'husk', name: 'Husk', x: 8, y: 4 }, { cls: 'brute', name: 'Brute', x: 9, y: 3 },
      { cls: 'cultist', name: 'Cultist', x: 10, y: 6 }, { cls: 'boss', name: 'Ashen Herald', x: 10, y: 4 },
    ],
  },
];
