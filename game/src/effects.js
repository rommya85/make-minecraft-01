// Small voxel debris for feedback: block-break bursts, embers spat out by the rising
// lava, gold dust around a lit Beacon and the final win shower. Meshes are pooled so a
// long run does not leak materials.
import * as THREE from 'three';
import { seeded } from './rng.js';

const MAX = 320;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.random = seeded(9917);
    this.geometry = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    this.pool = [];
    this.live = [];
    this.sparkClock = 0;
    for (let i = 0; i < MAX; i += 1) {
      const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, velocity: new THREE.Vector3(), spin: 0, life: 0, maxLife: 0 });
    }
  }

  obtain(color) {
    const particle = this.pool.pop();
    if (!particle) return null;
    particle.mesh.visible = true;
    particle.mesh.material.color.set(color);
    particle.mesh.material.opacity = 1;
    particle.mesh.scale.setScalar(0.7 + this.random() * 0.9);
    particle.life = 0;
    this.live.push(particle);
    return particle;
  }

  /** Chips of the broken block flying out of its cell. */
  blockBurst(cell, color, count = 12) {
    for (let i = 0; i < count; i += 1) {
      const particle = this.obtain(color);
      if (!particle) return;
      particle.mesh.position.set(cell.x + 0.2 + this.random() * 0.6, cell.y + 0.2 + this.random() * 0.6, cell.z + 0.2 + this.random() * 0.6);
      particle.velocity.set((this.random() - 0.5) * 4.4, 1.5 + this.random() * 3.4, (this.random() - 0.5) * 4.4);
      particle.spin = (this.random() - 0.5) * 12;
      particle.maxLife = 0.6 + this.random() * 0.6;
    }
  }

  /** Embers lifted off the lava where it just ate the island. */
  sizzle(points, count = 22) {
    for (let i = 0; i < count; i += 1) {
      const point = points[Math.floor(this.random() * points.length)];
      if (!point) return;
      const particle = this.obtain(this.random() < 0.5 ? '#ffb756' : '#ff6a24');
      if (!particle) return;
      particle.mesh.position.set(point[0] + this.random(), point[1] + 0.1 + this.random() * 0.4, point[2] + this.random());
      particle.velocity.set((this.random() - 0.5) * 1.8, 2.4 + this.random() * 3.2, (this.random() - 0.5) * 1.8);
      particle.spin = (this.random() - 0.5) * 6;
      particle.maxLife = 0.8 + this.random() * 0.9;
    }
  }

  /** A knot of golden dust orbiting a lit Beacon. */
  beaconDust(center, dt) {
    this.sparkClock += dt;
    if (this.sparkClock < 0.08) return;
    this.sparkClock = 0;
    const particle = this.obtain(this.random() < 0.4 ? '#fff2bc' : '#ffbf4d');
    if (!particle) return;
    const angle = this.random() * Math.PI * 2;
    const radius = 0.4 + this.random() * 0.9;
    particle.mesh.position.set(center.x + Math.cos(angle) * radius, center.y + 0.4 + this.random() * 2.6, center.z + Math.sin(angle) * radius);
    particle.velocity.set(Math.cos(angle) * 0.4, 1.1 + this.random(), Math.sin(angle) * 0.4);
    particle.spin = 3;
    particle.maxLife = 1 + this.random();
  }

  /** Golden and teal confetti for the win screen. */
  celebration(center) {
    for (let i = 0; i < 90; i += 1) {
      const color = ['#ffd27a', '#ff8a3d', '#8fe0c8', '#fff2cf'][Math.floor(this.random() * 4)];
      const particle = this.obtain(color);
      if (!particle) return;
      particle.mesh.position.set(center.x + (this.random() - 0.5) * 4, center.y + 2 + this.random() * 6, center.z + (this.random() - 0.5) * 4);
      particle.velocity.set((this.random() - 0.5) * 7, 1 + this.random() * 6, (this.random() - 0.5) * 7);
      particle.spin = (this.random() - 0.5) * 14;
      particle.maxLife = 1.4 + this.random() * 1.7;
    }
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i -= 1) {
      const particle = this.live[i];
      particle.life += dt;
      if (particle.life >= particle.maxLife) {
        particle.mesh.visible = false;
        this.pool.push(particle);
        this.live.splice(i, 1);
        continue;
      }
      particle.velocity.y -= 15 * dt;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      particle.mesh.rotation.x += particle.spin * dt;
      particle.mesh.rotation.y += particle.spin * 0.7 * dt;
      const fade = 1 - particle.life / particle.maxLife;
      particle.mesh.material.opacity = Math.min(1, fade * 2);
      particle.mesh.scale.multiplyScalar(1 - dt * 0.35);
    }
  }

  clear() {
    for (const particle of this.live) {
      particle.mesh.visible = false;
      this.pool.push(particle);
    }
    this.live.length = 0;
  }
}
