// Ember Spire — the block grid itself. One job: store cells, answer what is
// solid, walk a ray through the grid, and melt away whatever the ember sea has
// climbed over. World generation lives in terrain.js and writes through here.
import { AIR, BEACON, BLOCK_LOOK, TORCH, WORLD } from './tuning.js';

const { W, H, D, MIN_X, MIN_Z } = WORLD;

export class VoxelGrid {
  constructor() {
    this.cells = new Uint8Array(W * H * D);
    this.dirty = new Set();
  }

  inside(x, y, z) {
    return x >= MIN_X && x < MIN_X + W && z >= MIN_Z && z < MIN_Z + D && y >= 0 && y < H;
  }

  index(x, y, z) {
    return ((y * D) + (z - MIN_Z)) * W + (x - MIN_X);
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return AIR;
    return this.cells[this.index(x, y, z)];
  }

  /** Blocks stop the hero; torches are thin enough to walk through. */
  solid(x, y, z) {
    const id = this.get(x, y, z);
    return id !== AIR && id !== TORCH;
  }

  /** Write a block at play time and mark its chunk for a rebuild. */
  put(x, y, z, id) {
    if (!this.inside(x, y, z)) return false;
    const at = this.index(x, y, z);
    if (this.cells[at] === id) return false;
    this.cells[at] = id;
    this.dirty.add(`${Math.floor((x - MIN_X) / 16)},${Math.floor((z - MIN_Z) / 16)}`);
    return true;
  }

  /** Write while generating the world, when no geometry exists yet. */
  plant(x, y, z, id) {
    if (this.inside(x, y, z)) this.cells[this.index(x, y, z)] = id;
  }

  topSolid(x, z) {
    for (let y = H - 1; y >= 0; y -= 1) if (this.solid(x, y, z)) return y;
    return -1;
  }

  /** Everything under `level` is eaten by the sea, except the Beacon block. */
  devour(level) {
    const ceiling = Math.max(0, Math.min(H, Math.floor(level)));
    if (ceiling === 0) return [];
    const eaten = [];
    for (let y = 0; y < ceiling; y += 1) {
      for (let z = MIN_Z; z < MIN_Z + D; z += 1) {
        const row = ((y * D) + (z - MIN_Z)) * W;
        for (let x = MIN_X; x < MIN_X + W; x += 1) {
          const at = row + (x - MIN_X);
          const id = this.cells[at];
          if (id !== AIR && id !== BEACON) {
            this.cells[at] = AIR;
            eaten.push([x, y, z, id]);
          }
        }
      }
    }
    if (eaten.length > 0) {
      for (let cz = 0; cz < 4; cz += 1) for (let cx = 0; cx < 4; cx += 1) this.dirty.add(`${cx},${cz}`);
    }
    return eaten;
  }

  /** Amanatides-Woo walk: first non-air cell, plus the face the ray entered. */
  raycast(ox, oy, oz, dx, dy, dz, reach) {
    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);
    const sx = dx >= 0 ? 1 : -1;
    const sy = dy >= 0 ? 1 : -1;
    const sz = dz >= 0 ? 1 : -1;
    const stepX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
    const stepY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
    const stepZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;
    let mx = dx !== 0 ? (dx > 0 ? x + 1 - ox : ox - x) * stepX : Infinity;
    let my = dy !== 0 ? (dy > 0 ? y + 1 - oy : oy - y) * stepY : Infinity;
    let mz = dz !== 0 ? (dz > 0 ? z + 1 - oz : oz - z) * stepZ : Infinity;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let travelled = 0;
    for (let guard = 0; guard < 160; guard += 1) {
      if (mx < my && mx < mz) {
        x += sx; travelled = mx; mx += stepX; nx = -sx; ny = 0; nz = 0;
      } else if (my < mz) {
        y += sy; travelled = my; my += stepY; nx = 0; ny = -sy; nz = 0;
      } else {
        z += sz; travelled = mz; mz += stepZ; nx = 0; ny = 0; nz = -sz;
      }
      if (travelled > reach) return null;
      const id = this.get(x, y, z);
      if (id !== AIR) return { x, y, z, nx, ny, nz, id };
    }
    return null;
  }

  /** Break one cell and report the block that used to be there. */
  breakAt(x, y, z) {
    const id = this.get(x, y, z);
    if (id === AIR || !BLOCK_LOOK[id]?.mine) return 0;
    this.put(x, y, z, AIR);
    return id;
  }
}
