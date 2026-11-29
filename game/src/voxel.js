// The voxel island: a 64 x 64 x 40 grid of block ids, generated from a seed as a floating
// cone with a terraced summit, ore veins, ashwood trees and four sky shards. Also the
// block reader/writer the mesher and physics share, the voxel ray the pickaxe follows,
// and the lava's appetite for the blocks it swallows.
import {
  AIR, BEACON, BLOCKS, COAL, DIRT, EMBER, GRASS, GRID, IRON, LEAVES, STONE, TORCH, WOOD,
} from './settings.js';
import { makeNoise2, seeded } from './rng.js';

const { sx, sy, sz, minX, minZ, chunk } = GRID;

/** Chunk coordinate of a grid x or z. */
export const chunkOf = (value) => Math.floor((value - minX) / chunk);

export class VoxelIsland {
  constructor(seed) {
    this.seed = seed;
    this.cells = new Uint8Array(sx * sy * sz);
    this.dirty = new Set();
    this.emberBlocks = [];
    this.shards = [];
    this.beacon = { x: 0, y: 20, z: 0 };
    this.spawn = { x: 0.5, y: 14, z: 14.5 };
    this.generate();
  }

  index(x, y, z) {
    return (y * sz + (z - minZ)) * sx + (x - minX);
  }

  inBounds(x, y, z) {
    return x >= minX && x < minX + sx && z >= minZ && z < minZ + sz && y >= 0 && y < sy;
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return AIR;
    return this.cells[this.index(x, y, z)];
  }

