// Ember Spire — the small theatre of breaking, placing and burning. One job:
// a pooled instanced particle system plus a screen-shake value the camera reads.
import * as THREE from 'three';
import { BLOCK_LOOK } from './tuning.js';

const POOL = 320;

function hexToRgb(hex) {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((c) => c / 255);
}

export class Embers {
  constructor(scene) {
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: false });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, POOL);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'embers';
    scene.add(this.mesh);

    this.particles = [];
    for (let i = 0; i < POOL; i += 1) {
      this.particles.push({
        alive: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0,
        span: 1,
        size: 0.1,
        r: 1, g: 1, b: 1,
      });
    }
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.colours = new Float32Array(POOL * 3);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(this.colours, 3);
    this.shakeAmount = 0;
    this.hideAll();
  }

  hideAll() {
    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < POOL; i += 1) this.mesh.setMatrixAt(i, this.dummy.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  spawn(x, y, z, rgb, count, spread = 2.6, size = 0.11) {
    for (let n = 0; n < count; n += 1) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % POOL;
      p.alive = true;
      p.x = x + (Math.random() - 0.5) * 0.7;
      p.y = y + (Math.random() - 0.5) * 0.7;
      p.z = z + (Math.random() - 0.5) * 0.7;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = Math.random() * spread * 0.9;
      p.vz = (Math.random() - 0.5) * spread;
      p.span = 0.45 + Math.random() * 0.55;
      p.life = p.span;
      p.size = size * (0.6 + Math.random() * 0.8);
      const jitter = 0.85 + Math.random() * 0.3;
      p.r = Math.min(1, rgb[0] * jitter);
      p.g = Math.min(1, rgb[1] * jitter);
      p.b = Math.min(1, rgb[2] * jitter);
    }
  }

  /** A block shatters into its own colours. */
  burst(x, y, z, blockId) {
    const look = BLOCK_LOOK[blockId];
    const rgb = hexToRgb(look?.colour ?? '#ffffff');
    this.spawn(x + 0.5, y + 0.5, z + 0.5, rgb, 14, 3.1, 0.1);
    if (blockId === 6) this.spawn(x + 0.5, y + 0.5, z + 0.5, [1, 0.55, 0.1], 10, 3.8, 0.07);
  }

  /** Sparks along the lava line where blocks are being swallowed. */
  sizzle(cells) {
    const sample = Math.min(10, cells.length);
    for (let i = 0; i < sample; i += 1) {
      const [x, y, z] = cells[Math.floor(Math.random() * cells.length)];
      this.spawn(
        x + 0.5, y + 0.9, z + 0.5,
        [1, 0.55, 0.12], 8, 2.4, 0.08,
      );
    }
  }

  sparkle(x, y, z, count = 20) {
    this.spawn(x, y, z, [1, 0.9, 0.5], count, 5.2, 0.09);
  }

  shake(amount) {
    this.shakeAmount = Math.min(1, this.shakeAmount + amount);
  }

  offset() {
    if (this.shakeAmount <= 0.001) return 0;
    return this.shakeAmount * this.shakeAmount * 0.4;
  }

  update(dt) {
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.6);
    this.dummy.rotation.set(0, 0, 0);
    for (let i = 0; i < POOL; i += 1) {
      const p = this.particles[i];
      if (!p.alive) {
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        this.dummy.scale.setScalar(0);
        this.dummy.position.set(0, -999, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= 19 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = Math.max(0, p.life / p.span);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(p.size * (0.5 + fade * 0.7));
      this.dummy.rotation.y = p.life * 4;
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.colours[i * 3] = p.r * fade;
      this.colours[i * 3 + 1] = p.g * fade;
      this.colours[i * 3 + 2] = p.b * fade;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
