// Ember Spire's shared numbers. Everything the simulation, renderer, interface and
// screenshot scenes must agree on is declared here once: grid size, block catalogue,
// lava schedule, body tuning, inventory and score weights.

export const SIM_STEP = 1 / 60;
export const DEFAULT_SEED = 20261128;

// The island grid. x and z span -32..31; y is 0 (void floor of the grid) to 39.
export const GRID = { sx: 64, sy: 40, sz: 64, minX: -32, minZ: -32, chunk: 16 };

// Block ids. Air is always 0 so an empty Uint8Array is an empty world.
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

// Atlas cell for each visible face. The atlas is a 4 x 4 sheet of 16 px tiles.
export const ATLAS = {
  grassTop: 0,
  grassSide: 1,
  dirt: 2,
  stone: 3,
  coal: 4,
  iron: 5,
  ember: 6,
  woodSide: 7,
  woodTop: 8,
  leaves: 9,
  planks: 10,
  torch: 11,
  beaconOff: 12,
  beaconOn: 13,
  spare: 14,
  spare2: 15,
};

// One record per block. `face` picks atlas cells for top / side / bottom.
// `hardness` is seconds of continuous mining; `solid` decides collision.
export const BLOCKS = {
  [GRASS]: {
    label: 'Grass', hardness: 0.5, solid: true, breakable: true, color: '#4f8a5c',
    face: { top: ATLAS.grassTop, side: ATLAS.grassSide, bottom: ATLAS.dirt },
  },
  [DIRT]: {
    label: 'Dirt', hardness: 0.5, solid: true, breakable: true, color: '#7b5334',
    face: { top: ATLAS.dirt, side: ATLAS.dirt, bottom: ATLAS.dirt },
  },
  [STONE]: {
    label: 'Stone', hardness: 0.9, solid: true, breakable: true, color: '#6b7472',
    face: { top: ATLAS.stone, side: ATLAS.stone, bottom: ATLAS.stone },
  },
  [COAL]: {
    label: 'Coal Ore', hardness: 1.2, solid: true, breakable: true, color: '#3b3b40',
    face: { top: ATLAS.coal, side: ATLAS.coal, bottom: ATLAS.coal },
  },
  [IRON]: {
    label: 'Iron Ore', hardness: 1.2, solid: true, breakable: true, color: '#b9a98f',
    face: { top: ATLAS.iron, side: ATLAS.iron, bottom: ATLAS.iron },
  },
  [EMBER]: {
    label: 'Ember Ore', hardness: 1.4, solid: true, breakable: true, color: '#ff8a3d',
    face: { top: ATLAS.ember, side: ATLAS.ember, bottom: ATLAS.ember },
  },
  [WOOD]: {
    label: 'Ashwood', hardness: 0.9, solid: true, breakable: true, color: '#6b4a30',
    face: { top: ATLAS.woodTop, side: ATLAS.woodSide, bottom: ATLAS.woodTop },
  },
  [LEAVES]: {
    label: 'Leaves', hardness: 0.2, solid: true, breakable: true, color: '#3d7a4f',
    face: { top: ATLAS.leaves, side: ATLAS.leaves, bottom: ATLAS.leaves },
  },
  [PLANKS]: {
    label: 'Planks', hardness: 0.9, solid: true, breakable: true, color: '#c09a63',
    face: { top: ATLAS.planks, side: ATLAS.planks, bottom: ATLAS.planks },
  },
  [TORCH]: {
    label: 'Torch', hardness: 0.2, solid: false, breakable: true, color: '#ffb347',
    face: { top: ATLAS.torch, side: ATLAS.torch, bottom: ATLAS.torch },
  },
  [BEACON]: {
    label: 'Summit Beacon', hardness: Infinity, solid: true, breakable: false, color: '#8fa6b8',
    face: { top: ATLAS.beaconOff, side: ATLAS.beaconOff, bottom: ATLAS.beaconOff },
  },
};

// Six carried blocks, chosen with 1-6 or the wheel. Ore and beacon are never placed.
export const HOTBAR = [GRASS, DIRT, STONE, WOOD, PLANKS, TORCH];
export const STARTING_STOCK = { [GRASS]: 14, [DIRT]: 14, [STONE]: 18, [WOOD]: 6, [PLANKS]: 10, [TORCH]: 4 };

// The twist: a lava sea far below the island climbs one block every fifteen seconds.
export const LAVA = {
  startY: -6,
  riseEvery: 15,
  warning: 3,
  beaconY: 20,
  surfaceLift: 0.88,
};

export const BODY = {
  half: 0.3,
  height: 1.8,
  eye: 1.62,
  gravity: -28,
  jump: 9,
  walk: 5.5,
  sprint: 8.5,
  reach: 6,
  stepUp: 1.05,
};

export const CAMERA = { min: 7, max: 18, start: 12, pitch: 0.42, speed: 0.006 };

export const GOAL = { ember: 8, beaconRange: 3.2 };
export const SCORE = { height: 10, ember: 25, placed: 2, second: 1, win: 1000 };
export const MAX_HEARTS = 3;
