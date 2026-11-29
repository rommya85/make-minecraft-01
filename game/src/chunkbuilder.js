// Ember Spire — turns the island's cells into draw calls. One job: for each
// 16 x 16 column chunk emit only the faces that touch open air, bake a light
// level into every vertex, and rebuild just the chunks that changed.
import * as THREE from 'three';
import { AIR, BEACON, BLOCK_LOOK, EMBER, TILE, TORCH, WORLD } from './tuning.js';

const { W, H, D, MIN_X, MIN_Z } = WORLD;
const SPAN = 16;

// Outward normal, four corners counter-clockwise from outside, baked light.
const FACES = [
  { n: [-1, 0, 0], corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], light: 0.74 },
  { n: [1, 0, 0], corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], light: 0.74 },
  { n: [0, -1, 0], corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]], light: 0.4 },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]], light: 1.0 },
  { n: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]], light: 0.58 },
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], light: 0.58 },
];
const CORNERS = [[0, 1], [0, 0], [1, 1], [1, 0]];

// Torches are a slim post in the middle of their cell: 0.375..0.625 across,
// and only 0.8 of a cell tall so the flame sits just under the block above.
const POST_TOP = 0.8;
const POST = [
  { n: [-1, 0, 0], corners: [[0.375, POST_TOP, 0.375], [0.375, 0, 0.375], [0.375, POST_TOP, 0.625], [0.375, 0, 0.625]], light: 0.9 },
  { n: [1, 0, 0], corners: [[0.625, POST_TOP, 0.625], [0.625, 0, 0.625], [0.625, POST_TOP, 0.375], [0.625, 0, 0.375]], light: 0.9 },
  { n: [0, -1, 0], corners: [[0.625, 0, 0.625], [0.375, 0, 0.625], [0.625, 0, 0.375], [0.375, 0, 0.375]], light: 0.5 },
  { n: [0, 1, 0], corners: [[0.375, POST_TOP, 0.625], [0.625, POST_TOP, 0.625], [0.375, POST_TOP, 0.375], [0.625, POST_TOP, 0.375]], light: 1.0 },
  { n: [0, 0, -1], corners: [[0.625, 0, 0.375], [0.375, 0, 0.375], [0.625, POST_TOP, 0.375], [0.375, POST_TOP, 0.375]], light: 0.7 },
  { n: [0, 0, 1], corners: [[0.375, 0, 0.625], [0.625, 0, 0.625], [0.375, POST_TOP, 0.625], [0.625, POST_TOP, 0.625]], light: 0.7 },
];

function occludes(id) {
  return id !== AIR && id !== TORCH;
}

function tileFor(id, normal, lit) {
  const look = BLOCK_LOOK[id];
  if (id === BEACON) return lit ? TILE.BEACON_ON : TILE.BEACON_OFF;
  if (normal[1] > 0) return look.top;
  if (normal[1] < 0) return look.bottom;
  return look.side;
}

/** A slightly warmer tint for glowing blocks, so they read at a glance. */
function tint(id, light) {
  if (id === EMBER) return [light * 1.25, light * 0.92, light * 0.7];
  if (id === TORCH) return [light * 1.2, light * 1.05, light * 0.65];
  return [light, light, light];
}

export class ChunkBuilder {
  constructor(island, atlas) {
    this.island = island;
    this.atlas = atlas;
    this.group = new THREE.Group();
    this.group.name = 'island';
    this.chunks = new Map();
    this.skin = new THREE.MeshLambertMaterial({
      map: atlas.texture,
      vertexColors: true,
      alphaTest: 0.5,
      side: THREE.FrontSide,
    });
    this.buildAll();
  }

  buildAll() {
    for (let cz = 0; cz < W / SPAN; cz += 1) {
      for (let cx = 0; cx < W / SPAN; cx += 1) this.buildChunk(cx, cz);
    }
  }

  flush() {
    for (const key of this.island.dirty) {
      const [cx, cz] = key.split(',').map(Number);
      this.buildChunk(cx, cz);
    }
    this.island.dirty.clear();
  }

  dispose() {
    for (const mesh of this.chunks.values()) mesh.geometry.dispose();
    this.chunks.clear();
    this.skin.dispose();
  }

  buildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const previous = this.chunks.get(key);
    if (previous) {
      this.group.remove(previous);
      previous.geometry.dispose();
    }

    const position = [];
    const normal = [];
    const uv = [];
    const colour = [];
    const index = [];
    const x0 = MIN_X + cx * SPAN;
    const z0 = MIN_Z + cz * SPAN;
    const lit = this.island.beaconLit;

    for (let y = 0; y < H; y += 1) {
      for (let z = z0; z < z0 + SPAN; z += 1) {
        for (let x = x0; x < x0 + SPAN; x += 1) {
          const id = this.island.get(x, y, z);
          if (id === AIR) continue;
          if (id === TORCH) this.emitPost(x, y, z, position, normal, uv, colour, index);
          else this.emitCube(x, y, z, id, lit, position, normal, uv, colour, index);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, this.skin);
    mesh.matrixAutoUpdate = false;
    mesh.name = `chunk-${key}`;
    this.group.add(mesh);
    this.chunks.set(key, mesh);
  }

  emitCube(x, y, z, id, lit, position, normal, uv, colour, index) {
    for (const face of FACES) {
      const neighbour = this.island.get(x + face.n[0], y + face.n[1], z + face.n[2]);
      if (occludes(neighbour)) continue;
      this.emitFace(x, y, z, tileFor(id, face.n, lit), face, tint(id, face.light), position, normal, uv, colour, index);
    }
  }

  emitPost(x, y, z, position, normal, uv, colour, index) {
    for (const face of POST) {
      this.emitFace(x, y, z, TILE.TORCH, face, tint(TORCH, face.light), position, normal, uv, colour, index);
    }
  }

  emitFace(x, y, z, tile, face, rgb, position, normal, uv, colour, index) {
    const [u0, v0, u1, v1] = this.atlas.uv(tile);
    const first = position.length / 3;
    for (let i = 0; i < 4; i += 1) {
      const corner = face.corners[i];
      position.push(x + corner[0], y + corner[1], z + corner[2]);
      normal.push(face.n[0], face.n[1], face.n[2]);
      const [cu, cv] = CORNERS[i];
      uv.push(u0 + cu * (u1 - u0), v0 + cv * (v1 - v0));
      colour.push(rgb[0], rgb[1], rgb[2]);
    }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
}
