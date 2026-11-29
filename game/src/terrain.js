// Ember Spire — grows the floating island from a seed: a dome that tapers to a
// point beneath, layered grass/dirt/stone, three ore veins, ashwood trees, four
// floating shards and the stone spire that carries the Beacon.
import {
  AIR, BEACON, COAL, DIRT, EMBER, GRASS, IRON, LEAVES, STONE, WOOD, WORLD,
} from './tuning.js';
import { seeded, smoothNoise } from './prng.js';
import { VoxelGrid } from './voxel.js';

const { W, D, MIN_X, MIN_Z } = WORLD;
// The island's footprint radius; outside it a column is open sky.
const ISLAND_RADIUS = 32;

export class Island extends VoxelGrid {
  constructor(seed) {
    super();
    this.seed = seed;
    this.emberPlots = [];
    this.beacon = { x: 0, y: 20, z: 0 };
    this.beaconLit = false;
    this.centreTop = 14;
    this.spawn = { x: 0.5, y: 22, z: 10.5 };
    this.grow();
  }

  /** Surface height before trees and the spire: a noisy dome, rim to centre. */
  surfaceHeight(x, z) {
    const radius = Math.min(1, Math.hypot(x + 0.5, z + 0.5) / ISLAND_RADIUS);
    const ripple = smoothNoise(x * 0.075, z * 0.075, this.seed + 5);
    return Math.floor(14 - 8 * radius * radius + (ripple - 0.5) * 2.6);
  }

  grow() {
    const rng = seeded(this.seed);
    this.shapeIsland(rng);
    this.centreTop = this.surfaceHeight(0, 0);

    this.growVein(rng, COAL, 110, 6, 12, 4);
    this.growVein(rng, IRON, 80, 4, 10, 3);
    this.growVein(rng, EMBER, 70, 2, 6, 3);

    const trunks = rng.whole(5, 7);
    for (let i = 0; i < trunks; i += 1) {
      const angle = rng.span(0, Math.PI * 2);
      const reach = rng.span(9, 22);
      const x = Math.round(Math.cos(angle) * reach);
      const z = Math.round(Math.sin(angle) * reach);
      if (Math.abs(x) <= 3 && z > 4) continue; // leave the spawn lane clear
      this.growAshwood(x, z, rng);
    }

    this.raiseShards(rng);
    this.raiseSpire();

    this.spawn = { x: 0.5, y: this.topSolid(0, 10) + 1, z: 10.5 };
  }

  /** The island body: grass on top, dirt beneath, stone to the tapered base. */
  shapeIsland(rng) {
    for (let z = MIN_Z; z < MIN_Z + D; z += 1) {
      for (let x = MIN_X; x < MIN_X + W; x += 1) {
        const radius = Math.hypot(x + 0.5, z + 0.5) / ISLAND_RADIUS;
        if (radius > 1) continue;
        const top = this.surfaceHeight(x, z);
        const base = Math.floor(2 + (top - 2) * radius * radius);
        for (let y = base; y <= top; y += 1) {
          let id = STONE;
          if (y === top) id = GRASS;
          else if (y >= top - 3) id = DIRT;
          else if (y < top - 7 && rng.odds(0.01)) id = COAL;
          this.plant(x, y, z, id);
        }
      }
    }
  }

  /** A short random walk through stone that leaves a trail of ore. */
  growVein(rng, id, tries, yLow, yHigh, length) {
    for (let i = 0; i < tries; i += 1) {
      let x = rng.whole(MIN_X + 2, MIN_X + W - 3);
      let z = rng.whole(MIN_Z + 2, MIN_Z + D - 3);
      let y = rng.whole(yLow, yHigh);
      if (this.get(x, y, z) !== STONE) continue;
      let laid = 0;
      for (let guard = 0; guard < 30 && laid < length; guard += 1) {
        if (this.get(x, y, z) === STONE) {
          this.plant(x, y, z, id);
          if (id === EMBER) this.emberPlots.push([x, y, z]);
          laid += 1;
        }
        x += rng.whole(-1, 1);
        z += rng.whole(-1, 1);
        y = Math.max(yLow, Math.min(yHigh, y + rng.whole(-1, 1)));
        if (laid > 1 && rng.odds(0.35)) break;
      }
    }
  }

  /** A trunk of ashwood with a rounded leaf crown. */
  growAshwood(x, z, rng, base = null) {
    const foot = base ?? this.topSolid(x, z) + 1;
    if (foot < 3 || foot > 33) return;
    const height = rng.whole(4, 5);
    for (let y = foot; y < foot + height; y += 1) this.plant(x, y, z, WOOD);
    const crown = foot + height;
    for (let y = crown - 2; y <= crown + 1; y += 1) {
      const reach = y >= crown ? 1 : 2;
      for (let dz = -reach; dz <= reach; dz += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          if (Math.abs(dx) === reach && Math.abs(dz) === reach && rng.odds(0.5)) continue;
          if (this.get(x + dx, y, z + dz) === AIR) this.plant(x + dx, y, z + dz, LEAVES);
        }
      }
    }
    if (this.get(x, crown + 1, z) === AIR) this.plant(x, crown + 1, z, LEAVES);
  }

  /** Four sky shards: ember ore and a tree, the reward for building upward. */
  raiseShards(rng) {
    for (let s = 0; s < 4; s += 1) {
      const angle = Math.PI / 4 + s * (Math.PI / 2) + rng.span(-0.22, 0.22);
      const reach = rng.span(18, 23);
      const cx = Math.round(Math.cos(angle) * reach);
      const cz = Math.round(Math.sin(angle) * reach);
      const cy = 21 + s * 2 + rng.whole(0, 1);
      const rx = rng.whole(3, 4);
      const ry = 2;
      for (let y = cy - ry; y <= cy; y += 1) {
        for (let z = cz - rx; z <= cz + rx; z += 1) {
          for (let x = cx - rx; x <= cx + rx; x += 1) {
            const shell = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rx) ** 2;
            if (shell > 1) continue;
            let id = STONE;
            if (y === cy) id = GRASS;
            else if (y === cy - 1) id = DIRT;
            this.plant(x, y, z, id);
          }
        }
      }
      for (let k = 0; k < 4; k += 1) {
        const ex = cx + rng.whole(-2, 2);
        const ey = cy - rng.whole(0, 1);
        const ez = cz + rng.whole(-2, 2);
        if (this.get(ex, ey, ez) === STONE) {
          this.plant(ex, ey, ez, EMBER);
          this.emberPlots.push([ex, ey, ez]);
        }
      }
      if (s === 0) this.growAshwood(cx, cz, rng, cy + 1);
    }
  }

  /** The summit: a stepped stone spire with a broad crown for the Beacon. */
  raiseSpire() {
    const foot = this.centreTop;
    for (let y = foot + 1; y <= 19; y += 1) {
      const reach = y >= 19 || y <= foot + 3 ? 2 : 1;
      for (let z = -reach; z <= reach; z += 1) {
        for (let x = -reach; x <= reach; x += 1) this.plant(x, y, z, STONE);
      }
    }
    this.beacon = { x: 0, y: 20, z: 0 };
    this.plant(0, 20, 0, BEACON);
  }

  /** Light the Beacon: the mesher reads this flag for the gold tile. */
  lightBeacon() {
    this.beaconLit = true;
    this.dirty.add('2,2');
  }
}
