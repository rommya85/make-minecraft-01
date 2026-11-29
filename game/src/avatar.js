// The prospector: an AABB body that walks, jumps and falls through the voxel grid, plus the
// block-built character the third-person camera follows. Collision is resolved one axis at
// a time; a small step-up lets the body walk up the summit's one-block terraces.
import * as THREE from 'three';
import { AIR, BODY, TORCH } from './settings.js';

const EPS = 0.001;

function material(color) {
  return new THREE.MeshLambertMaterial({ color });
}

/** Build the character from boxes: boots, coat, scarf, hood, goggles, pack and pickaxe. */
function buildCharacter() {
  const root = new THREE.Group();
  root.name = 'prospector';

  const boot = material('#2a2228');
  const trouser = material('#3a3b42');
  const coat = material('#2f6b6b');
  const coatDark = material('#255556');
  const scarf = material('#ff7f3f');
  const skin = material('#d8a16f');
  const hood = material('#223f45');
  const brass = material('#e8b45a');
  const wood = material('#7a5233');

  const legs = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, 0.72, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), trouser);
    leg.position.y = -0.31;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.3), boot);
    shoe.position.set(0, -0.66, 0.04);
    hip.add(leg, shoe);
    root.add(hip);
    legs.push(hip);
  }

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.64, 0.32), coat);
  torso.position.y = 1.06;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.09, 0.34), coatDark);
  belt.position.y = 0.76;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.34), brass);
  strap.position.set(0.14, 1.08, 0.005);
  const scarfMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.36), scarf);
  scarfMesh.position.y = 1.42;
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.18), material('#5b4632'));
  pack.position.set(0, 1.1, -0.25);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.4), skin);
  head.position.y = 1.66;
  const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.46), hood);
  hoodTop.position.y = 1.88;
  const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.14), hood);
  hoodBack.position.set(0, 1.7, -0.2);
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.04), brass);
  goggles.position.set(0, 1.72, 0.21);
  const lensLeft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.03), material('#1b2a2e'));
  lensLeft.position.set(-0.1, 1.72, 0.235);
  const lensRight = lensLeft.clone();
  lensRight.position.x = 0.1;

  const armPivots = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.37, 1.33, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.56, 0.2), coatDark);
    arm.position.y = -0.28;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.22), boot);
    glove.position.y = -0.59;
    shoulder.add(arm, glove);
    root.add(shoulder);
    armPivots.push(shoulder);

    if (side === 1) {
      // A short pickaxe in the right hand, visible in third person.
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), wood);
      handle.position.set(0.12, -0.32, 0.12);
      handle.rotation.x = 0.5;
      const headPick = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), material('#cf8a45'));
      headPick.position.set(0.12, 0.05, 0.36);
      headPick.rotation.x = 0.5;
      shoulder.add(handle, headPick);
    }
  }

  root.add(torso, belt, strap, scarfMesh, pack, head, hoodTop, hoodBack, goggles, lensLeft, lensRight);
  root.traverse((child) => { child.castShadow = false; child.receiveShadow = false; });
  return { root, legs, arms: armPivots };
}

export class Prospector {
  constructor(island) {
    this.island = island;
    this.body = { x: 0.5, y: 20, z: 14.5, vx: 0, vy: 0, vz: 0, grounded: false, heading: Math.PI };
    this.walkCycle = 0;
    this.character = buildCharacter();
    this.group = this.character.root;
    this.group.scale.setScalar(0.98);
  }

  reset(spawn) {
    this.place(spawn.x, spawn.y, spawn.z);
    this.body.heading = Math.PI;
  }

