// Loads the Playwright that ships beside this workspace's other game harnesses.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const modulePath = '/home/hatch/workspace/makefun/turkey-run-game-01/test/node_modules/playwright';
export const { chromium } = require(modulePath);
