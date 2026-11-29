// Ember Spire — the twist. One job: the ember sea itself. A molten plane that
// climbs one block every fifteen seconds, warning for three, swallowing every
// block it touches and telling the game when it rises or reaches the Beacon.
import * as THREE from 'three';
import { SEA } from './tuning.js';
import { paintLava } from './paint.js';

export class EmberSea {
  constructor(scene, island, handlers = {}) {
    this.island = island;
    this.onRise = handlers.onRise ?? (() => {});
    this.onWarn = handlers.onWarn ?? (() => {});
    this.onDevour = handlers.onDevour ?? (() => {});
    this.onBeaconLost = handlers.onBeaconLost ?? (() => {});

    this.level = SEA.TOP;
    this.elapsed = 0;
    this.nextAt = SEA.EVERY;
    this.warned = false;
    this.time = 0;

    this.texture = paintLava();
    this.surface = new THREE.Mesh(
      new THREE.PlaneGeometry(SEA.SPAN, SEA.SPAN),
      new THREE.MeshBasicMaterial({ map: this.texture, fog: true }),
    );
    this.surface.rotation.x = -Math.PI / 2;
    this.surface.position.y = SEA.TOP;
    this.surface.name = 'ember-sea';
    scene.add(this.surface);

    this.glowTexture = this.texture.clone();
    this.glowTexture.needsUpdate = true;
    this.glowTexture.repeat.set(12, 12);
    this.glow = new THREE.Mesh(
      new THREE.PlaneGeometry(SEA.SPAN * 1.3, SEA.SPAN * 1.3),
      new THREE.MeshBasicMaterial({
        map: this.glowTexture,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.y = SEA.TOP + 0.05;
    scene.add(this.glow);

    this.light = new THREE.PointLight(0xff6a1c, 2.2, 95, 1.4);
    this.light.position.set(0, SEA.TOP + 4, 0);
    scene.add(this.light);
  }

  get untilRise() {
    return Math.max(0, this.nextAt - this.elapsed);
  }

  get warning() {
    return this.untilRise <= SEA.WARN;
  }

  attach(island) {
    this.island = island;
    this.reset();
  }

  reset() {
    this.level = SEA.TOP;
    this.elapsed = 0;
    this.nextAt = SEA.EVERY;
    this.warned = false;
    this.sync();
  }

  sync() {
    this.surface.position.y = this.level;
    this.glow.position.y = this.level + 0.05;
    this.light.position.y = this.level + 4;
  }

  /** Test hook and the beacon-loss check share this absolute setter. */
  setLevel(level) {
    this.level = Math.max(SEA.TOP, Math.floor(level));
    this.sync();
    const eaten = this.island.devour(this.level);
    if (eaten.length) this.onDevour(eaten);
    if (this.level >= SEA.BEACON_Y && !this.island.beaconLit) this.onBeaconLost();
  }

  consumeHere() {
    const eaten = this.island.devour(this.level);
    if (eaten.length) this.onDevour(eaten);
    if (this.level >= SEA.BEACON_Y && !this.island.beaconLit) this.onBeaconLost();
  }

  update(dt) {
    this.time += dt;
    this.elapsed += dt;

    if (this.warning && !this.warned) {
      this.warned = true;
      this.onWarn();
    }
    if (this.elapsed >= this.nextAt) {
      this.nextAt += SEA.EVERY;
      this.level += SEA.STEP;
      this.warned = false;
      this.sync();
      this.consumeHere();
      this.onRise(this.level);
    }

    this.texture.offset.x = (this.time * 0.013) % 1;
    this.texture.offset.y = (this.time * 0.007) % 1;
    this.glowTexture.offset.x = (this.time * 0.021) % 1;
    this.glowTexture.offset.y = (-this.time * 0.015) % 1;

    const pulse = this.warning
      ? 0.5 + Math.sin(this.time * 10) * 0.22
      : 0.45;
    this.glow.material.opacity = pulse * 0.8;
    this.light.intensity = 1.8 + pulse * 1.8;
  }

  /** How far below the player the sea is, for the rumble mix. */
  closeness(feetY) {
    const gap = Math.max(0, feetY - this.level);
    return Math.max(0.12, Math.min(1, 1 - gap / 26));
  }
}
