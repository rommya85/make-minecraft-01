// Turns the voxel grid into triangles. One BufferGeometry per 16 x 16 column chunk,
// only faces that touch open air, with baked per-face shading in the vertex colours and
// atlas UVs. Chunks the world flagged as changed are rebuilt; the rest stay untouched.
import * as THREE from 'three';
import { AIR, BEACON, BLOCKS, GRID, TORCH } from './settings.js';

const { sx, sy, sz, minX, minZ, chunk } = GRID;

// Corner order is counter-clockwise seen from outside the cube. UVs follow that order.
const FACES = [
  {
    normal: [-1, 0, 0], shade: 0.74,
    corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]],
    uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
  },
  {
    normal: [1, 0, 0], shade: 0.86,
    corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
    uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
  },
  {
    normal: [0, -1, 0], shade: 0.48,
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, 1, 0], shade: 1.0,
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, 0, -1], shade: 0.62,
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, 0, 1], shade: 0.78,
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
];

const TORCH_BOX = { min: 0.36, max: 0.64, top: 0.78 };

function hidesFace(id) {
  return id !== AIR && id !== TORCH;
}

function atlasCell(block, axis, positive) {
  const faces = BLOCKS[block].face;
  if (axis === 1) return positive ? faces.top : faces.bottom;
  return faces.side;
}

/** The renderable block meshes for one island. */
export class IslandMesher {
  constructor(island, atlas) {
    this.island = island;
    this.atlas = atlas;
    this.group = new THREE.Group();
    this.group.name = 'island';
    this.material = new THREE.MeshLambertMaterial({
      map: atlas.texture,
      vertexColors: true,
      alphaTest: 0.5,
    });
    this.meshes = new Map();
    this.buildAll();
  }

  buildAll() {
    const columns = sx / chunk;
    for (let cz = 0; cz < columns; cz += 1) {
      for (let cx = 0; cx < columns; cx += 1) this.buildChunk(cx, cz);
    }
  }

  /** Rebuild only the chunks marked dirty by block edits. */
  refresh() {
    if (this.island.dirty.size === 0) return;
    for (const key of this.island.dirty) {
      const [cx, cz] = key.split(',').map(Number);
      this.buildChunk(cx, cz);
    }
    this.island.dirty.clear();
  }

  removeChunk(key) {
    const mesh = this.meshes.get(key);
    if (!mesh) return;
    this.group.remove(mesh);
    mesh.geometry.dispose();
    this.meshes.delete(key);
  }

  dispose() {
    for (const key of [...this.meshes.keys()]) this.removeChunk(key);
  }

  buildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    this.removeChunk(key);

    const position = [];
    const normal = [];
    const uv = [];
    const color = [];
    const index = [];
    const originX = minX + cx * chunk;
    const originZ = minZ + cz * chunk;

    for (let y = 0; y < sy; y += 1) {
      for (let z = originZ; z < originZ + chunk; z += 1) {
        for (let x = originX; x < originX + chunk; x += 1) {
          const id = this.island.get(x, y, z);
          if (id === AIR || id === BEACON) continue;
          if (id === TORCH) this.emitTorch(x, y, z, position, normal, uv, color, index);
          else this.emitCube(x, y, z, id, position, normal, uv, color, index);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.name = `chunk-${cx}-${cz}`;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.meshes.set(key, mesh);
  }

  emitQuad(corners, faceNormal, cell, uvCorners, shade, uvRange, position, normal, uv, color, index) {
    const start = position.length / 3;
    for (let corner = 0; corner < 4; corner += 1) {
      const [ox, oy, oz] = corners[corner];
      position.push(cell.x + ox, cell.y + oy, cell.z + oz);
      normal.push(faceNormal[0], faceNormal[1], faceNormal[2]);
      const [u, v] = uvCorners[corner];
      uv.push(uvRange[0] + u * (uvRange[2] - uvRange[0]), uvRange[1] + v * (uvRange[3] - uvRange[1]));
      color.push(shade, shade, shade);
    }
    index.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  emitCube(x, y, z, id, position, normal, uv, color, index) {
    const cell = { x, y, z };
    for (const face of FACES) {
      const neighbour = this.island.get(x + face.normal[0], y + face.normal[1], z + face.normal[2]);
      if (hidesFace(neighbour)) continue;
      const positive = face.normal[0] + face.normal[1] + face.normal[2] > 0;
      const cellTile = atlasCell(id, Math.abs(face.normal[0]) + Math.abs(face.normal[2]) > 0 ? 0 : 1, positive);
      this.emitQuad(face.corners, face.normal, cell, face.uv, face.shade, this.atlas.uv(cellTile), position, normal, uv, color, index);
    }
  }

  /** A torch is a narrow stick so it reads as a light, not a full block. */
  emitTorch(x, y, z, position, normal, uv, color, index) {
    const lo = TORCH_BOX.min;
    const hi = TORCH_BOX.max;
    const top = TORCH_BOX.top;
    const box = [
      { normal: [-1, 0, 0], shade: 0.82, corners: [[lo, 0, hi], [lo, top, hi], [lo, top, lo], [lo, 0, lo]], uv: [[0, 0], [0, 1], [1, 1], [1, 0]] },
      { normal: [1, 0, 0], shade: 0.92, corners: [[hi, 0, lo], [hi, top, lo], [hi, top, hi], [hi, 0, hi]], uv: [[0, 0], [0, 1], [1, 1], [1, 0]] },
      { normal: [0, 0, 1], shade: 0.9, corners: [[lo, 0, hi], [hi, 0, hi], [hi, top, hi], [lo, top, hi]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
      { normal: [0, 0, -1], shade: 0.76, corners: [[hi, 0, lo], [lo, 0, lo], [lo, top, lo], [hi, top, lo]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
      { normal: [0, 1, 0], shade: 1.0, corners: [[lo, top, hi], [hi, top, hi], [hi, top, lo], [lo, top, lo]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] },
    ];
    const uvRange = this.atlas.uv(BLOCKS[TORCH].face.side);
    for (const face of box) {
      this.emitQuad(face.corners, face.normal, { x, y, z }, face.uv, face.shade, uvRange, position, normal, uv, color, index);
    }
  }
}
