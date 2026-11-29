// Ember Spire — the game itself. One job: wire the island, hero, camera, sea,
// HUD and sound into a loop, own the rules (mine, build, light the Beacon,
// drown, restart) and expose small hooks a test harness can drive.
import * as THREE from 'three';
import {
  AIR, BEACON, BLOCK_LOOK, EMBER, GOAL_ORE, HERO, HOTBAR, POINTS, SEA, START_PACK,
} from './tuning.js';
import { Island } from './terrain.js';
import { ChunkBuilder } from './chunkbuilder.js';
import { EmberSea } from './eruption.js';
import { Embers } from './effects.js';
import { Hero, OrbitCamera } from './avatar.js';
import { paintAtlas } from './paint.js';

export class Session {
  constructor({ seed, scene, camera, renderer, controls, hud, sound }) {
    this.seed = seed;
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.controls = controls;
    this.hud = hud;
    this.sound = sound;

    this.island = new Island(seed);
    this.atlas = paintAtlas();
    this.mesher = new ChunkBuilder(this.island, this.atlas);
    scene.add(this.mesher.group);

    this.hero = new Hero(this.island, scene);
    this.orbit = new OrbitCamera(camera, this.island);

    this.embers = new Embers(scene);
    this.sea = new EmberSea(scene, this.island, {
      onWarn: () => {
        this.sound.warn();
        this.hud.note('The ember sea is rising…', 3);
        this.embers.shake(0.55);
      },
      onRise: (level) => {
        this.sound.rise();
        this.embers.shake(0.9);
        this.hud.note(`The ember sea climbs to y ${level}.`, 2.6);
      },
      onDevour: (cells) => this.embers.sizzle(cells),
      onBeaconLost: () => this.lose('The lava reached the Beacon'),
    });

    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
      new THREE.LineBasicMaterial({ color: 0xffcf7a, transparent: true, opacity: 0.85 }),
    );
    this.outline.visible = false;
    scene.add(this.outline);

    this.beaconLight = new THREE.PointLight(0xffd27a, 0, 46, 1.1);
    this.beaconLight.position.set(0.5, 23, 0.5);
    scene.add(this.beaconLight);
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.72, 64, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    this.beam.position.set(0.5, 52, 0.5);
    this.beam.visible = false;
    scene.add(this.beam);
    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffe4a4, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    this.halo.position.set(0.5, 20.5, 0.5);
    this.halo.visible = false;
    scene.add(this.halo);

    this.mode = 'title';
    this.time = 0;
    this.ore = 0;
    this.placed = 0;
    this.maxHeight = this.hero.body.y;
    this.stock = { ...START_PACK };
    this.run = { placed: 0 };
    this.dig = 0;
    this.digPitch = 0;
    this.target = null;
    this.pinned = null;
    this.digSoundAt = 0;
    this.frozen = false;
    this.hud.setMode('title');

