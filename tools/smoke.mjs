// Local browser smoke test for the island pass. Not part of the game build.
import { createRequire } from 'node:module';
import { chromium } from './playwright.mjs';

const require = createRequire(import.meta.url);
void require;

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});
page.on('pageerror', (error) => errors.push(String(error)));
await page.goto(`http://127.0.0.1:8080/${process.argv[2] ?? ''}`, { waitUntil: 'load' });
await page.waitForTimeout(2500);
const stats = await page.evaluate(() => {
  if (!window.__island) return null;
  const island = window.__island;
  let cells = 0;
  for (const value of island.cells) if (value !== 0) cells += 1;
  return {
    cells,
    ember: island.emberBlocks.length,
    spawn: island.spawn,
    beacon: island.beacon,
    topAtSpawn: island.topSolid(0, 14),
    meshes: window.__scene?.getObjectByName('island')?.children.length,
    renderInfo: window.__scene ? 'ok' : 'none',
  };
});
await page.screenshot({ path: '/tmp/r1.png' });
console.log(JSON.stringify({ errors, stats }, null, 2));
await browser.close();
