// Ember Spire's hand-in program. Node 22, its standard library only: no install step.
// The game is already static files under game/ and its four real renders live under
// screenshots/. This program copies both beside the output directory and asks the kit's
// dossier library to describe them for the judge, with the gate's own limits.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const project = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The limits the sealed scorer applies: dossier text, screenshot count and size, and the
// game folder's file count, byte count and longest path.
const gateLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyFolder(name: string) {
  const source = join(project, name);
  if (!existsSync(source)) return;
  cpSync(source, join(destination, name), { recursive: true });
}

mkdirSync(destination, { recursive: true });
copyFolder('game');
copyFolder('screenshots');

writeFileSync(join(destination, 'dossier.json'), buildDossier(destination, gateLimits));
