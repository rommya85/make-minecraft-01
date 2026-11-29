// Capture the four staged scenes as real 1280x720 JPEG renders.
// Usage: node tools/shots.mjs [output-directory]   (default: screenshots/)
import { mkdirSync } from 'node:fs';
import { chromium } from './playwright.mjs';

const out = process.argv[2] ?? new URL('../screenshots/', import.meta.url).pathname;
// 66 keeps every 1280x720 frame under the 256 KiB screenshot cap.
const QUALITY = 66;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', (error) => errors.push(String(error)));

const scenes = [
  { name: '1-start.jpg', shot: 'start' },
  { name: '2-play.jpg', shot: 'play' },
  { name: '3-build.jpg', shot: 'build' },
  { name: '4-win.jpg', shot: 'win' },
];

for (const scene of scenes) {
  await page.goto(`http://127.0.0.1:8080/?shot=${scene.shot}&seed=20261128`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
  await page.waitForTimeout(350);
  const state = await page.evaluate(() => window.render_game_to_text?.());
  await page.screenshot({ path: `${out}/${scene.name}`, type: 'jpeg', quality: QUALITY });
  console.log(scene.name, state);
}
console.log('errors', JSON.stringify(errors));
await browser.close();
