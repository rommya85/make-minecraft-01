// Ember Spire — the one file that owns every number the game agrees on.
// Block ids and how long each takes to break, the ember sea's schedule, the
// hero's mass and reach, the belt, and how the score is counted.

export const DEFAULT_SEED = 20261128;
export const TICK = 1 / 60;

// The island floats in a 64 wide, 40 tall, 64 deep cell volume.
export const WORLD = { W: 64, H: 40, D: 64, MIN_X: -32, MIN_Z: -32 };
export const CHUNK = 16;

// Block ids. Zero is open air; nothing else is ever empty.
export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const COAL = 4;
export const IRON = 5;
export const EMBER = 6;
export const WOOD = 7;
export const LEAVES = 8;
export const PLANKS = 9;
export const TORCH = 10;
export const BEACON = 11;

// Cells of the 4 x 4 painted texture sheet.
export const TILE = {
  GRASS_TOP: 0,
  GRASS_SIDE: 1,
  DIRT: 2,
  STONE: 3,
  COAL: 4,
  IRON: 5,
  EMBER: 6,
  BARK: 7,
  RINGS: 8,
  LEAVES: 9,
  PLANKS: 10,
  TORCH: 11,
  BEACON_OFF: 12,
  BEACON_ON: 13,
  LAVA: 14,
  CRACK: 15,
};

// Palette used by the HUD swatches and by break particles.
export const BLOCK_LOOK = {
  [GRASS]: { name: 'Grass', colour: '#4f9a5f', secs: 0.5, top: TILE.GRASS_TOP, side: TILE.GRASS_SIDE, bottom: TILE.DIRT, solid: true, mine: true },
  [DIRT]: { name: 'Dirt', colour: '#7a5433', secs: 0.5, top: TILE.DIRT, side: TILE.DIRT, bottom: TILE.DIRT, solid: true, mine: true },
  [STONE]: { name: 'Stone', colour: '#78837f', secs: 0.9, top: TILE.STONE, side: TILE.STONE, bottom: TILE.STONE, solid: true, mine: true },
  [COAL]: { name: 'Coal Ore', colour: '#43494c', secs: 1.2, top: TILE.COAL, side: TILE.COAL, bottom: TILE.COAL, solid: true, mine: true },
  [IRON]: { name: 'Iron Ore', colour: '#b9a58a', secs: 1.2, top: TILE.IRON, side: TILE.IRON, bottom: TILE.IRON, solid: true, mine: true },
  [EMBER]: { name: 'Ember Ore', colour: '#ff8a2c', secs: 1.4, top: TILE.EMBER, side: TILE.EMBER, bottom: TILE.EMBER, solid: true, mine: true },
  [WOOD]: { name: 'Ashwood', colour: '#8a5f38', secs: 0.9, top: TILE.RINGS, side: TILE.BARK, bottom: TILE.RINGS, solid: true, mine: true },
  [LEAVES]: { name: 'Leaves', colour: '#3f7a44', secs: 0.2, top: TILE.LEAVES, side: TILE.LEAVES, bottom: TILE.LEAVES, solid: true, mine: true },
  [PLANKS]: { name: 'Planks', colour: '#c79a62', secs: 0.9, top: TILE.PLANKS, side: TILE.PLANKS, bottom: TILE.PLANKS, solid: true, mine: true },
  [TORCH]: { name: 'Torch', colour: '#ffd06a', secs: 0.2, top: TILE.TORCH, side: TILE.TORCH, bottom: TILE.TORCH, solid: false, mine: true },
  [BEACON]: { name: 'Beacon', colour: '#9fb4c4', secs: Infinity, top: TILE.BEACON_OFF, side: TILE.BEACON_OFF, bottom: TILE.BEACON_OFF, solid: true, mine: false },
};

export const HOTBAR = [GRASS, DIRT, STONE, WOOD, PLANKS, TORCH];
export const START_PACK = { [GRASS]: 24, [DIRT]: 24, [STONE]: 30, [WOOD]: 12, [PLANKS]: 16, [TORCH]: 8 };

// The twist, tuned: one block up every fifteen seconds, three seconds of warning.
export const SEA = {
  TOP: -6,
  STEP: 1,
  EVERY: 15,
  WARN: 3,
  BEACON_Y: 20,
  // Wider than the island on purpose: the plane runs past the fog so the sea
  // reads as open water rather than a visible square edge.
  SPAN: 620,
};

export const HERO = {
  HALF: 0.3,
  HEIGHT: 1.8,
  EYE: 1.6,
  GRAVITY: -28,
  JUMP: 9,
  WALK: 5.4,
  SPRINT: 8.4,
  REACH: 6,
  HEARTS: 3,
};

export const ORBIT = { NEAR: 8, FAR: 18, START: 12 };
export const GOAL_ORE = 8;
export const POINTS = { HEIGHT: 10, ORE: 25, PLACED: 2, SECOND: 1, WIN: 1000 };
