// End-to-end play test in Chromium: title, movement, jump, mining, placing, lava rise,
// win, lose and restart. Development harness only, not part of the handed-in game.
import { chromium } from './playwright.mjs';

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const VIEWPORT = { width: 1280, height: 720 };
const page = await browser.newPage({ viewport: VIEWPORT });
const errors = [];
const external = [];
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', (error) => errors.push(String(error)));
page.on('request', (request) => {
  if (!request.url().startsWith('http://127.0.0.1:8080/')) external.push(request.url());
});

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

await page.goto('http://127.0.0.1:8080/?seed=20261128', { waitUntil: 'load' });
await page.waitForFunction(() => window.__session, null, { timeout: 15000 });

const initial = await page.evaluate(() => window.__test.state());
check('title-mode', initial.mode === 'title', initial.mode);
check('title-hud-hidden', await page.evaluate(() => document.getElementById('hud').classList.contains('off')));

await page.click('#startButton');
await page.waitForTimeout(600);
const started = await page.evaluate(() => window.__test.state());
check('start-click', started.mode === 'play', started.mode);
check('hud-visible', await page.evaluate(() => !document.getElementById('hud').classList.contains('off')));

// Movement (driven by fixed steps so headless render speed cannot skew it).
const beforeMove = await page.evaluate(() => window.__test.state().player);
await page.keyboard.down('KeyW');
await page.evaluate(() => window.advanceTime(1000));
await page.keyboard.up('KeyW');
const afterMove = await page.evaluate(() => window.__test.state().player);
const moved = Math.hypot(afterMove.x - beforeMove.x, afterMove.z - beforeMove.z);
check('wasd-moves', moved > 1.5, `${moved.toFixed(2)} blocks`);

// Jump.
const beforeJump = await page.evaluate(() => window.__test.state().player.y);
await page.keyboard.down('Space');
const apex = await page.evaluate(() => window.advanceTime(220).player.y);
await page.keyboard.up('Space');
const landed = await page.evaluate(() => window.advanceTime(1400).player);
check('space-jumps', apex > beforeJump + 0.4 && landed.grounded, `y ${beforeJump.toFixed(2)} → ${apex.toFixed(2)} → ${landed.y.toFixed(2)}`);

// Mining: stand on clear ground, look at a surface block in front and hold LMB.
const target = await page.evaluate(() => {
  const s = window.__session;
  const isl = s.island;
  const b = s.hero.body;
  const cx = Math.floor(b.x);
  const cz = Math.floor(b.z);
  for (let r = 2; r <= 4; r += 1) {
    for (const [dx, dz] of [[0, -r], [r, 0], [-r, 0], [0, r]]) {
      const x = cx + dx;
      const z = cz + dz;
      const top = isl.topSolid(x, z);
      if (top < 3) continue;
      if (isl.get(x, top + 1, z) !== 0 || isl.get(x, top + 2, z) !== 0) continue;
      return { x, y: top, z };
    }
  }
  return null;
});
check('mining-target-found', Boolean(target), JSON.stringify(target));
if (target) {
  const beforeMine = await page.evaluate(({ x, y, z }) => {
    const s = window.__session;
    s.teleport(x + 3.4, s.island.topSolid(x + 3, z) + 1, z + 0.5);
    window.__test.aim(x, y, z);
    return { id: s.island.get(x, y, z), stock: { ...s.stock }, dug: s.run.placed };
  }, target);
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.evaluate(() => window.advanceTime(1800));
  await page.mouse.up();
  await page.waitForTimeout(100);
  const afterMine = await page.evaluate(({ x, y, z }) => {
    const s = window.__session;
    return { id: s.island.get(x, y, z), stock: { ...s.stock }, placed: s.run.placed, target: s.target };
  }, target);
  check('mining-breaks', afterMine.id === 0, `${beforeMine.id} → ${afterMine.id}`);
  const totalBefore = Object.values(beforeMine.stock).reduce((a, b) => a + b, 0);
  const totalAfter = Object.values(afterMine.stock).reduce((a, b) => a + b, 0);
  check('mining-adds-stock', totalAfter > totalBefore, `${totalBefore} → ${totalAfter}`);
}

