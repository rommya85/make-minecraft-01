// Ember Spire — the hero and the camera that watches them. One job: AABB
// physics against the voxel grid, a blocky miner built from boxes, and an orbit
// camera that follows without pointer lock (so the character stays in frame).
import * as THREE from 'three';
import { HERO, ORBIT } from './tuning.js';

const HALF = HERO.HALF;
const HEIGHT = HERO.HEIGHT;
const SKIN = 0.0015;

function box(w, h, d, colour, emissive = 0x000000) {
  const material = new THREE.MeshLambertMaterial({ color: colour, emissive });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  return mesh;
}

/** A miner in a teal cloak with an ember scarf and brass goggles. */
function buildMiner() {
  const group = new THREE.Group();
  group.name = 'miner';

  const cloak = 0x2e6f6a;
  const cloakDark = 0x22514f;
  const scarf = 0xd96c2c;
  const skin = 0xd7a071;
  const boot = 0x3a3129;
  const pack = 0x6d5138;

  const torso = box(0.56, 0.66, 0.32, cloak);
  torso.position.y = 1.05;
  group.add(torso);

  const belt = box(0.6, 0.1, 0.36, cloakDark);
  belt.position.y = 0.76;
  group.add(belt);

  const scarfMesh = box(0.62, 0.13, 0.38, scarf);
  scarfMesh.position.y = 1.35;
  group.add(scarfMesh);

  const head = box(0.46, 0.44, 0.42, skin);
  head.position.y = 1.63;
  group.add(head);

  const cap = box(0.5, 0.12, 0.46, cloakDark);
  cap.position.y = 1.87;
  group.add(cap);

  const goggles = box(0.4, 0.09, 0.05, 0x2c241c);
  goggles.position.set(0, 1.7, -0.225);
  group.add(goggles);

  const glow = new THREE.MeshBasicMaterial({ color: 0xffd47a });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), glow);
    eye.position.set(side * 0.11, 1.7, -0.24);
    group.add(eye);
  }

  const backpack = box(0.36, 0.36, 0.16, pack);
  backpack.position.set(0, 1.1, 0.25);
  group.add(backpack);

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.15, 0.74, 0);
    const leg = box(0.22, 0.7, 0.22, cloakDark);
    leg.position.y = -0.35;
    hip.add(leg);
    const foot = box(0.24, 0.16, 0.3, boot);
    foot.position.set(0, -0.62, -0.03);
    hip.add(foot);
    group.add(hip);
    legs.push(hip);
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.38, 1.31, 0);
    const arm = box(0.16, 0.52, 0.18, cloak);
    arm.position.y = -0.26;
    shoulder.add(arm);
    const hand = box(0.14, 0.14, 0.16, skin);
    hand.position.y = -0.54;
    shoulder.add(hand);
    group.add(shoulder);
    arms.push(shoulder);
  }

  // A small pickaxe in the right hand: the reason the island is in trouble.
  const tool = new THREE.Group();
  tool.position.set(0, -0.56, -0.02);
  const handle = box(0.06, 0.42, 0.06, 0x7a5632);
  handle.position.y = 0.1;
  tool.add(handle);
  const headSteel = box(0.34, 0.08, 0.09, 0x9aa6a4);
  headSteel.position.y = 0.3;
  tool.add(headSteel);
  arms[1].add(tool);

  return { group, legs, arms, torso };
}

export class Hero {
  constructor(island, scene) {
    this.island = island;
    this.body = { x: island.spawn.x, y: island.spawn.y, z: island.spawn.z };
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = false;
    this.facing = Math.PI;
    this.stride = 0;
    this.rig = buildMiner();
    this.mesh = this.rig.group;
    this.mesh.position.set(this.body.x, this.body.y, this.body.z);
    scene.add(this.mesh);
  }

  reset(island) {
    this.island = island;
    this.body = { x: island.spawn.x, y: island.spawn.y, z: island.spawn.z };
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = false;
    this.stride = 0;
  }

