// Loads the Playwright that ships beside this workspace's other game harnesses.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// The workspace shares one Playwright install; PLAYWRIGHT_PATH overrides it for
// another machine without editing this file.
const modulePath = process.env.PLAYWRIGHT_PATH
  ?? '/home/hatch/workspace/makefun/turkey-run-game-01/test/node_modules/playwright';
export const { chromium } = require(modulePath);