    this.hero.pose(false);
    this.orbit.aim(0.7, 0.38, 17);
    this.orbit.follow(this.hero, 1, 0);
  }

  // ---- screens -----------------------------------------------------------

  start() {
    if (this.mode !== 'title') return;
    this.sound.wake();
    this.mode = 'play';
    this.hud.setMode('play');
    this.hud.note('Mine deep for Ember Ore. The sea is already climbing.', 3.6);
  }

  pause() {
    if (this.mode === 'play') {
      this.mode = 'paused';
      this.hud.setMode('paused');
      this.sound.setRumble(0);
    } else if (this.mode === 'paused') {
      this.mode = 'play';
      this.hud.setMode('play');
    }
  }

  reset() {
    this.scene.remove(this.mesher.group);
    this.mesher.dispose();
    this.atlas.texture.dispose();
    this.island = new Island(this.seed);
    this.atlas = paintAtlas();
    this.mesher = new ChunkBuilder(this.island, this.atlas);
    this.scene.add(this.mesher.group);
    this.hero.reset(this.island);
    this.sea.attach(this.island);
    this.embers.hideAll();
    this.stock = { ...START_PACK };
    this.run = { placed: 0 };
    this.ore = 0;
    this.placed = 0;
    this.time = 0;
    this.maxHeight = this.hero.body.y;
    this.dig = 0;
    this.target = null;
    this.pinned = null;
    this.beaconLight.intensity = 0;
    this.beam.visible = false;
    this.halo.visible = false;
    this.orbit.first = true;
    this.mode = 'play';
    this.hud.setMode('play');
    this.hud.note('A fresh island. Mine 8 Ember Ore before the sea arrives.', 3.4);
  }

  // ---- rules -------------------------------------------------------------

  gather(id) {
    this.stock[id] = (this.stock[id] ?? 0) + 1;
    if (id === EMBER) {
      this.ore += 1;
      this.sound.chime();
      this.hud.note(
        this.ore >= GOAL_ORE
          ? `${this.ore} Ember Ore — the Beacon will take them. Climb the spire and press E.`
          : `Ember Ore ${this.ore}/${GOAL_ORE}`,
        3.2,
      );
    }
  }

  breakTarget() {
    const hit = this.target;
    if (!hit) return;
    const id = this.island.breakAt(hit.x, hit.y, hit.z);
    if (!id) return;
    this.gather(id);
    this.embers.burst(hit.x, hit.y, hit.z, id);
    this.sound.breakBlock(id);
    this.dig = 0;
    this.target = null;
    this.pinned = null;
    this.mesher.flush();
  }

  placeFromTarget() {
    if (this.mode !== 'play') return;
    const hit = this.target;
    if (!hit) {
      this.sound.denied();
      return;
    }
    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;
    const block = this.controls.block();
    if (!this.island.inside(x, y, z) || this.island.get(x, y, z) !== AIR) {
      this.sound.denied();
      return;
    }
    if (this.hero.overlapsCell(x, y, z)) {
      this.hud.note('Not inside yourself.', 1.2);
      this.sound.denied();
      return;
    }
    if ((this.stock[block] ?? 0) <= 0) {
      this.hud.note(`Out of ${BLOCK_LOOK[block].name}. Mine more.`, 1.6);
      this.sound.denied();
      return;
    }
    this.island.put(x, y, z, block);
    this.stock[block] -= 1;
    this.placed += 1;
    this.run.placed = this.placed;
    this.sound.place();
    this.embers.spawn(x + 0.5, y + 0.2, z + 0.5, [0.95, 0.82, 0.6], 4, 1.2, 0.06);
    this.mesher.flush();
  }

  tryBeacon() {
    if (this.mode !== 'play') return;
    const beacon = this.island.beacon;
    const dx = this.hero.body.x - (beacon.x + 0.5);
    const dz = this.hero.body.z - (beacon.z + 0.5);
    const dy = this.hero.body.y - beacon.y;
    const distance = Math.hypot(dx, dy, dz);
    if (distance > 6) {
      this.hud.note('The Summit Beacon waits on the crown of the spire.', 2);
      return;
    }
    if (this.ore < GOAL_ORE) {
      this.hud.note(`The Beacon needs ${GOAL_ORE} Ember Ore — you carry ${this.ore}.`, 2.4);
      this.sound.denied();
      return;
    }
    this.win();
  }

  win() {
    if (this.mode !== 'play') return;
    this.island.lightBeacon();
    this.mesher.flush();
    this.beam.visible = true;
    this.halo.visible = true;
    this.beaconLight.intensity = 3.4;
    this.embers.sparkle(0.5, 21.4, 0.5, 40);
    this.embers.shake(0.4);
    this.mode = 'won';
    this.sound.fanfare();
    this.hud.showWin(this.score(true), this.tally(true));
    this.hud.setMode('won');
    this.sound.setRumble(0.25);
  }

  lose(reason) {
    if (this.mode !== 'play') return;
    this.mode = 'lost';
    this.sound.descent();
    this.hud.showLose(reason, this.score(false), this.tally(false));
    this.hud.setMode('lost');
    this.sound.setRumble(0.6);
  }

  score(won) {
    const height = Math.max(0, Math.floor(this.maxHeight)) * POINTS.HEIGHT;
    return height
      + this.ore * POINTS.ORE
      + this.placed * POINTS.PLACED
      + Math.floor(this.time) * POINTS.SECOND
      + (won ? POINTS.WIN : 0);
  }

  tally(won) {
    return [
      ['Ember Ore', `${this.ore} × ${POINTS.ORE}`],
      ['Blocks placed', `${this.placed} × ${POINTS.PLACED}`],
      ['Peak height', `${Math.floor(this.maxHeight)} × ${POINTS.HEIGHT}`],
      ['Seconds survived', `${Math.floor(this.time)}`],
      ['Beacon bonus', won ? String(POINTS.WIN) : '0'],
    ];
  }

  // ---- targeting ---------------------------------------------------------

  pickTarget() {
    if (this.mode !== 'play') {
      this.target = null;
      return;
    }
    if (this.pinned) {
      const id = this.island.get(this.pinned.x, this.pinned.y, this.pinned.z);
      if (id !== AIR) {
        this.target = { ...this.pinned, id };
        return;
      }
      this.pinned = null;
    }
    const eye = this.hero.eye();
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    this.target = this.island.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, HERO.REACH);
  }

  /** Place the hero exactly, with no momentum: used by tests and scenes. */
  teleport(x, y, z) {
    this.hero.body.x = x;
    this.hero.body.y = y;
    this.hero.body.z = z;
    this.hero.vx = 0;
    this.hero.vy = 0;
    this.hero.vz = 0;
    this.hero.pose(false);
    this.orbit.first = true;
  }

  /** Test-only: point at a block without a camera, with a sensible face. */
  aimAt(x, y, z) {
    const eye = this.hero.eye();
    const dx = eye.x - (x + 0.5);
    const dy = eye.y - (y + 0.5);
    const dz = eye.z - (z + 0.5);
    const candidates = [];
    if (this.island.get(x, y + 1, z) === AIR) candidates.push([0, 1, 0]);
    const sideX = dx > 0 ? 1 : -1;
    const sideZ = dz > 0 ? 1 : -1;
    const sides = Math.abs(dx) >= Math.abs(dz)
      ? [[sideX, 0, 0], [0, 0, sideZ], [-sideX, 0, 0], [0, 0, -sideZ]]
      : [[0, 0, sideZ], [sideX, 0, 0], [0, 0, -sideZ], [-sideX, 0, 0]];
    candidates.push(...sides);
    if (this.island.get(x, y - 1, z) === AIR) candidates.push([0, -1, 0]);
    const face = candidates.find(([fx, fy, fz]) => this.island.get(x + fx, y + fy, z + fz) === AIR
      && !this.hero.overlapsCell(x + fx, y + fy, z + fz)) ?? [0, 1, 0];
    const [nx, ny, nz] = face;
    this.pinned = { x, y, z, nx, ny, nz };
    this.target = { x, y, z, nx, ny, nz, id: this.island.get(x, y, z) };
  }

  research() {
    const found = [];
    for (const [x, y, z] of this.island.emberPlots) {
      if (this.island.get(x, y, z) === EMBER) found.push({ x, y, z });
    }
    return found;
  }

  // ---- loop --------------------------------------------------------------

  /** Restart, pause and mute are handled even between fixed steps. */
  meta() {
    if (this.controls.takeMute()) {
      const muted = this.sound.toggle();
      this.hud.note(muted ? 'Sound off.' : 'Sound on.', 1.4);
    }
    const wantRestart = this.controls.takeRestart();
    const wantPause = this.controls.takePause();
    if (wantRestart && this.mode !== 'title') {
      this.sound.wake();
      this.reset();
      return;
    }
    if (wantPause && (this.mode === 'play' || this.mode === 'paused')) this.pause();
  }

  step(dt) {
    if (this.mode !== 'play') return;
    this.time += dt;
    this.maxHeight = Math.max(this.maxHeight, this.hero.body.y);

    const look = this.controls.takeLook();
    if (look.x || look.y) this.orbit.rotate(look.x, look.y);
    this.orbit.zoom(this.controls.takeZoom());

    const intent = this.controls.intent(this.orbit.yaw);
    this.hero.move(dt, intent, this.controls.jump, this.controls.sprint);

    if (this.controls.takePlace()) this.placeFromTarget();
    if (this.controls.takeInteract()) this.tryBeacon();

    this.sea.update(dt);
    this.pickTarget();

    if (this.controls.left && this.target) {
      const look2 = BLOCK_LOOK[this.target.id];
      if (look2?.mine) {
        this.dig += dt / look2.secs;
        this.digPitch = this.target.id;
        if (this.time > this.digSoundAt + 0.16) {
          this.digSoundAt = this.time;
          this.sound.dig(this.target.id);
        }
        if (this.dig >= 1) this.breakTarget();
      }
    } else if (this.dig > 0) {
      this.dig = Math.max(0, this.dig - dt * 2.6);
    }

    if (this.hero.body.y + 0.55 < this.sea.level) {
      this.lose('The lava took you');
    }
    if (this.sea.level >= this.island.beacon.y && !this.island.beaconLit) {
      this.lose('The lava reached the Beacon');
    }

    this.sound.setRumble(this.sea.closeness(this.hero.body.y));
    this.hud.update(dt, {
      ore: this.ore,
      level: this.sea.level,
      untilRise: this.sea.untilRise,
      stock: this.stock,
      selected: this.controls.selected,
      dig: this.dig,
      time: this.time,
      score: this.score(false),
      beaconLit: this.island.beaconLit,
    });
  }

  frame(dt) {
    if (this.mode === 'play' && !this.frozen) this.step(dt);
    else if (this.mode === 'title') {
      this.orbit.yaw += dt * 0.07;
      this.sea.time += dt;
    }

    this.meta();
    this.mesher.flush();
    if (!this.frozen) this.pickTarget();
    this.orbit.follow(this.hero, dt, this.embers.offset());
    this.embers.update(dt);

    this.outline.visible = Boolean(this.target) && this.mode === 'play';
    if (this.target) {
      this.outline.position.set(this.target.x + 0.5, this.target.y + 0.5, this.target.z + 0.5);
    }
    this.beam.rotation.y += dt * 0.5;
    if (this.beaconLight.intensity > 0) {
      this.beaconLight.intensity = 3.2 + Math.sin(performance.now() * 0.004) * 0.5;
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Run the simulation without a real clock: the test hook. */
  advance(ms) {
    const steps = Math.max(1, Math.round((ms / 1000) * 60));
    for (let i = 0; i < steps; i += 1) {
      this.meta();
      if (this.mode === 'play') this.step(1 / 60);
      else this.controls.takePlace();
    }
    this.mesher.flush();
    this.orbit.follow(this.hero, 1 / 60, this.embers.offset());
    this.embers.update(steps / 60);
    this.renderer.render(this.scene, this.camera);
    return this.state();
  }

  state() {
    return {
      mode: this.mode,
      ore: this.ore,
      lavaY: this.sea.level,
      beaconLit: this.island.beaconLit,
      score: this.score(this.mode === 'won'),
      time: Math.round(this.time * 10) / 10,
      placed: this.placed,
      maxHeight: Math.round(this.maxHeight * 10) / 10,
      untilRise: Math.round(this.sea.untilRise * 10) / 10,
      player: {
        x: Math.round(this.hero.body.x * 1000) / 1000,
        y: Math.round(this.hero.body.y * 1000) / 1000,
        z: Math.round(this.hero.body.z * 1000) / 1000,
        grounded: this.hero.grounded,
      },
    };
  }

  describe() {
    return JSON.stringify({
      title: 'Ember Spire',
      ...this.state(),
      x: this.hero.body.x.toFixed(2),
      z: this.hero.body.z.toFixed(2),
      blocksBelow: this.island.topSolid(Math.floor(this.hero.body.x), Math.floor(this.hero.body.z)),
      target: this.target ? `${this.target.x},${this.target.y},${this.target.z}` : 'none',
    });
  }
}
