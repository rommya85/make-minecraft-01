// Every surface in Ember Spire is painted here, in code: a 4 x 4 atlas of 16 px tiles
// (grass, soils, ores, ashwood, leaves, planks, torch, beacon), plus the crack overlay,
// the rolling lava sheet and the soft sun glow. Nearest-neighbour keeps it blocky.
import * as THREE from 'three';
import { ATLAS } from './settings.js';

const SHEET = 4;
const TILE_PX = 16;

const CSS = {
  grass: '#468a58', grassDark: '#356b45', grassLight: '#63a56c',
  soil: '#83583a', soilDark: '#684430', soilLight: '#9b6d4a',
  stone: '#6f7b79', stoneDark: '#5a6664', stoneLight: '#8a9692',
  teal: '#58706f', coal: '#26262b', iron: '#cfc0a6',
  emberDark: '#3a2928', ember: '#ff7d2e', emberHot: '#ffd27a',
  bark: '#5b3d29', barkLight: '#75553b', barkDark: '#402a1d',
  ring: '#a58258', leaf: '#3c7a4c', leafLight: '#55965c', leafDark: '#2c5a3a',
  board: '#c49a63', boardLight: '#ddb37c', boardDark: '#8a6440',
  crystalOff: '#7d94a6', crystalOffDark: '#586c7e', crystalOn: '#ffc94f', crystalOnDark: '#d98a25',
};

