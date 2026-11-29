// Ember Spire — every pixel in the game is painted here at boot: a 4 x 4 sheet
// of 16 x 16 block tiles, a scrolling molten sheet, a sky strip and clouds.
// No image files and no network: only canvases and data the browser makes.
import * as THREE from 'three';
import { TILE } from './tuning.js';

const CELL = 16;
// Tiles per side of the sheet; 4 x 4 holds all 16 block and overlay tiles.
const SHEET = 4;

// Deterministic per-pixel hash so textures are stable between reloads.
function speck(x, y, salt) {
  let h = (salt * 7919 + x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL;
  canvas.height = CELL;
  return canvas;
}

function paint(pixel) {
  const canvas = tileCanvas();
  const ctx = canvas.getContext('2d');
  const layer = ctx.createImageData(CELL, CELL);
  for (let y = 0; y < CELL; y += 1) {
    for (let x = 0; x < CELL; x += 1) {
      const rgb = pixel(x, y);
      const at = (y * CELL + x) * 4;
      layer.data[at] = rgb[0];
      layer.data[at + 1] = rgb[1];
      layer.data[at + 2] = rgb[2];
      layer.data[at + 3] = rgb.length > 3 ? rgb[3] : 255;
    }
  }
  ctx.putImageData(layer, 0, 0);
  return canvas;
}

/** Warm brown soil, with a few darker pebbles. */
function dirtTile() {
  return paint((x, y) => {
    const grit = speck(x, y, 11);
    if (grit > 0.9) return [128, 92, 56];
    if (grit < 0.1) return [66, 45, 27];
    const n = (speck(x, y, 17) - 0.5) * 26;
    return [106 + n, 76 + n * 0.8, 48 + n * 0.6];
  });
}

/** Teal-green turf: dappled, never flat. */
function turfTile() {
  return paint((x, y) => {
    const grit = speck(x, y, 31);
    if (grit > 0.9) return [122, 190, 122];
    if (grit < 0.13) return [28, 78, 52];
    const n = (speck(x, y, 37) - 0.5) * 30;
    return [62 + n, 134 + n, 84 + n * 0.8];
  });
}

/** Grass block side: dirt with a ragged green lip along the top. */
function turfSideTile(dirt) {
  const canvas = tileCanvas();
  const ctx = canvas.getContext('2d');
  ctx.drawImage(dirt, 0, 0);
  const layer = ctx.getImageData(0, 0, CELL, CELL);
  for (let x = 0; x < CELL; x += 1) {
    const lip = 3 + Math.floor(speck(x, 0, 41) * 3);
    for (let y = 0; y < lip; y += 1) {
      const at = (y * CELL + x) * 4;
      const n = (speck(x, y, 43) - 0.5) * 26;
      layer.data[at] = 62 + n;
      layer.data[at + 1] = 134 + n;
      layer.data[at + 2] = 84 + n * 0.8;
    }
  }
  ctx.putImageData(layer, 0, 0);
  return canvas;
}

/** Cool teal-grey stone, the island's bones. */
function stoneTile() {
  return paint((x, y) => {
    const n = (speck(x, y, 51) - 0.5) * 34;
    return [110 + n, 124 + n, 120 + n];
  });
}

/** Stone plus five clusters of ore glints, in a 2 x 2 block each. */
function oreTile(glint, salt) {
  const canvas = stoneTile();
  const ctx = canvas.getContext('2d');
  const layer = ctx.getImageData(0, 0, CELL, CELL);
  for (let k = 0; k < 5; k += 1) {
    const gx = 1 + Math.floor(speck(k, 4, salt) * 13);
    const gy = 1 + Math.floor(speck(4, k, salt + 3) * 13);
    for (let dy = 0; dy < 2; dy += 1) {
      for (let dx = 0; dx < 2; dx += 1) {
        const at = ((gy + dy) * CELL + gx + dx) * 4;
        layer.data[at] = glint[0];
        layer.data[at + 1] = glint[1];
        layer.data[at + 2] = glint[2];
      }
    }
  }
  ctx.putImageData(layer, 0, 0);
  return canvas;
}

/** Ember ore: dark basalt split by glowing molten cracks. */
function emberTile() {
  const canvas = paint((x, y) => {
    const n = (speck(x, y, 61) - 0.5) * 22;
    return [56 + n, 46 + n, 48 + n];
  });
  const ctx = canvas.getContext('2d');
  const layer = ctx.getImageData(0, 0, CELL, CELL);
  for (let vein = 0; vein < 3; vein += 1) {
    let x = 2 + Math.floor(speck(vein, 0, 67) * 12);
    for (let y = 1; y < 15; y += 1) {
      x = Math.max(0, Math.min(15, x + Math.floor(speck(y, vein, 71) * 3) - 1));
      const hot = y % 3 === 0 ? [255, 206, 96] : [244, 112, 26];
      const at = (y * CELL + x) * 4;
      layer.data[at] = hot[0];
      layer.data[at + 1] = hot[1];
      layer.data[at + 2] = hot[2];
      if (x < 15 && speck(x, y, 73) > 0.5) {
        const right = (y * CELL + x + 1) * 4;
        layer.data[right] = 196;
        layer.data[right + 1] = 84;
        layer.data[right + 2] = 20;
      }
    }
  }
  ctx.putImageData(layer, 0, 0);
  return canvas;
}

/** Ashwood bark: vertical furrows. */
function barkTile() {
  return paint((x, y) => {
    const n = (speck(x, y, 83) - 0.5) * 18;
    if (x % 4 === 0) return [70 + n, 48 + n, 30 + n];
    return [110 + n, 78 + n * 0.9, 48 + n * 0.7];
  });
}

/** Ashwood rings for the cut top of a trunk. */
function ringsTile() {
  return paint((x, y) => {
    const ring = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    const n = (speck(x, y, 89) - 0.5) * 14;
    if (ring < 1.5) return [92 + n, 64 + n, 38 + n];
    if (Math.floor(ring) % 2 === 0) return [156 + n, 122 + n, 80 + n];
    return [126 + n, 94 + n, 60 + n];
  });
}

/** Dappled leaves with a few gaps to the sky. */
function leafTile() {
  return paint((x, y) => {
    const grit = speck(x, y, 97);
    if (grit > 0.88) return [14, 44, 26];
    if (grit < 0.16) return [104, 164, 76];
    const n = (speck(x, y, 101) - 0.5) * 26;
    return [52 + n, 106 + n, 56 + n * 0.7];
  });
}

/** Sawn planks, four boards to a tile. */
function plankTile() {
  return paint((x, y) => {
    const board = Math.floor(y / 4);
    const n = (speck(x, y, 107) - 0.5) * 16;
    if (y % 4 === 3) return [96 + n, 70 + n, 44 + n];
    if ((x + board * 5) % 8 === 0) return [120 + n, 88 + n, 54 + n];
    return [176 + n, 134 + n, 86 + n];
  });
}

/** A torch: mostly transparent, with a wooden stem and a hot flame. */
function torchTile() {
  return paint((x, y) => {
    if (y >= 7 && y <= 15 && x >= 7 && x <= 8) return [122, 88, 48];
    if (y >= 2 && y <= 6 && x >= 6 && x <= 9) {
      const core = x >= 7 && x <= 8 && y >= 3 && y <= 5;
      return core ? [255, 226, 122] : [245, 150, 52];
    }
    return [0, 0, 0, 0];
  });
}

/** Beacon crystal: pale slate when unlit, molten gold when lit. */
function beaconTile(lit) {
  return paint((x, y) => {
    const n = (speck(x, y, lit ? 113 : 109) - 0.5) * 16;
    if (lit) {
      if (x % 4 === 1) return [255, 226, 138];
      return [224 + n, 168 + n * 0.8, 66 + n * 0.5];
    }
    if (x % 4 === 1) return [164 + n, 182 + n, 192 + n];
    return [98 + n, 108 + n, 120 + n];
  });
}

/** Molten sheet for the ember sea. */
function lavaTile() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const layer = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const swell =
        (Math.sin(x * 0.21 + Math.sin(y * 0.33) * 1.6) +
          Math.sin(y * 0.17 + Math.sin(x * 0.29) * 1.2)) / 2;
      const heat = Math.max(0, Math.min(1, 0.5 + swell * 0.42 + (speck(x, y, 137) - 0.5) * 0.34));
      const rgb = heat > 0.8 ? [255, 214, 96]
        : heat > 0.56 ? [255, 132, 30]
          : heat > 0.34 ? [212, 72, 14]
            : [136, 38, 10];
      const at = (y * size + x) * 4;
      layer.data[at] = rgb[0];
      layer.data[at + 1] = rgb[1];
      layer.data[at + 2] = rgb[2];
      layer.data[at + 3] = 255;
    }
  }
  ctx.putImageData(layer, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.repeat.set(72, 72);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Dusk-warm vertical sky, painted into a narrow strip. */
function skyStrip() {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#243a5c');
  grad.addColorStop(0.4, '#6b8fae');
  grad.addColorStop(0.7, '#ccb491');
  grad.addColorStop(1, '#eab277');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** A soft square puff for the drifting blocky clouds. */
function cloudTile() {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const layer = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x - 15.5) / 15;
      const dy = (y - 13) / 9;
      const fall = 1 - Math.min(1, dx * dx + dy * dy);
      const at = (y * size + x) * 4;
      layer.data[at] = 255;
      layer.data[at + 1] = 238;
      layer.data[at + 2] = 218;
      layer.data[at + 3] = Math.max(0, Math.min(1, fall * 1.7)) * 220;
    }
  }
  ctx.putImageData(layer, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** Compose the 4 x 4 block sheet and hand back a tile -> uv lookup. */
export function paintAtlas() {
  const dirt = dirtTile();
  const cells = [];
  cells[TILE.GRASS_TOP] = turfTile();
  cells[TILE.GRASS_SIDE] = turfSideTile(dirt);
  cells[TILE.DIRT] = dirt;
  cells[TILE.STONE] = stoneTile();
  cells[TILE.COAL] = oreTile([24, 26, 28], 53);
  cells[TILE.IRON] = oreTile([222, 204, 176], 59);
  cells[TILE.EMBER] = emberTile();
  cells[TILE.BARK] = barkTile();
  cells[TILE.RINGS] = ringsTile();
  cells[TILE.LEAVES] = leafTile();
  cells[TILE.PLANKS] = plankTile();
  cells[TILE.TORCH] = torchTile();
  cells[TILE.BEACON_OFF] = beaconTile(false);
  cells[TILE.BEACON_ON] = beaconTile(true);
  cells[TILE.LAVA] = paint((x, y) => {
    const n = (speck(x, y, 149) - 0.5) * 40;
    return [236 + n, 106 + n, 22 + n];
  });
  cells[TILE.CRACK] = paint((x, y) => {
    const crack = speck(x, y, 151) > 0.72;
    return crack ? [20, 12, 8] : [0, 0, 0, 0];
  });

  const sheet = document.createElement('canvas');
  sheet.width = CELL * SHEET;
  sheet.height = CELL * SHEET;
  const ctx = sheet.getContext('2d');
  for (let i = 0; i < SHEET * SHEET; i += 1) {
    ctx.drawImage(cells[i], (i % SHEET) * CELL, Math.floor(i / SHEET) * CELL);
  }
  const texture = new THREE.CanvasTexture(sheet);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;

  // A half-texel inset keeps adjacent tiles from bleeding into each other.
  const edge = 0.5 / (CELL * SHEET);
  const uv = (tile) => {
    const col = tile % 4;
    const row = Math.floor(tile / 4);
    return [
      col / 4 + edge,
      1 - (row + 1) / 4 + edge,
      (col + 1) / 4 - edge,
      1 - row / 4 - edge,
    ];
  };
  return { texture, uv };
}

export const paints = {
  atlas: paintAtlas,
  lava: lavaTile,
  sky: skyStrip,
  clouds: cloudTile,
};

export function paintLava() {
  return lavaTile();
}

export function paintSky() {
  return skyStrip();
}

export function paintClouds() {
  return cloudTile();
}
