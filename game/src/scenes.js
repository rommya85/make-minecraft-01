// The four screenshot scenes behind ?shot=start|play|build|win. Each one builds a real
// world from the seed and drives the real game rules into a readable frame: the title over
// the island, ember being cut on a sky shard, a tower and plank bridge over a risen sea, and
// the Beacon lit with its win card. They are staging, not a separate game.
import { AIR, EMBER, PLANKS, STONE, TORCH } from './settings.js';

function clearAbove(session, x, y, z, depth = 3) {
  for (let lift = 1; lift <= depth; lift += 1) session.island.set(x, y + lift, z, AIR);
}

function shardEmber(session, shard) {
  const matches = session.island.emberBlocks.filter(([x, y, z]) => Math.abs(x - shard.x) <= shard.reach
    && Math.abs(z - shard.z) <= shard.reach && Math.abs(y - shard.y) <= 1
    && session.island.get(x, y, z) === EMBER);
  return matches.sort((a, b) => (Math.abs(b[0] - shard.x) + Math.abs(b[2] - shard.z))
    - (Math.abs(a[0] - shard.x) + Math.abs(a[2] - shard.z)))[0] ?? matches[0];
}

function stageTitle(session) {
  session.reset();
  session.state = 'title';
  session.interface.showScreen('title');
  session.interface.layoutCard('title', true);
  session.setFreeCamera({ x: -7, y: 12, z: 0 }, 0.95, -0.06, 58);
}

function stageMining(session) {
  session.begin();
  const island = session.island;
  const shard = island.shards.find((entry, index) => index > 0) ?? island.shards[0];
  const ore = shardEmber(session, shard);
  if (!ore) return;
  const [ox, , oz] = ore;
  const rimY = shard.y;
  // A chest-high ember outcrop at the shard's rim: two blocks of seam, open sky above.
  island.set(ox, rimY + 1, oz, EMBER);
  island.set(ox + 1, rimY + 1, oz, EMBER);
  island.set(ox, rimY + 2, oz, AIR);
  island.set(ox + 1, rimY + 2, oz, AIR);
  clearAbove(session, ox, rimY + 1, oz, 2);

  // Stand just inside the rim, facing out at the seam, so the lava lies beyond it.
  const awayX = ox - shard.x;
  const awayZ = oz - shard.z;
  const span = Math.hypot(awayX, awayZ) || 1;
  const px = Math.round(ox - (awayX / span) * 2.4 - (awayZ / span) * 1.2);
  const pz = Math.round(oz - (awayZ / span) * 2.4 + (awayX / span) * 1.2);
  const footY = island.topSolid(px, pz) + 1;
  session.teleport(px + 0.5, footY, pz + 0.5);
  session.hero.body.heading = Math.atan2(ox + 0.5 - (px + 0.5), oz + 0.5 - (pz + 0.5));
  session.hero.syncMesh();

  session.setLavaY(8);
  session.run.time = 104;
  session.setOre(5);
  island.set(px, footY, pz + 1, TORCH);
  session.mesher.refresh();

  // Camera behind and a little to one side, so both prospector and seam read clearly.
  const yaw = Math.atan2(px - ox, pz - oz) + 0.5;
  session.setFreeCamera({ x: ox + 0.5, y: rimY + 2.1, z: oz + 0.5 }, yaw, 0.29, 8.2);
  session.stageTarget({ x: ox, y: rimY + 1, z: oz }, 0.62);
  session.interface.layoutCard('title', false);
  session.interface.showScreen('play');
  session.interface.toast('Ember Ore 5 / 8', 8);
}

function stageBuilding(session) {
  session.begin();
  const island = session.island;
  const shard = island.shards[1] ?? island.shards[0];
  const islandTop = island.topSolid(Math.round(shard.x * 0.42), Math.round(shard.z * 0.42));
  const bx = Math.round(shard.x * 0.42);
  const bz = Math.round(shard.z * 0.42);
  const towerTop = shard.y - 1;
  let placed = 0;

  for (let x = bx; x <= bx + 1; x += 1) {
    for (let z = bz; z <= bz + 1; z += 1) {
      for (let y = Math.max(1, islandTop); y <= towerTop; y += 1) {
        island.set(x, y, z, STONE);
        placed += 1;
      }
    }
  }
  island.set(bx, towerTop + 1, bz, TORCH);
  island.set(bx + 1, towerTop + 1, bz + 1, TORCH);
  placed += 2;

  // A plank walkway from the tower to the shard's rim.
  const startX = bx + 1.5;
  const startZ = bz + 1.5;
  const dx = shard.x - startX;
  const dz = shard.z - startZ;
  const length = Math.hypot(dx, dz);
  for (let t = 0; t < length - shard.reach + 1; t += 0.4) {
    const x = Math.round(startX + (dx / length) * t);
    const z = Math.round(startZ + (dz / length) * t);
    for (let x2 = x; x2 <= x + 1; x2 += 1) {
      for (let z2 = z; z2 <= z + 1; z2 += 1) {
        if (island.get(x2, towerTop, z2) === AIR) {
          island.set(x2, towerTop, z2, PLANKS);
          placed += 1;
        }
      }
    }
  }
  session.mesher.refresh();
  session.setLavaY(9);
  session.teleport(startX, towerTop + 1.001, startZ);
  session.run.placed = placed;
  session.run.time = 161;
  session.setOre(6);
  session.interface.layoutCard('title', false);
  session.interface.showScreen('play');
  session.interface.toast('The sea is eating the island — keep building up.', 8);
  session.setFreeCamera({ x: (bx + shard.x) / 2, y: towerTop - 3, z: (bz + shard.z) / 2 }, 0.95, 0.3, 42);
}

function stageWin(session) {
  session.begin();
  session.setLavaY(10);
  session.run.time = 237;
  session.run.maxHeight = 24;
  session.run.placed = 42;
  session.teleport(2.1, 20.001, 0.5);
  session.setOre(8);
  session.win();
  session.interface.layoutCard('win', true);
  session.setFreeCamera({ x: -3.5, y: 18.5, z: 0 }, 0.72, 0.5, 28);
  session.interface.toast('The summit burns gold. The sea keeps climbing.', 8);
}

/** Build the requested screenshot scene; unknown names fall back to the title. */
export function stageScene(name, session) {
  session.interface.layoutCard('title', false);
  session.interface.layoutCard('win', false);
  if (name === 'play') stageMining(session);
  else if (name === 'build') stageBuilding(session);
  else if (name === 'win') stageWin(session);
  else stageTitle(session);
}
