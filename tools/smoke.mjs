// Quick smoke check: the page boots, the island exists, the sea is below and
// the HUD starts hidden behind the title card. Also writes /tmp/smoke.png.
import { chromium } from './playwright.mjs';

const SNAPSHOT = '/tmp/smoke.png';

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', (error) => errors.push(String(error)));

await page.goto(`http://127.0.0.1:8080/${process.argv[2] ?? ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__session, null, { timeout: 20000 });

const stats = await page.evaluate(() => {
  const s = window.__session;
  let filled = 0;
  for (const value of s.island.cells) if (value !== 0) filled += 1;
  return {
    mode: s.mode,
    seed: s.seed,
    filled,
    ember: s.research().length,
    spawn: s.hero.body,
    beacon: s.island.beacon,
    sea: s.sea.level,
    chunks: s.mesher.group.children.length,
    hudHidden: document.getElementById('hud').classList.contains('off'),
  };
});
await page.screenshot({ path: SNAPSHOT });
console.log(JSON.stringify({ errors, stats }, null, 2));
await browser.close();
process.exit(errors.length || stats.mode !== 'title' || stats.chunks === 0 ? 1 : 0);
