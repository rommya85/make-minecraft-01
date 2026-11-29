// One run of Ember Spire: the island, the prospector, the pickaxe, the hotbar, the lava
// clock, the Beacon and every way the run can end. This module owns the rules; main.js
// only feeds it time and renders what it leaves in the scene.
import * as THREE from 'three';
import { buildAtlas, buildCrackTexture, buildGlowTexture } from './atlas.js';
import { Prospector } from './avatar.js';
import { Controls } from './controls.js';
import { Effects } from './effects.js';
import { LavaSea } from './eruption.js';
import { Interface, clockText } from './interface.js';
import { Soundscape } from './sound.js';
import { IslandMesher } from './mesher.js';
import { VoxelIsland } from './voxel.js';
import {
  AIR, BEACON, BLOCKS, BODY, CAMERA, DEFAULT_SEED, EMBER, GOAL, HOTBAR, LAVA, SCORE, SIM_STEP,
  STARTING_STOCK, GRASS, DIRT, STONE, WOOD, PLANKS, TORCH,
} from './settings.js';

const PARTS = { [GRASS]: 'Grass', [DIRT]: 'Dirt', [STONE]: 'Stone', [WOOD]: 'Ashwood', [PLANKS]: 'Planks', [TORCH]: 'Torch' };

/** A crystal Beacon that sits on the summit: grey until lit, then gold with a beam. */
function buildBeacon() {
  const group = new THREE.Group();
  group.position.set(0.5, 20, 0.5);
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.16, 0.92),
    new THREE.MeshLambertMaterial({ color: '#3c4650' }),
  );
  plinth.position.y = 0.08;
  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: '#8fa6b8', emissive: '#1b2a33', emissiveIntensity: 0.7, roughness: 0.32, metalness: 0.3,
  });
  const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.94, 0.62), crystalMaterial);
  crystal.position.y = 0.64;
  crystal.rotation.y = Math.PI / 4;
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMaterial);
  crown.position.y = 1.25;
  const shards = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), crystalMaterial);
    const angle = (i / 4) * Math.PI * 2;
    shard.position.set(Math.cos(angle) * 0.58, 0.62 + i * 0.12, Math.sin(angle) * 0.58);
    shards.add(shard);
  }
  const light = new THREE.PointLight(0xffbf55, 0, 30, 1.6);
  light.position.y = 1.2;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 1.7, 30, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc95e, transparent: true, opacity: 0.16, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.y = 16;
  beam.visible = false;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: buildGlowTexture(), color: 0x9fc8d8, transparent: true, opacity: 0.35, depthWrite: false,
  }));
  halo.scale.set(3.2, 3.2, 1);
  halo.position.y = 1.0;
  halo.visible = true;
  group.add(plinth, crystal, crown, shards, light, beam, halo);
  return { group, crystalMaterial, crystal, crown, shards, light, beam, halo };
}