  /** Place a block during play, flagging the chunk for a mesh rebuild. */
  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return false;
    const at = this.index(x, y, z);
    if (this.cells[at] === id) return false;
    this.cells[at] = id;
    this.dirty.add(`${chunkOf(x)},${chunkOf(z)}`);
    return true;
  }

  /** Place a block during generation, before the first meshing pass. */
  put(x, y, z, id) {
    if (this.inBounds(x, y, z)) this.cells[this.index(x, y, z)] = id;
  }

  /** Blocks that stop a body; torches are climb-through decoration. */
  solid(x, y, z) {
    return BLOCKS[this.get(x, y, z)]?.solid === true;
  }

  /** The y of the highest solid block in a column, or -1 when the column is empty. */
  topSolid(x, z) {
    for (let y = sy - 1; y >= 0; y -= 1) if (this.solid(x, y, z)) return y;
    return -1;
  }

  generate() {
    this.cells.fill(AIR);
    this.dirty.clear();
    this.emberBlocks.length = 0;
    this.shards.length = 0;
    const random = seeded(this.seed);
    const noise = makeNoise2(this.seed + 5);

    // --- The floating island: a wide grass cap over a cone that ends in a point. ---
    for (let z = minZ; z < minZ + sz; z += 1) {
      for (let x = minX; x < minX + sx; x += 1) {
        const radius = Math.hypot(x + 0.5, z + 0.5) / 31.5;
        if (radius > 1.02) continue;
        const top = Math.max(3, Math.floor(14 - 8.5 * radius * radius + (noise(x * 0.07, z * 0.07) - 0.5) * 3));
        const bottom = Math.floor(1.5 + (top - 1.5) * radius * radius);
        for (let y = bottom; y <= top; y += 1) {
          const depth = top - y;
          this.put(x, y, z, depth === 0 ? GRASS : depth <= 3 ? DIRT : STONE);
        }
      }
    }

    // --- Summit terraces: one-block stone steps up to a 5 x 5 platform at y = 19. ---
    const tiers = [[2, 19], [4, 18], [6, 17], [8, 16], [10, 15], [12, 14]];
    for (let z = -12; z <= 12; z += 1) {
      for (let x = -12; x <= 12; x += 1) {
        const ring = Math.max(Math.abs(x), Math.abs(z));
        const tier = tiers.find(([edge]) => ring <= edge);
        if (!tier) continue;
        const target = tier[1];
        const top = this.topSolid(x, z);
        for (let y = top + 1; y <= target; y += 1) this.put(x, y, z, STONE);
      }
    }
    // The beacon's platform, and the beacon cube itself.
    this.put(0, 19, 0, STONE);
    this.put(0, 20, 0, BEACON);
    this.beacon = { x: 0, y: 20, z: 0 };

    // --- Ore veins inside stone: coal and iron mid-depth, ember down near the lava. ---
    const vein = (id, attempts, low, high, size) => {
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        let x = random.int(minX + 2, minX + sx - 3);
        let z = random.int(minZ + 2, minZ + sz - 3);
        let y = random.int(low, high);
        if (this.get(x, y, z) !== STONE) continue;
        for (let placed = 0; placed < size; placed += 1) {
          if (this.get(x, y, z) === STONE) {
            this.put(x, y, z, id);
            if (id === EMBER) this.emberBlocks.push([x, y, z]);
          }
          x = Math.max(minX + 1, Math.min(minX + sx - 2, x + random.int(-1, 1)));
          y = Math.max(low, Math.min(high, y + random.int(-1, 1)));
          z = Math.max(minZ + 1, Math.min(minZ + sz - 2, z + random.int(-1, 1)));
        }
      }
    };
    vein(COAL, 80, 6, 12, 4);
    vein(IRON, 70, 4, 10, 3);
    vein(EMBER, 70, 2, 6, 3);

    // --- Ashwood trees on the island's shoulders. ---
    for (let tree = 0; tree < 7; tree += 1) {
      const angle = random.between(0, Math.PI * 2);
      const distance = random.between(16, 23);
      const x = Math.round(Math.cos(angle) * distance);
      const z = Math.round(Math.sin(angle) * distance);
      this.plantTree(x, z, random);
    }

    // --- Four sky shards: small grass caps on stone, each hiding ember ore. ---
    for (let shard = 0; shard < 4; shard += 1) {
      const angle = Math.PI / 4 + shard * (Math.PI / 2) + random.between(-0.15, 0.15);
      const distance = random.between(19.5, 23);
      const cx = Math.round(Math.cos(angle) * distance);
      const cz = Math.round(Math.sin(angle) * distance);
      const cy = 21 + shard * 2 + random.int(0, 1);
      const reach = random.int(3, 4);
      this.shards.push({ x: cx, y: cy, z: cz, reach });
      for (let y = cy - 2; y <= cy; y += 1) {
        for (let z = cz - reach; z <= cz + reach; z += 1) {
          for (let x = cx - reach; x <= cx + reach; x += 1) {
            const inside = ((x - cx) / reach) ** 2 + ((y - cy) / 2) ** 2 + ((z - cz) / reach) ** 2;
            if (inside > 1) continue;
            this.put(x, y, z, y === cy ? GRASS : y === cy - 1 ? DIRT : STONE);
          }
        }
      }
      // Ember sits in the shard's lower shell, just under the grass, so mining down
      // from the top always opens a glowing seam.
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2], [-2, 0], [0, -2], [1, 1], [-1, -1]];
      let gems = 0;
      for (const [offsetX, offsetZ] of spots) {
        if (gems >= 4) break;
        const x = cx + offsetX;
        const z = cz + offsetZ;
        const y = cy - 1;
        const here = this.get(x, y, z);
        if (here === STONE || here === DIRT) {
          this.put(x, y, z, EMBER);
          this.emberBlocks.push([x, y, z]);
          gems += 1;
        }
      }
      if (gems < 4 && this.get(cx, cy - 2, cz) === STONE) {
        this.put(cx, cy - 2, cz, EMBER);
        this.emberBlocks.push([cx, cy - 2, cz]);
      }
      if (shard === 0) this.plantTree(cx, cz, random, cy + 1);
    }

    // A last guarantee: the beacon always has enough ember buried somewhere to reach.
    let guard = 0;
    while (this.emberBlocks.length < 14 && guard < 500) {
      guard += 1;
      const x = random.int(-10, 10);
      const z = random.int(-10, 10);
      const y = random.int(2, 6);
      if (this.get(x, y, z) === STONE) {
        this.put(x, y, z, EMBER);
        this.emberBlocks.push([x, y, z]);
      }
    }

    // Spawn on clear grass south of the spire; trim any tree crown that grew here.
    const spawnX = 0;
    const spawnZ = 16;
    for (let dz = -2; dz <= 2; dz += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let y = sy - 1; y > 0; y -= 1) {
          const id = this.get(spawnX + dx, y, spawnZ + dz);
          if (id === WOOD || id === LEAVES) this.put(spawnX + dx, y, spawnZ + dz, AIR);
          else if (id !== AIR) break;
        }
      }
    }
    const spawnTop = this.topSolid(spawnX, spawnZ);
    this.spawn = { x: spawnX + 0.5, y: spawnTop + 1, z: spawnZ + 0.5 };
  }

  /** An ashwood: a 4-5 block trunk under a chunky leaf crown. */
  plantTree(x, z, random, baseY = null) {
    const base = baseY ?? this.topSolid(x, z) + 1;
    if (base < 3 || base > 30) return;
    const height = random.int(4, 5);
    for (let y = base; y < base + height; y += 1) this.put(x, y, z, WOOD);
    const crown = base + height;
    for (let y = crown - 2; y <= crown; y += 1) {
      const spread = y === crown ? 1 : 2;
      for (let dz = -spread; dz <= spread; dz += 1) {
        for (let dx = -spread; dx <= spread; dx += 1) {
          if (Math.abs(dx) === spread && Math.abs(dz) === spread && random.chance(0.55)) continue;
          if (this.get(x + dx, y, z + dz) === AIR) this.put(x + dx, y, z + dz, LEAVES);
        }
      }
    }
    if (this.get(x, crown + 1, z) === AIR) this.put(x, crown + 1, z, LEAVES);
  }

  /** Break a block for the pickaxe; ore and leaves are all breakable, beacon is not. */
  mine(x, y, z) {
    const id = this.get(x, y, z);
    const info = BLOCKS[id];
    if (!info || !info.breakable) return AIR;
    this.set(x, y, z, AIR);
    return id;
  }

  /** The lava eats everything under its surface except the beacon's stone plinth. */
  swallowBelow(level) {
    const eaten = [];
    for (let y = 0; y < level && y < sy; y += 1) {
      for (let z = minZ; z < minZ + sz; z += 1) {
        for (let x = minX; x < minX + sx; x += 1) {
          const id = this.get(x, y, z);
          if (id !== AIR && id !== BEACON) {
            this.put(x, y, z, AIR);
            eaten.push([x, y, z]);
          }
        }
      }
    }
    if (eaten.length > 0) {
      for (let cx = 0; cx < sx / chunk; cx += 1) {
        for (let cz = 0; cz < sz / chunk; cz += 1) this.dirty.add(`${cx},${cz}`);
      }
    }
    return eaten;
  }

  /**
   * Voxel DDA: walk the grid from `origin` along `direction` and return the first cell
   * holding a block within `reach`, with the face normal that was crossed to enter it.
   */
  raycast(origin, direction, reach) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = direction.x >= 0 ? 1 : -1;
    const stepY = direction.y >= 0 ? 1 : -1;
    const stepZ = direction.z >= 0 ? 1 : -1;
    const deltaX = direction.x !== 0 ? Math.abs(1 / direction.x) : Infinity;
    const deltaY = direction.y !== 0 ? Math.abs(1 / direction.y) : Infinity;
    const deltaZ = direction.z !== 0 ? Math.abs(1 / direction.z) : Infinity;
    let maxX = direction.x !== 0 ? (direction.x > 0 ? x + 1 - origin.x : origin.x - x) * deltaX : Infinity;
    let maxY = direction.y !== 0 ? (direction.y > 0 ? y + 1 - origin.y : origin.y - y) * deltaY : Infinity;
    let maxZ = direction.z !== 0 ? (direction.z > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ : Infinity;
    let normal = { x: 0, y: 0, z: 0 };
    let travelled = 0;

    for (let step = 0; step < 160; step += 1) {
      if (maxX <= maxY && maxX <= maxZ) {
        x += stepX;
        travelled = maxX;
        maxX += deltaX;
        normal = { x: -stepX, y: 0, z: 0 };
      } else if (maxY <= maxZ) {
        y += stepY;
        travelled = maxY;
        maxY += deltaY;
        normal = { x: 0, y: -stepY, z: 0 };
      } else {
        z += stepZ;
        travelled = maxZ;
        maxZ += deltaZ;
        normal = { x: 0, y: 0, z: -stepZ };
      }
      if (travelled > reach) return null;
      const id = this.get(x, y, z);
      if (id !== AIR) return { x, y, z, normal, block: id };
    }
    return null;
  }

  /** Every ember block still in the grid, for the shard-sparkle effects. */
  emberOnGrid() {
    return this.emberBlocks.filter(([x, y, z]) => this.get(x, y, z) === EMBER);
  }

  /** True when the cell is a torch, which the mesher renders as a thin stick. */
  isTorch(x, y, z) {
    return this.get(x, y, z) === TORCH;
  }
}
