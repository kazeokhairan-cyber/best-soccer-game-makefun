// Stadium Kick — the entry program (Node 22, standard library only).
//
// The game itself is plain static files in game/ (game/index.html and its
// ES modules, no library, no network request). This program hands it in:
// it copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, using the
// vendored make.fun library (vendor/makefun-game.ts, the kit's copy).
//
// Serve the game locally with `node serve.ts`, then open
// http://localhost:8080. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(sourceDir, targetDir, { recursive: true });
}

copyTree(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
}

// The scorer's own caps, from this competition's gate: the dossier text
// is capped at 160 KiB; at most 4 screenshots of 256 KiB each; game/ holds
// at most 993 files and directories and 48 MiB in all, with no path over
// 1000 bytes. buildDossier enforces them and refuses the first breach.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written: ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message} (limit: ${err.limit ?? 'none'})`);
  console.error(listBreaches(out, caps));
  process.exitCode = 1;
}

// Every cap breach in the output tree, one line each, so a local run
// shows all of them at once instead of only the first buildDossier hit.
function listBreaches(root: string, limits: DossierCaps): string {
  const lines: string[] = [];
  const gameDir = join(root, 'game');
  let files = 0;
  let bytes = 0;
  const walk = (dir: string, rel: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      files += 1;
      if (Buffer.byteLength(childRel, 'utf8') > (limits.game_path_max_bytes ?? 1000)) {
        lines.push(`path over cap: game/${childRel}`);
      }
      if (entry.isDirectory()) {
        walk(join(dir, entry.name), childRel);
      } else if (entry.isFile()) {
        bytes += statSync(join(dir, entry.name)).size;
      }
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  if (files > (limits.game_max_files ?? 993)) {
    lines.push(`game files over cap: ${files} > ${limits.game_max_files}`);
  }
  if (bytes > (limits.game_max_bytes ?? 50331648)) {
    lines.push(`game bytes over cap: ${bytes} > ${limits.game_max_bytes}`);
  }
  const shotsDir = join(root, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    if (shots.length > (limits.screenshots?.max ?? 4)) {
      lines.push(`screenshots over cap: ${shots.length} > ${limits.screenshots?.max}`);
    }
    for (const shot of shots) {
      const size = statSync(join(shotsDir, shot)).size;
      if (size > (limits.screenshots?.max_bytes ?? 262144)) {
        lines.push(`screenshot over cap: screenshots/${shot} is ${size} bytes`);
      }
    }
  }
  return lines.length > 0 ? lines.join('\n') : 'no further breaches found';
}