export class GameSession {
  constructor(scene, camera, canvas, seed = DEFAULT_SEED) {
    this.scene = scene;
    this.camera = camera;
    this.seed = seed;
    this.state = 'title';
    this.controls = new Controls(canvas);
    this.interface = new Interface({
      onStart: () => this.begin(),
      onResume: () => this.setPaused(false),
    });
    this.sound = new Soundscape();

    this.island = new VoxelIsland(seed);
    this.mesher = new IslandMesher(this.island, buildAtlas());
    scene.add(this.mesher.group);

    this.hero = new Prospector(this.island);
    scene.add(this.hero.group);

    this.effects = new Effects(scene);
    this.lava = new LavaSea(scene, this.island, this.effects, this.sound);
    this.beacon = buildBeacon();
    scene.add(this.beacon.group);

    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
      new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 }),
    );
    this.highlight.visible = false;
    scene.add(this.highlight);

    this.crack = new THREE.Mesh(
      new THREE.BoxGeometry(1.01, 1.01, 1.01),
      new THREE.MeshBasicMaterial({ map: buildCrackTexture(), transparent: true, opacity: 0, depthWrite: false }),
    );
    this.crack.visible = false;
    this.crack.renderOrder = 3;
    scene.add(this.crack);

    this.cameraState = { yaw: 0, pitch: CAMERA.pitch, distance: CAMERA.start };
    this.freeCamera = null;
    this.eye = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.target = null;
    this.mineProgress = 0;
    this.mineTick = 0;
    this.shakeTime = 0;
    this.beaconLit = false;
    this.run = { ore: 0, placed: 0, time: 0, maxHeight: 0 };
    this.stock = {};
    this.slot = 0;
    this.autoOrbit = true;
    this.hudClock = 0;

    this.reset();
    this.interface.showScreen('title');
  }

  reset() {
    this.island.generate();
    this.mesher.dispose();
    this.mesher.buildAll();
    this.island.dirty.clear();
    this.hero.reset(this.island.spawn);
    this.effects.clear();
    this.lava.reset();
    this.beaconLit = false;
    this.setBeaconLit(false);
    this.run = { ore: 0, placed: 0, time: 0, maxHeight: Math.floor(this.hero.body.y) };
    this.stock = { ...STARTING_STOCK };
    this.slot = 0;
    this.target = null;
    this.mineProgress = 0;
    this.highlight.visible = false;
    this.crack.visible = false;
    this.cameraState = { yaw: 0, pitch: CAMERA.pitch, distance: CAMERA.start };
    this.freeCamera = this.state === 'title' ? { target: [-7, 12, 0], yaw: 0.95, pitch: -0.06, distance: 58 } : null;
    this.autoOrbit = true;
    this.updateCamera(0, true);
    this.syncHud(true);
  }

  begin() {
    this.sound.unlock();
    this.reset();
    this.state = 'play';
    this.freeCamera = null;
    this.autoOrbit = false;
    this.interface.layoutCard('title', false);
    this.interface.showScreen('play');
    this.interface.toast('Mine 8 Ember Ore — the lava is already climbing.');
  }

  restart() {
    if (this.state === 'title') return;
    this.sound.unlock();
    this.reset();
    this.state = 'play';
    this.freeCamera = null;
    this.interface.layoutCard('title', false);
    this.interface.showScreen('play');
    this.interface.toast('A fresh island. The sea starts low again.');
  }

  setPaused(paused) {
    if (paused && this.state === 'play') {
      this.state = 'paused';
      this.controls.releaseHold();
      this.interface.showScreen('pause');
    } else if (!paused && this.state === 'paused') {
      this.state = 'play';
      this.interface.showScreen('play');
    }
  }

  localScore() {
    return Math.floor(this.run.maxHeight) * SCORE.height
      + this.run.ore * SCORE.ember
      + this.run.placed * SCORE.placed
      + Math.floor(this.run.time) * SCORE.second;
  }

  summary(won) {
    const height = Math.floor(this.run.maxHeight);
    const time = Math.floor(this.run.time);
    return {
      height,
      heightScore: height * SCORE.height,
      ore: this.run.ore,
      emberScore: this.run.ore * SCORE.ember,
      placed: this.run.placed,
      placeScore: this.run.placed * SCORE.placed,
      time,
      timeScore: time * SCORE.second,
      bonus: won ? SCORE.win : 0,
      won,
      total: this.localScore() + (won ? SCORE.win : 0),
    };
  }

  setBeaconLit(lit) {
    this.beaconLit = lit;
    const { crystalMaterial, light, beam, halo } = this.beacon;
    crystalMaterial.color.set(lit ? '#ffcf62' : '#8fa6b8');
    crystalMaterial.emissive.set(lit ? '#ff9b28' : '#1b2a33');
    crystalMaterial.emissiveIntensity = lit ? 1.9 : 0.7;
    light.intensity = lit ? 8 : 0;
    beam.visible = lit;
    halo.visible = true;
    halo.material.color.set(lit ? 0xffc65c : 0x9fc8d8);
    halo.material.opacity = lit ? 0.95 : 0.3;
    halo.scale.set(lit ? 6.2 : 3.2, lit ? 6.2 : 3.2, 1);
    this.beacon.light.color.set(lit ? 0xffc45a : 0xffbf55);
  }

  // --- Input, movement and camera -------------------------------------------------------

  handleKeys(actions) {
    for (const code of actions) {
      if (/^Digit[1-6]$/.test(code)) this.slot = Number(code.slice(5)) - 1;
      else if (code === 'KeyE') this.interact();
      else if (code === 'KeyR') this.restart();
      else if (code === 'KeyP' || code === 'Escape') {
        if (this.state === 'play') this.setPaused(true);
        else if (this.state === 'paused') this.setPaused(false);
      } else if (code === 'KeyM') {
        this.sound.setMuted(!this.sound.muted);
        this.interface.toast(this.sound.muted ? 'Sound muted.' : 'Sound on.', 1.4);
      } else if (code === 'KeyF') this.placeBlock();
      else if ((code === 'Space' || code === 'Enter') && (this.state === 'title' || this.state === 'won' || this.state === 'lost')) {
        this.sound.unlock();
        this.state === 'title' ? this.begin() : this.restart();
      }
    }
  }

  wishDirection() {
    const { forward, strafe } = this.controls.axes();
    const yaw = this.cameraState.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    return { x: fx * forward + rx * strafe, z: fz * forward + rz * strafe };
  }

  cameraForward(out) {
    const state = this.cameraState;
    const cp = Math.cos(state.pitch);
    out.set(-Math.sin(state.yaw) * cp, -Math.sin(state.pitch), -Math.cos(state.yaw) * cp);
    return out.normalize();
  }

  updateCamera(dt, immediate = false) {
    const body = this.hero.body;
    const target = new THREE.Vector3();
    let state = this.cameraState;
    let distance = state.distance;
    if (this.freeCamera) {
      target.fromArray(this.freeCamera.target);
      state = this.freeCamera;
      distance = this.freeCamera.distance;
    } else {
      target.set(body.x, body.y + 1.25, body.z);
    }

    const cp = Math.cos(state.pitch);
    const offset = new THREE.Vector3(
      Math.sin(state.yaw) * cp,
      Math.sin(state.pitch),
      Math.cos(state.yaw) * cp,
    );
    // Pull the camera in if the island would sit between it and the prospector.
    let chosen = distance;
    for (let d = distance; d >= 1.6; d -= 0.45) {
      const probe = target.clone().addScaledVector(offset, d);
      if (!this.island.solid(Math.floor(probe.x), Math.floor(probe.y), Math.floor(probe.z))) {
        chosen = d;
        break;
      }
    }
    const desired = target.clone().addScaledVector(offset, chosen);
    if (this.shakeTime > 0) {
      const strength = this.shakeTime * 0.32;
      desired.x += (Math.sin(performance.now() * 0.05) + Math.sin(performance.now() * 0.031)) * strength;
      desired.y += Math.sin(performance.now() * 0.043) * strength * 0.6;
    }
    if (immediate) this.camera.position.copy(desired);
    else this.camera.position.lerp(desired, Math.min(1, dt * 9));
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
  }

  // --- Mining and building ----------------------------------------------------------------

  refreshTarget() {
    this.hero.eye(this.eye);
    this.cameraForward(this.forward);
    const hit = this.island.raycast(this.eye, this.forward, BODY.reach);
    this.target = hit;
    if (hit) {
      this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      this.highlight.visible = true;
    } else {
      this.highlight.visible = false;
    }
    return hit;
  }

  breakBlock(hit) {
    const id = this.island.mine(hit.x, hit.y, hit.z);
    if (id === AIR) return false;
    this.mesher.refresh();
    const color = BLOCKS[id].color;
    this.effects.blockBurst(hit, color, id === EMBER ? 22 : 12);
    this.sound.breakBlock(id);
    if (HOTBAR.includes(id)) this.stock[id] = (this.stock[id] ?? 0) + 1;
    if (id === EMBER) {
      this.run.ore += 1;
      this.interface.toast(`Ember Ore ${Math.min(this.run.ore, GOAL.ember)} / ${GOAL.ember}`, 1.8);
      if (this.run.ore === GOAL.ember) this.interface.toast('All 8 Ember Ore! Climb to the Beacon and press E.', 4);
    } else {
      this.interface.toast(`+1 ${PARTS[id] ?? BLOCKS[id].label}`, 0.9);
    }
    return true;
  }

  mineStep(dt, holding, tapped) {
    const hit = this.refreshTarget();
    if (!holding && !tapped) {
      this.mineProgress = Math.max(0, this.mineProgress - dt * 1.8);
      if (this.mineProgress === 0) this.crack.visible = false;
      return;
    }
    if (!hit || !BLOCKS[hit.block]?.breakable) {
      this.mineProgress = 0;
      this.crack.visible = false;
      if (tapped && hit) this.sound.deny();
      return;
    }
    if (this.mineProgress > 0 && this.lastTarget && (this.lastTarget.x !== hit.x || this.lastTarget.y !== hit.y || this.lastTarget.z !== hit.z)) {
      this.mineProgress = 0;
    }
    this.lastTarget = hit;
    const hardness = BLOCKS[hit.block].hardness;
    this.mineProgress += tapped && !holding ? hardness * 0.22 : dt;
    this.crack.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    this.crack.visible = true;
    this.crack.material.opacity = Math.min(0.62, this.mineProgress / hardness * 0.66);
    this.mineTick += dt;
    if (this.mineTick > 0.2) {
      this.mineTick = 0;
      this.sound.dig(hit.block);
    }
    if (this.mineProgress >= hardness) {
      this.breakBlock(hit);
      this.mineProgress = 0;
      this.crack.visible = false;
      this.refreshTarget();
    }
  }

  placeBlock() {
    if (this.state !== 'play') return;
    if (!this.target) return;
    const id = HOTBAR[this.slot];
    if ((this.stock[id] ?? 0) <= 0) {
      this.interface.toast(`No ${PARTS[id]} left — mine more.`, 1.2);
      this.sound.deny();
      return;
    }
    const x = this.target.x + this.target.normal.x;
    const y = this.target.y + this.target.normal.y;
    const z = this.target.z + this.target.normal.z;
    if (this.island.get(x, y, z) !== AIR || this.hero.intersectsCell(x, y, z)) return;
    if (!this.island.inBounds(x, y, z)) return;
    this.island.set(x, y, z, id);
    this.mesher.refresh();
    this.stock[id] -= 1;
    this.run.placed += 1;
    this.sound.place();
    this.effects.blockBurst({ x, y, z }, BLOCKS[id].color, 4);
  }

  interact() {
    if (this.state !== 'play') return;
    this.sound.unlock();
    const beacon = this.island.beacon;
    const dx = this.hero.body.x - (beacon.x + 0.5);
    const dy = (this.hero.body.y + BODY.height * 0.5) - (beacon.y + 0.5);
    const dz = this.hero.body.z - (beacon.z + 0.5);
    const distance = Math.hypot(dx, dy, dz);
    if (distance > GOAL.beaconRange) {
      this.interface.toast('The Beacon is out of reach — climb the summit.', 2);
      this.sound.deny();
      return;
    }
    if (this.run.ore < GOAL.ember) {
      this.interface.toast(`The Beacon needs ${GOAL.ember} Ember Ore (${this.run.ore} / ${GOAL.ember}).`, 2.6);
      this.sound.deny();
      return;
    }
    this.win();
  }

  win() {
    if (this.state !== 'play') return;
    this.state = 'won';
    this.controls.releaseHold();
    this.crack.visible = false;
    this.highlight.visible = false;
    this.setBeaconLit(true);
    const center = this.beacon.group.position;
    this.effects.celebration(center);
    this.sound.beaconChime();
    this.sound.winFanfare();
    this.interface.showWin(this.summary(true));
    this.syncHud(true);
  }

  lose(reason) {
    if (this.state !== 'play') return;
    this.state = 'lost';
    this.controls.releaseHold();
    this.crack.visible = false;
    this.highlight.visible = false;
    if (reason === 'lava' && this.hero.body.y < this.lava.level + 2) {
      const b = this.hero.body;
      this.effects.sizzle([[Math.floor(b.x), this.lava.level, Math.floor(b.z)]], 36);
    }
    this.sound.lose();
    this.interface.showLose(reason, this.summary(false));
    this.syncHud(true);
  }

  // --- Frame -----------------------------------------------------------------------------

  /** Advance one fixed step. Called only while playing; visuals advance in `animate`. */
  step(dt) {
    this.run.time += dt;
    const climbed = this.lava.update(dt, true);
    if (climbed) {
      this.mesher.refresh();
      this.shakeTime = 1;
    }

    const wish = this.wishDirection();
    const wasGrounded = this.hero.body.grounded;
    this.hero.step(dt, wish, this.controls.jump, this.controls.sprint);
    if (this.controls.jump && wasGrounded) this.sound.jump();

    this.run.maxHeight = Math.max(this.run.maxHeight, this.hero.body.y);

    this.mineStep(dt, this.controls.mining, this.controls.takeTapMine());
    if (this.controls.takePlaces() > 0) this.placeBlock();

    this.updateCamera(dt);
    this.effects.update(dt);
    this.animateBeacon(dt);

    const body = this.hero.body;
    if (body.y < this.lava.level + 0.55) this.lose('lava');
    else if (body.y < -24) this.lose('fall');
    else if (!this.beaconLit && this.lava.level >= LAVA.beaconY) this.lose('beacon');
    this.syncHud();
  }

  animateBeacon(dt) {
    if (!this.beaconLit) return;
    this.beacon.shards.rotation.y += dt * 0.9;
    this.beacon.crown.rotation.y -= dt * 1.4;
    this.effects.beaconDust(this.beacon.group.position, dt);
    if (this.state === 'won') this.beacon.crystal.rotation.y += dt * 0.6;
  }

  /** Visual-only time for modes that do not simulate play. */
  animate(dt) {
    this.lava.update(dt, false);
    this.effects.update(dt);
    this.animateBeacon(dt);
    this.sound.setRumble(Math.max(0, this.lava.threat() * 0.32));
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt * 1.8);
  }

  /** Handle input that applies in every mode, then advance the game. */
  frame(dt) {
    const actions = this.controls.takeActions();
    if (actions.length) this.handleKeys(actions);

    const orbit = this.controls.takeOrbit();
    if (orbit.x || orbit.y) {
      if (!this.freeCamera) {
        this.cameraState.yaw -= orbit.x * CAMERA.speed;
        this.cameraState.pitch = Math.max(0.02, Math.min(1.25, this.cameraState.pitch + orbit.y * 0.004));
      }
    }
    const zoom = this.controls.takeZoom();
    if (zoom) {
      this.cameraState.distance = Math.max(CAMERA.min, Math.min(CAMERA.max, this.cameraState.distance + zoom * 0.01));
      this.freeCamera = null;
    }

    if (this.state === 'play') {
      this.step(dt);
    } else {
      this.animate(dt);
      if (this.state === 'title') {
        if (this.freeCamera) this.freeCamera.yaw += dt * 0.025;
        else this.cameraState.yaw += dt * 0.045;
      }
      this.updateCamera(dt);
      this.controls.takeTapMine();
      this.controls.takePlaces();
      if (this.state === 'paused') this.syncHud();
    }
  }

  syncHud(force = false) {
    this.hudClock += SIM_STEP;
    if (!force && this.hudClock < 0.08) return;
    this.hudClock = 0;
    const hardness = this.target ? BLOCKS[this.target.block]?.hardness ?? 1 : 1;
    this.interface.update({
      time: this.run.time,
      score: this.localScore(),
      ore: Math.min(this.run.ore, GOAL.ember),
      level: this.lava.level,
      rise: this.lava.secondsToRise(),
      warning: this.lava.warning,
      fill: (this.lava.clock / LAVA.riseEvery) * 100,
      slot: this.slot,
      stock: this.stock,
      mining: Math.max(0, Math.min(1, this.mineProgress / hardness)),
      hearts: 3,
    });
  }

  // --- Test and screenshot hooks -----------------------------------------------------------

  teleport(x, y, z) {
    this.hero.place(x, y, z);
    this.updateCamera(0, true);
  }

  setOre(count) {
    this.run.ore = Math.max(0, Math.min(GOAL.ember, Math.floor(count)));
    this.syncHud(true);
  }

  setLavaY(level) {
    this.lava.setLevel(level);
    this.mesher.refresh();
    this.lava.shake = 0;
    this.updateCamera(0, true);
  }

  lookAtBlock(x, y, z) {
    const eye = this.hero.eye(new THREE.Vector3());
    const dx = x + 0.5 - eye.x;
    const dy = y + 0.5 - eye.y;
    const dz = z + 0.5 - eye.z;
    const horizontal = Math.hypot(dx, dz) || 0.001;
    this.cameraState.yaw = Math.atan2(-dx, -dz);
    this.cameraState.pitch = Math.max(0.05, Math.min(1.2, Math.asin(Math.max(-1, Math.min(1, -dy / Math.hypot(dx, dy, dz))))));
    this.freeCamera = null;
    this.syncHud(true);
    this.updateCamera(0, true);
  }

  setFreeCamera(target, yaw, pitch, distance) {
    this.freeCamera = { target: [target.x, target.y, target.z], yaw, pitch, distance };
    this.updateCamera(0, true);
  }

  stageTarget(cell, progress = 0.55) {
    this.target = { ...cell, normal: { x: 0, y: 1, z: 0 }, block: this.island.get(cell.x, cell.y, cell.z) };
    this.highlight.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
    this.highlight.visible = true;
    this.crack.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
    this.crack.visible = true;
    const hardness = BLOCKS[this.target.block]?.hardness ?? 1;
    this.crack.material.opacity = Math.min(0.62, progress * 0.66);
    this.mineProgress = progress * hardness;
    this.syncHud(true);
  }

  stateText() {
    const body = this.hero.body;
    return {
      mode: this.state,
      seed: this.seed,
      ore: this.run.ore,
      placed: this.run.placed,
      time: Number(this.run.time.toFixed(2)),
      score: this.localScore(),
      lavaY: this.lava.level,
      riseIn: Number(this.lava.secondsToRise().toFixed(2)),
      beaconLit: this.beaconLit,
      slot: this.slot,
      stock: { ...this.stock },
      player: {
        x: Number(body.x.toFixed(3)),
        y: Number(body.y.toFixed(3)),
        z: Number(body.z.toFixed(3)),
        grounded: body.grounded,
      },
      target: this.target ? { x: this.target.x, y: this.target.y, z: this.target.z } : null,
      clock: clockText(this.run.time),
    };
  }
}