/** Paint one 16 px tile at atlas cell `tile`, calling `paint(px, rng)`. */
function paintTile(context, tile, paint) {
  const ox = (tile % SHEET) * TILE_PX;
  const oy = Math.floor(tile / SHEET) * TILE_PX;
  const rng = (() => {
    let s = 0x9e3779b9 ^ (tile * 0x85ebca6b);
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  const px = (x, y, color) => {
    context.fillStyle = color;
    context.fillRect(ox + x, oy + y, 1, 1);
  };
  const fill = (color) => {
    context.fillStyle = color;
    context.fillRect(ox, oy, TILE_PX, TILE_PX);
  };
  paint({ px, fill, rng });
}

function speckle(px, rng, colors, count) {
  for (let i = 0; i < count; i += 1) {
    px(Math.floor(rng() * TILE_PX), Math.floor(rng() * TILE_PX), colors[Math.floor(rng() * colors.length)]);
  }
}

/** One tile per entry in ATLAS, in the same order. */
function paintAll(context) {
  paintTile(context, ATLAS.grassTop, ({ px, fill, rng }) => {
    fill(CSS.grass);
    speckle(px, rng, [CSS.grassLight, CSS.grassDark], 34);
    for (let i = 0; i < 5; i += 1) {
      const x = Math.floor(rng() * 14);
      const y = Math.floor(rng() * 15);
      px(x, y, CSS.grassLight);
      px(x + 1, y, CSS.grassLight);
      px(x, y + 1, CSS.grassDark);
    }
  });

  paintTile(context, ATLAS.grassSide, ({ px, fill, rng }) => {
    fill(CSS.soil);
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        if (y === 3 && rng() < 0.35) continue;
        px(x, y, rng() < 0.25 ? CSS.grassDark : CSS.grass);
      }
    }
    for (let x = 0; x < 16; x += 1) if (rng() < 0.55) px(x, 4, CSS.grassDark);
    speckle(px, rng, [CSS.soilDark, CSS.soilLight], 44);
  });

  paintTile(context, ATLAS.dirt, ({ px, fill, rng }) => {
    fill(CSS.soil);
    speckle(px, rng, [CSS.soilDark, CSS.soilLight, '#744b31'], 50);
    for (let i = 0; i < 6; i += 1) {
      const x = Math.floor(rng() * 15);
      const y = Math.floor(rng() * 15);
      px(x, y, CSS.soilDark);
      px(x + 1, y, CSS.soilDark);
    }
  });

  paintTile(context, ATLAS.stone, ({ px, fill, rng }) => {
    fill(CSS.stone);
    speckle(px, rng, [CSS.stoneDark, CSS.stoneLight, CSS.teal], 46);
    for (let i = 0; i < 3; i += 1) {
      const x = Math.floor(rng() * 12) + 1;
      const y = Math.floor(rng() * 13) + 1;
      px(x, y, CSS.stoneDark);
      px(x + 1, y, CSS.stoneDark);
      px(x + 2, y, CSS.stoneDark);
      px(x + 2, y + 1, CSS.stoneDark);
    }
  });

  paintTile(context, ATLAS.coal, ({ fill, px, rng }) => {
    fill(CSS.stone);
    speckle(px, rng, [CSS.stoneDark, CSS.stoneLight], 44);
    for (let i = 0; i < 7; i += 1) {
      const x = Math.floor(rng() * 13) + 1;
      const y = Math.floor(rng() * 13) + 1;
      px(x, y, CSS.coal);
      px(x + 1, y, CSS.coal);
      px(x, y + 1, '#1a1a1e');
      px(x + 1, y + 1, CSS.coal);
    }
  });

  paintTile(context, ATLAS.iron, ({ fill, px, rng }) => {
    fill(CSS.stone);
    speckle(px, rng, [CSS.stoneDark, CSS.stoneLight], 44);
    for (let i = 0; i < 7; i += 1) {
      const x = Math.floor(rng() * 13) + 1;
      const y = Math.floor(rng() * 13) + 1;
      px(x, y, CSS.iron);
      px(x + 1, y, CSS.iron);
      px(x, y - 1, '#efe3cf');
      px(x + 1, y + 1, '#9c8a70');
    }
  });

  paintTile(context, ATLAS.ember, ({ fill, px, rng }) => {
    fill('#472823');
    speckle(px, rng, ['#57302a', '#35201d', '#6b3a2a'], 46);
    // Glowing fissures wander down the tile, with hot pockets between them.
    for (let crack = 0; crack < 5; crack += 1) {
      let x = Math.floor(rng() * 14) + 1;
      for (let y = 0; y < 16; y += 1) {
        px(x, y, rng() < 0.4 ? CSS.emberHot : CSS.ember);
        if (rng() < 0.35) px(x + 1, y, '#d75f21');
        if (rng() < 0.2) px(x - 1, y, '#9e3f19');
        x += rng() < 0.5 ? -1 : 1;
        x = Math.max(1, Math.min(14, x));
      }
    }
    for (let i = 0; i < 9; i += 1) px(Math.floor(rng() * 16), Math.floor(rng() * 16), rng() < 0.4 ? '#fff0b0' : CSS.emberHot);
  });

  paintTile(context, ATLAS.woodSide, ({ px, fill, rng }) => {
    fill(CSS.bark);
    for (let x = 0; x < 16; x += 1) {
      const hue = rng();
      const color = hue < 0.25 ? CSS.barkDark : hue < 0.55 ? CSS.barkLight : CSS.bark;
      for (let y = 0; y < 16; y += 1) if (rng() < 0.82) px(x, y, color);
    }
    for (let i = 0; i < 3; i += 1) {
      const x = Math.floor(rng() * 14) + 1;
      for (let y = 2; y < 14; y += 2) px(x, y, CSS.barkDark);
    }
  });

  paintTile(context, ATLAS.woodTop, ({ px, fill, rng }) => {
    fill(CSS.ring);
    for (let ring = 6; ring >= 1; ring -= 1) {
      const radius = ring * 1.25;
      for (let a = 0; a < 360; a += 4) {
        const x = Math.round(7.5 + Math.cos((a * Math.PI) / 180) * radius);
        const y = Math.round(7.5 + Math.sin((a * Math.PI) / 180) * radius);
        if (x >= 0 && x < 16 && y >= 0 && y < 16) px(x, y, ring % 2 ? CSS.bark : CSS.barkLight);
      }
    }
    px(7, 7, CSS.barkDark);
    px(8, 7, CSS.barkDark);
    speckle(px, rng, [CSS.barkLight, CSS.boardDark], 12);
  });

  paintTile(context, ATLAS.leaves, ({ px, fill, rng }) => {
    fill(CSS.leaf);
    speckle(px, rng, [CSS.leafLight, CSS.leafDark, '#447f4c'], 56);
    for (let i = 0; i < 5; i += 1) {
      const x = Math.floor(rng() * 15);
      const y = Math.floor(rng() * 15);
      px(x, y, CSS.leafDark);
      px(x, y + 1, CSS.leafDark);
      px(x + 1, y, CSS.leafLight);
    }
  });

  paintTile(context, ATLAS.planks, ({ px, fill, rng }) => {
    fill(CSS.board);
    for (let board = 0; board < 4; board += 1) {
      const y0 = board * 4;
      for (let x = 0; x < 16; x += 1) px(x, y0, CSS.boardLight);
      for (let x = 0; x < 16; x += 1) if (rng() < 0.4) px(x, y0 + 3, CSS.boardDark);
      for (let i = 0; i < 3; i += 1) {
        const x = Math.floor(rng() * 16);
        for (let y = y0 + 1; y < y0 + 3; y += 1) if (rng() < 0.5) px(x, y, CSS.boardLight);
      }
    }
    for (let x = 0; x < 16; x += 1) px(x, 15, CSS.boardDark);
  });

  paintTile(context, ATLAS.torch, ({ px }) => {
    // Transparent cell with a short stick and a hot tip; used by the thin torch mesh.
    for (let y = 8; y < 16; y += 1) {
      px(7, y, CSS.bark);
      px(8, y, CSS.barkLight);
    }
    px(7, 7, CSS.emberHot);
    px(8, 7, CSS.ember);
    px(6, 6, CSS.ember);
    px(7, 6, '#ffe6a3');
    px(8, 6, CSS.emberHot);
    px(9, 7, CSS.ember);
    px(7, 5, '#fff3c4');
  });

  paintTile(context, ATLAS.beaconOff, ({ px, fill, rng }) => {
    fill(CSS.crystalOffDark);
    for (let i = 0; i < 40; i += 1) {
      const x = Math.floor(rng() * 16);
      const y = Math.floor(rng() * 16);
      px(x, y, (x + y) % 5 < 2 ? CSS.crystalOff : '#93a9b8');
    }
    for (let y = 0; y < 16; y += 1) px(4 + (y % 3), y, '#a9bdc9');
  });

  paintTile(context, ATLAS.beaconOn, ({ px, fill, rng }) => {
    fill(CSS.crystalOnDark);
    for (let i = 0; i < 60; i += 1) {
      const x = Math.floor(rng() * 16);
      const y = Math.floor(rng() * 16);
      px(x, y, rng() < 0.5 ? CSS.crystalOn : '#ffe9a6');
    }
    for (let y = 0; y < 16; y += 1) px(4 + (y % 3), y, '#fff6cf');
  });

  paintTile(context, ATLAS.spare, ({ px, fill, rng }) => {
    fill('#2a2430');
    speckle(px, rng, ['#352d3c', '#241e29'], 50);
  });

  paintTile(context, ATLAS.spare2, ({ px, fill, rng }) => {
    fill('#1e222a');
    speckle(px, rng, ['#2a303a', '#171a20'], 50);
  });
}

function tileTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Build the atlas canvas and its UV lookup: [u0, v0, u1, v1] for a tile. */
export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET * TILE_PX;
  canvas.height = SHEET * TILE_PX;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  paintAll(context);

  const texture = tileTexture(canvas);
  const inset = 0.0015;
  const uv = (tile) => {
    const column = tile % SHEET;
    const row = Math.floor(tile / SHEET);
    return [
      column / SHEET + inset,
      1 - (row + 1) / SHEET + inset,
      (column + 1) / SHEET - inset,
      1 - row / SHEET - inset,
    ];
  };
  return { texture, uv, canvas };
}

/** Dark cracks on a transparent sheet, laid over the block being mined. */
export function buildCrackTexture() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const rng = (() => {
    let s = 1234567;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  })();
  context.strokeStyle = 'rgba(20, 14, 18, 0.9)';
  context.lineWidth = 1.4;
  for (let i = 0; i < 7; i += 1) {
    let x = size / 2 + (rng() - 0.5) * 6;
    let y = size / 2 + (rng() - 0.5) * 6;
    context.beginPath();
    context.moveTo(x, y);
    for (let step = 0; step < 5; step += 1) {
      x += (rng() - 0.5) * 14;
      y += (rng() - 0.5) * 14;
      context.lineTo(x, y);
    }
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** The lava sheet: hot blotches that scroll and pulse under the island. */
export function buildLavaTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const wave = Math.sin(x * 0.24 + Math.sin(y * 0.11) * 2.1) * 0.5 + Math.sin(y * 0.18 + x * 0.07) * 0.5;
      const cell = Math.sin((x * 0.7 + y * 0.4) * 0.9) * 0.2;
      const heat = Math.min(1, Math.max(0, 0.5 + wave * 0.25 + cell));
      const i = (y * size + x) * 4;
      image.data[i] = 118 + heat * 128;
      image.data[i + 1] = 28 + heat * 88;
      image.data[i + 2] = 8 + heat * 20;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(22, 22);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A soft round glow for the sun, lava haze and beacon sparks. */
export function buildGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,222,150,0.8)');
  gradient.addColorStop(1, 'rgba(255,140,60,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