// Placing: aim at a solid face near the player and right-click.
const placeTarget = await page.evaluate(() => {
  const s = window.__session;
  const isl = s.island;
  const b = s.hero.body;
  for (let r = 2; r <= 4; r += 1) {
    const x = Math.floor(b.x);
    const z = Math.floor(b.z) - r;
    const top = isl.topSolid(x, z);
    if (top > 2 && isl.get(x, top + 1, z) === 0) return { x, y: top, z };
  }
  return null;
});
if (placeTarget) {
  const beforePlace = await page.evaluate(({ x, y, z }) => {
    window.__test.aim(x, y, z);
    return { stock: { ...window.__session.stock }, placed: window.__session.run.placed };
  }, placeTarget);
  await page.keyboard.press('Digit1');
  await page.mouse.move(640, 360);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await page.evaluate(() => window.advanceTime(200));
  const afterPlace = await page.evaluate(() => {
    const s = window.__session;
    return { stock: { ...s.stock }, placed: s.run.placed };
  });
  const stockBefore = Object.values(beforePlace.stock).reduce((a, b) => a + b, 0);
  const stockAfter = Object.values(afterPlace.stock).reduce((a, b) => a + b, 0);
  check('placing-works', afterPlace.placed > beforePlace.placed && stockAfter < stockBefore, `placed ${beforePlace.placed} → ${afterPlace.placed}, stock ${stockBefore} → ${stockAfter}`);
} else {
  check('placing-works', false, 'no placement target');
}

// Lava rise and consumption.
const lavaBefore = await page.evaluate(() => window.__test.state().lavaY);
const rise = await page.evaluate(() => window.advanceTime(16000));
check('lava-rises', rise.lavaY === lavaBefore + 1, `${lavaBefore} → ${rise.lavaY}`);

// Win path.
await page.evaluate(() => {
  window.__test.setOre(8);
  window.__test.teleport(2.1, 20.001, 0.5);
  window.__test.aim(0, 20, 0);
});
await page.keyboard.press('KeyE');
await page.evaluate(() => window.advanceTime(100));
const won = await page.evaluate(() => window.__test.state());
check('win-path', won.mode === 'won' && won.beaconLit, `${won.mode} lit=${won.beaconLit} score=${won.score}`);
check('win-card', await page.evaluate(() => !document.getElementById('winCard').hidden));

// Restart from win.
await page.keyboard.press('KeyR');
await page.evaluate(() => window.advanceTime(100));
const restarted = await page.evaluate(() => window.__test.state());
check('restart-r', restarted.mode === 'play' && restarted.ore === 0 && restarted.lavaY === -6, JSON.stringify({ mode: restarted.mode, ore: restarted.ore, lavaY: restarted.lavaY }));

// Lose by touching lava.
await page.evaluate(() => {
  window.__test.setLavaY(14);
  window.__test.teleport(0.5, 13, 16.5);
  window.advanceTime(600);
});
const lost = await page.evaluate(() => window.__test.state());
check('lose-lava', lost.mode === 'lost', lost.mode);
check('lose-card', await page.evaluate(() => !document.getElementById('loseCard').hidden));

// Lava consumption and the drowned-Beacon loss.
await page.keyboard.press('KeyR');
await page.evaluate(() => window.advanceTime(100));
const eaten = await page.evaluate(() => {
  const isl = window.__session.island;
  window.__test.setLavaY(12);
  let leftover = 0;
  for (let y = 0; y < 12; y += 1) {
    for (let z = -32; z < 32; z += 1) {
      for (let x = -32; x < 32; x += 1) if (isl.get(x, y, z) !== 0) leftover += 1;
    }
  }
  return leftover;
});
check('lava-consumes-blocks', eaten === 0, `${eaten} blocks left below y=12`);
await page.evaluate(() => {
  window.__test.teleport(0.5, 32, 16.5);
  window.__test.setLavaY(20);
  window.advanceTime(100);
});
const drowned = await page.evaluate(() => window.__test.state());
check('lose-beacon', drowned.mode === 'lost', drowned.mode);

// Pause.
await page.keyboard.press('KeyR');
await page.evaluate(() => window.advanceTime(100));
await page.keyboard.press('KeyP');
await page.evaluate(() => window.advanceTime(100));
const paused = await page.evaluate(() => window.__test.state());
check('pause-p', paused.mode === 'paused', paused.mode);
await page.keyboard.press('KeyP');
await page.evaluate(() => window.advanceTime(100));
check('resume-p', (await page.evaluate(() => window.__test.state())).mode === 'play');

check('no-console-errors', errors.length === 0, errors.join(' | '));
check('no-external-requests', external.length === 0, external.join(' | '));

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