  place(x, y, z) {
    Object.assign(this.body, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false });
    this.syncMesh();
  }

  /** Cells the body's box overlaps at a position. */
  overlaps(x, y, z) {
    const half = BODY.half;
    const x0 = Math.floor(x - half + EPS);
    const x1 = Math.floor(x + half - EPS);
    const y0 = Math.floor(y + EPS);
    const y1 = Math.floor(y + BODY.height - EPS);
    const z0 = Math.floor(z - half + EPS);
    const z1 = Math.floor(z + half - EPS);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cz = z0; cz <= z1; cz += 1) {
        for (let cx = x0; cx <= x1; cx += 1) {
          const id = this.island.get(cx, cy, cz);
          if (id !== AIR && id !== TORCH) return true;
        }
      }
    }
    return false;
  }

  /** True when the body would overlap a solid cell at this position. */
  blockedAt(x, y, z) {
    return this.overlaps(x, y, z);
  }

  /** Whether a would-be placed block would sit inside the body. */
  intersectsCell(cx, cy, cz) {
    const b = this.body;
    return cx + 1 > b.x - BODY.half && cx < b.x + BODY.half
      && cy + 1 > b.y && cy < b.y + BODY.height
      && cz + 1 > b.z - BODY.half && cz < b.z + BODY.half;
  }

  /** Advance the body by one step along a camera-relative wish direction. */
  step(dt, wish, jump, sprint) {
    const body = this.body;
    const speed = sprint ? BODY.sprint : BODY.walk;
    const length = Math.hypot(wish.x, wish.z);
    const dirX = length > 0.001 ? wish.x / length : 0;
    const dirZ = length > 0.001 ? wish.z / length : 0;

    body.vx = dirX * speed;
    body.vz = dirZ * speed;
    if (jump && body.grounded) {
      body.vy = BODY.jump;
      body.grounded = false;
    }
    body.vy = Math.max(body.vy + BODY.gravity * dt, -34);

    if (dirX !== 0 || dirZ !== 0) {
      const target = Math.atan2(dirX, dirZ);
      let delta = target - body.heading;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      body.heading += delta * Math.min(1, dt * 12);
      this.walkCycle += dt * speed * 1.7;
    } else {
      this.walkCycle += dt * 1.2;
    }

    this.moveX(body.vx * dt);
    this.moveZ(body.vz * dt);
    this.moveY(body.vy * dt);

    if (this.overlaps(body.x, body.y, body.z)) {
      // A block was placed or fell into the body: nudge it up and out.
      body.y = Math.floor(body.y) + 1;
    }
    this.syncMesh();
  }

  moveX(delta) {
    if (delta === 0) return;
    const b = this.body;
    if (!this.blockedAt(b.x + delta, b.y, b.z)) {
      b.x += delta;
      return;
    }
    if (this.canStep(b.x + delta, b.y, b.z)) return;
  }

  moveZ(delta) {
    if (delta === 0) return;
    const b = this.body;
    if (!this.blockedAt(b.x, b.y, b.z + delta)) {
      b.z += delta;
      return;
    }
    this.canStep(b.x, b.y, b.z + delta);
  }

  /** Walk up a one-block lip instead of stopping dead at it. */
  canStep(x, y, z) {
    if (!this.body.grounded) return false;
    for (let lift = 0.25; lift <= BODY.stepUp; lift += 0.1) {
      if (!this.blockedAt(x, y + lift, z)) {
        this.body.y = Math.floor(y + lift);
        this.body.x = x;
        this.body.z = z;
        return true;
      }
    }
    return false;
  }

  moveY(delta) {
    const b = this.body;
    if (delta === 0) {
      b.grounded = false;
      return;
    }
    const next = b.y + delta;
    if (!this.blockedAt(b.x, next, b.z)) {
      b.y = next;
      b.grounded = false;
      return;
    }
    if (delta < 0) {
      // Land on the highest solid top under the feet.
      const half = BODY.half;
      const x0 = Math.floor(b.x - half + EPS);
      const x1 = Math.floor(b.x + half - EPS);
      const z0 = Math.floor(b.z - half + EPS);
      const z1 = Math.floor(b.z + half - EPS);
      let floor = -Infinity;
      const footY = Math.floor(next + EPS);
      for (let cz = z0; cz <= z1; cz += 1) {
        for (let cx = x0; cx <= x1; cx += 1) {
          const id = this.island.get(cx, footY, cz);
          if (id !== AIR && id !== TORCH) floor = Math.max(floor, footY + 1);
        }
      }
      b.y = floor === -Infinity ? next : floor;
      b.vy = 0;
      b.grounded = true;
    } else {
      // Bump the head on the ceiling.
      b.y = Math.floor(b.y + BODY.height) - BODY.height - EPS;
      b.vy = 0;
    }
  }

  /** Eye height, the origin of the pickaxe ray. */
  eye(out) {
    out.set(this.body.x, this.body.y + BODY.eye, this.body.z);
    return out;
  }

  syncMesh() {
    const b = this.body;
    this.group.position.set(b.x, b.y, b.z);
    this.group.rotation.y = b.heading;
    const moving = Math.hypot(b.vx, b.vz) > 0.2 && b.grounded;
    const swing = moving ? Math.sin(this.walkCycle) * 0.6 : Math.sin(this.walkCycle * 0.5) * 0.05;
    this.character.legs[0].rotation.x = swing;
    this.character.legs[1].rotation.x = -swing;
    this.character.arms[0].rotation.x = -swing * 0.8;
    this.character.arms[1].rotation.x = swing * 0.6 - 0.15;
    this.group.position.y += moving ? Math.abs(Math.sin(this.walkCycle)) * 0.035 : 0;
  }
}