  hitAt(x, y, z) {
    const x0 = Math.floor(x - HALF + SKIN);
    const x1 = Math.floor(x + HALF - SKIN);
    const y0 = Math.floor(y + SKIN);
    const y1 = Math.floor(y + HEIGHT - SKIN);
    const z0 = Math.floor(z - HALF + SKIN);
    const z1 = Math.floor(z + HALF - SKIN);
    for (let by = y0; by <= y1; by += 1) {
      for (let bz = z0; bz <= z1; bz += 1) {
        for (let bx = x0; bx <= x1; bx += 1) {
          if (this.island.solid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Ghost check used before placing a block: does a cell overlap the body? */
  overlapsCell(x, y, z) {
    const x0 = this.body.x - HALF;
    const x1 = this.body.x + HALF;
    const y0 = this.body.y;
    const y1 = this.body.y + HEIGHT;
    const z0 = this.body.z - HALF;
    const z1 = this.body.z + HALF;
    return x + 1 > x0 && x < x1 && y + 1 > y0 && y < y1 && z + 1 > z0 && z < z1;
  }

  shift(axis, delta) {
    if (!delta) return false;
    this.body[axis] += delta;
    if (!this.hitAt(this.body.x, this.body.y, this.body.z)) return false;
    if (axis === 'x') {
      this.body.x = delta > 0
        ? Math.floor(this.body.x + HALF) - HALF - SKIN
        : Math.floor(this.body.x - HALF) + 1 + HALF + SKIN;
      this.vx = 0;
    } else if (axis === 'z') {
      this.body.z = delta > 0
        ? Math.floor(this.body.z + HALF) - HALF - SKIN
        : Math.floor(this.body.z - HALF) + 1 + HALF + SKIN;
      this.vz = 0;
    } else if (delta > 0) {
      this.body.y = Math.floor(this.body.y + HEIGHT) - HEIGHT - SKIN;
      this.vy = 0;
    } else {
      this.body.y = Math.ceil(this.body.y - 1e-4) + SKIN;
      this.vy = 0;
      this.grounded = true;
    }
    return true;
  }

  /** Camera-relative intent, in blocks/second, plus jump and sprint flags. */
  move(dt, intent, jump, sprint) {
    const speed = sprint ? HERO.SPRINT : HERO.WALK;
    const targetX = intent.x * speed;
    const targetZ = intent.z * speed;
    const grip = Math.min(1, dt * 16);
    this.vx += (targetX - this.vx) * grip;
    this.vz += (targetZ - this.vz) * grip;

    if (jump && this.grounded) {
      this.vy = HERO.JUMP;
      this.grounded = false;
    }
    this.vy += HERO.GRAVITY * dt;
    if (this.vy < -38) this.vy = -38;

    this.grounded = false;
    this.shift('x', this.vx * dt);
    this.shift('z', this.vz * dt);
    this.shift('y', this.vy * dt);

    const moving = Math.hypot(this.vx, this.vz) > 0.4;
    if (moving) {
      const wanted = Math.atan2(this.vx, this.vz) + Math.PI;
      let turn = wanted - this.facing;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      this.facing += turn * Math.min(1, dt * 12);
      this.stride += dt * (sprint ? 13 : 9);
    } else {
      this.stride += dt * 2.2;
    }
    this.pose(moving);
  }

  pose(moving) {
    const swing = moving ? Math.sin(this.stride) * 0.7 : Math.sin(this.stride) * 0.04;
    this.rig.legs[0].rotation.x = swing;
    this.rig.legs[1].rotation.x = -swing;
    this.rig.arms[0].rotation.x = -swing * 0.8;
    this.rig.arms[1].rotation.x = swing * 0.6;
    this.rig.group.position.set(this.body.x, this.body.y, this.body.z);
    this.rig.group.rotation.y = this.facing;
    const bob = this.grounded ? Math.abs(Math.sin(this.stride)) * (moving ? 0.035 : 0.01) : 0;
    this.rig.torso.position.y = 1.05 + bob;
    this.rig.group.position.y = this.body.y + bob;
  }

  eye() {
    return { x: this.body.x, y: this.body.y + HERO.EYE, z: this.body.z };
  }
}

/** A third-person orbit rig: drag to turn, wheel to zoom, never clips inside rock. */
export class OrbitCamera {
  constructor(camera, island) {
    this.camera = camera;
    this.island = island;
    this.yaw = 0;
    this.pitch = 0.34;
    this.wanted = ORBIT.START;
    this.distance = ORBIT.START;
    this.focus = new THREE.Vector3();
    this.first = true;
    this.collide = true;
  }

  rotate(dx, dy) {
    this.yaw -= dx * 0.005;
    this.pitch = Math.max(-0.12, Math.min(1.15, this.pitch + dy * 0.004));
  }

  zoom(delta) {
    this.wanted = Math.max(ORBIT.NEAR, Math.min(ORBIT.FAR, this.wanted + delta * 0.0025));
  }

  aim(yaw, pitch, distance) {
    if (yaw !== undefined) this.yaw = yaw;
    if (pitch !== undefined) this.pitch = pitch;
    if (distance !== undefined) {
      this.wanted = distance;
      this.distance = distance;
    }
  }

  follow(hero, dt, shake = 0) {
    const target = new THREE.Vector3(hero.body.x, hero.body.y + 1.25, hero.body.z);
    if (this.first) {
      this.focus.copy(target);
      this.first = false;
    } else {
      this.focus.lerp(target, Math.min(1, dt * 12));
    }

    const flat = Math.cos(this.pitch);
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * flat,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * flat,
    );
    this.distance += (this.wanted - this.distance) * Math.min(1, dt * 8);

    let span = this.distance;
    const hit = this.collide && this.island.raycast(
      this.focus.x, this.focus.y, this.focus.z,
      dir.x, dir.y, dir.z,
      span + 0.5,
    );
    if (hit) {
      const cut = Math.max(1.4, Math.hypot(
        hit.x + 0.5 - this.focus.x,
        hit.y + 0.5 - this.focus.y,
        hit.z + 0.5 - this.focus.z,
      ) - 0.55);
      span = Math.min(span, cut);
    }

    const jitter = shake > 0
      ? new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake)
      : new THREE.Vector3();
    this.camera.position.set(
      this.focus.x + dir.x * span + jitter.x,
      this.focus.y + dir.y * span + jitter.y,
      this.focus.z + dir.z * span + jitter.z,
    );
    this.camera.lookAt(this.focus.x + jitter.x * 0.3, this.focus.y + 0.1 + jitter.y * 0.3, this.focus.z + jitter.z * 0.3);
  }
}
