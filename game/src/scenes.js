// Ember Spire — staging for the four screenshots. One job: given ?shot=start,
// play, build or win, put the session in a readable scene, then set
// window.__shotReady so the capture tool knows the frame is composed.
import { BEACON, EMBER, GOAL_ORE, PLANKS } from './tuning.js';

function carve(session, x, y, z, rx, ry, rz) {
  for (let dy = 0; dy <= ry; dy += 1) {
    for (let dz = -rz; dz <= rz; dz += 1) {
      for (let dx = -rx; dx <= rx; dx += 1) {
        const id = session.island.get(x + dx, y + dy, z + dz);
        if (id !== 0 && id !== BEACON) session.island.put(x + dx, y + dy, z + dz, 0);
      }
    }
  }
}

function frame(session, yaw, pitch, distance) {
  session.hud.note('', 0);
  session.orbit.aim(yaw, pitch, distance);
  session.orbit.first = true;
  session.orbit.follow(session.hero, 1, 0);
  session.frozen = true;
  session.hud.update(0.016, {
    ore: session.ore,
    level: session.sea.level,
    untilRise: session.sea.untilRise,
    stock: session.stock,
    selected: session.controls.selected,
    dig: session.dig,
    time: session.time,
    score: session.score(false),
    beaconLit: session.island.beaconLit,
  });
}

export function stageScene(session, shot) {
  if (shot === 'start') {
    session.mode = 'title';
    session.hud.setMode('title');
    session.sea.level = 1;
    session.sea.sync();
    session.sea.consumeHere();
    session.orbit.aim(0.78, 0.34, 24);
    session.orbit.first = true;
    session.orbit.follow(session.hero, 1, 0);
    session.outline.visible = false;
    return 'title over the island, ember sea glowing below';
  }

  if (shot === 'play') {
    session.start();
    const plots = session.research().filter((p) => p.y < 10 && p.y > 3).sort((a, b) => b.y - a.y);
    const plot = plots[0] ?? { x: 4, y: 5, z: 4 };
    const cx = plot.x;
    const cz = plot.z;
    const base = Math.max(4, Math.min(plot.y, 9));

    // A timbered mine face: a short tunnel ending at a wall of ember ore.
    for (let dx = 1; dx <= 11; dx += 1) {
      for (let dy = 0; dy < 3; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) session.island.put(cx + dx, base + dy, cz + dz, 0);
      }
    }
    for (let dy = 0; dy < 3; dy += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        session.island.put(cx, base + dy, cz + dz, EMBER);
        session.island.put(cx + 1, base + dy, cz + dz, EMBER);
      }
    }
    session.island.put(cx, base + 2, cz - 1, 3);
    session.island.put(cx, base + 2, cz + 1, 3);
    // Torches on the tunnel walls either side of the ore.
    session.island.put(cx + 6, base + 1, cz - 1, 10);
    session.island.put(cx + 8, base + 1, cz + 1, 10);
    session.teleport(cx + 4.5, base, cz + 0.5);
    session.ore = 3;
    session.stock[EMBER] = 3;
    session.stock[PLANKS] = 12;
    session.maxHeight = base + 3;
    session.placed = 11;
    session.time = 74;
    session.sea.level = base - 1;
    session.sea.sync();
    session.mesher.flush();
    session.aimAt(cx + 1, base + 1, cz);
    session.dig = 0.45;
    frame(session, Math.PI / 2, 0.06, 5.5);
    return 'mining ember ore in a deep tunnel, sea close below';
  }

  if (shot === 'build') {
    session.start();
    const baseX = 13;
    const baseZ = 6;
    const foot = session.island.topSolid(baseX, baseZ) + 1;
    for (let y = foot; y < foot + 7; y += 1) carve(session, baseX, y, baseZ, 3, 0, 3);
    for (let y = foot; y < foot + 12; y += 1) session.island.put(baseX, y, baseZ, PLANKS);
    for (let step = 1; step <= 9; step += 1) {
      session.island.put(baseX - step, foot + 11, baseZ, PLANKS);
      session.island.put(baseX - step, foot + 12, baseZ, PLANKS);
    }
    session.island.put(baseX + 1, foot, baseZ, PLANKS);
    session.teleport(baseX + 0.5, foot + 12, baseZ + 0.5);
    session.ore = 5;
    session.stock[EMBER] = 5;
    session.placed = 42;
    session.maxHeight = foot + 13;
    session.time = 182;
    session.sea.level = 9;
    session.sea.sync();
    session.sea.consumeHere();
    session.mesher.flush();
    frame(session, 0.55, 0.4, 20);
    return 'plank tower and sky-bridge over a risen sea';
  }

  if (shot === 'win') {
    session.start();
    session.ore = GOAL_ORE;
    session.stock[EMBER] = GOAL_ORE;
    session.teleport(0.5, 21, 3.4);
    session.placed = 38;
    session.maxHeight = 22;
    session.time = 246;
    session.sea.level = 12;
    session.sea.sync();
    session.aimAt(0, 20, 0);
    session.win();
    frame(session, 0.62, 0.36, 17);
    return 'beacon lit, gold beam over the island';
  }

  return '';
}
