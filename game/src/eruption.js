// The twist made visible: one enormous lava sheet under the island. It climbs one block
// every fifteen seconds, eats every block it touches, glows harder before each rise and
// shakes the camera when it moves.
import * as THREE from 'three';
import { buildLavaTexture } from './atlas.js';
import { LAVA } from './settings.js';
import { seeded } from './rng.js';

export class LavaSea {
  constructor(scene, island, effects, sound) {
    this.island = island;
    this.effects = effects;
    this.sound = sound;
    this.random = seeded(4242);
    this.level = LAVA.startY;
    this.clock = 0;
    this.warned = false;
    this.shake = 0;
    this.sizzleClock = 0;
    this.texture = buildLavaTexture();
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      color: 0xffffff,
      fog: true,
    });
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), this.material);
    this.plane.rotation.x = -Math.PI / 2;
    this.plane.position.y = this.level + LAVA.surfaceLift;
    this.plane.renderOrder = -1;
    scene.add(this.plane);

    this.glow = new THREE.PointLight(0xff7330, 2.2, 130, 1.7);
    this.glow.position.set(0, this.level + 5, 0);
    scene.add(this.glow);
    this.targetY = this.plane.position.y;
  }

  reset() {
    this.level = LAVA.startY;
    this.clock = 0;
    this.warned = false;
    this.shake = 0;
    this.targetY = this.level + LAVA.surfaceLift;
    this.plane.position.y = this.targetY;
    this.glow.position.y = this.level + 5;
  }

  /** Seconds until the next block of lava arrives. */
  secondsToRise() {
    return LAVA.riseEvery - this.clock;
  }

  get warning() {
    return this.secondsToRise() <= LAVA.warning;
  }

  /** Advance the rise clock. Returns true on the frame the sea climbs a block. */
  update(dt, playing) {
    this.texture.offset.x = (this.texture.offset.x + dt * 0.012) % 1;
    this.texture.offset.y = (this.texture.offset.y + dt * 0.006) % 1;
    this.plane.position.y += (this.targetY - this.plane.position.y) * Math.min(1, dt * 3.2);
    this.plane.material.color.setHSL(0.052, 0.88, 0.57 + Math.sin(performance.now() * 0.0012) * 0.04);
    this.glow.position.y = this.plane.position.y + 4;
    this.glow.intensity = this.warning ? 3.6 + Math.sin(performance.now() * 0.012) * 0.9 : 2.5;

    if (!playing) return false;

    if (!this.warned && this.secondsToRise() <= LAVA.warning) {
      this.warned = true;
      this.sound.riseWarning();
    }

    this.clock += dt;
    let climbed = false;
    while (this.clock >= LAVA.riseEvery) {
      this.clock -= LAVA.riseEvery;
      this.warned = false;
      this.rise();
      climbed = true;
    }

    // A thin rain of embers off the lava's edge when it is close to the island.
    this.sizzleClock += dt;
    if (this.sizzleClock > 0.5 && this.level > 0) {
      this.sizzleClock = 0;
      const angle = this.random() * Math.PI * 2;
      const radius = 8 + this.random() * 18;
      this.effects.sizzle([[Math.cos(angle) * radius, this.level, Math.sin(angle) * radius]], 2);
    }
    return climbed;
  }

  /** Raise the sea one block and let it consume the island's new waterline. */
  rise() {
    this.level += 1;
    this.targetY = this.level + LAVA.surfaceLift;
    this.shake = 1;
    const eaten = this.island.swallowBelow(this.level);
    if (eaten.length > 0) {
      const sample = [];
      for (let i = 0; i < Math.min(34, eaten.length); i += 1) {
        sample.push(eaten[Math.floor(this.random() * eaten.length)]);
      }
      this.effects.sizzle(sample, 44);
    }
    this.sound.lavaRise();
    return eaten;
  }

  /** Test/screenshot hook: jump the sea to an exact level, consuming as it would. */
  setLevel(level, silent = false) {
    this.level = Math.max(LAVA.startY, Math.floor(level));
    this.targetY = this.level + LAVA.surfaceLift;
    this.plane.position.y = this.targetY;
    if (!silent) this.island.swallowBelow(this.level);
    this.shake = silent ? 0 : 0.6;
    return this.island.dirty;
  }

  /** 0..1, how close the lava is to the beacon platform. */
  threat() {
    return Math.min(1, Math.max(0, (this.level - LAVA.startY) / (LAVA.beaconY - LAVA.startY)));
  }
}
