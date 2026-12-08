// Street Strikers: Harbor Cup — the hand-in program (Node 22, stdlib only).
//
// What it does: copies game/ and screenshots/ from this repository into the
// output directory and writes /output/dossier.json with the kit's vendored
// buildDossier, exactly as the kit asks. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with /output as the target instead.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(src, dest) {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

function main() {
  const gameDir = join(here, 'game');
  const shotDir = join(here, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    console.error('main.ts: game/index.html is missing, nothing to hand in.');
    process.exitCode = 1;
    return;
  }
  mkdirSync(out, { recursive: true });
  copyTree(gameDir, join(out, 'game'));
  if (existsSync(shotDir)) copyTree(shotDir, join(out, 'screenshots'));
  else mkdirSync(join(out, 'screenshots'), { recursive: true });

  try {
    const dossier = buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    });
    writeFileSync(join(out, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: the dossier was refused: ${err.message}`);
      console.error('main.ts: check the caps — at most 4 screenshots, each under 256 KiB;');
      console.error('main.ts: game/ under 993 entries and 48 MiB; index.html under 1 MiB.');
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(`main.ts: handed in ${shots.length} screenshot(s), dossier written to ${join(out, 'dossier.json')}`);
}

main();
