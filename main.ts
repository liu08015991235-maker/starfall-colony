// Starfall Colony — the hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ beside this file. This
// program delivers it: it copies game/ and screenshots/ into the output
// directory and writes dossier.json there with buildDossier from the
// vendored make.fun library, so the grader's rebuild of the dossier from
// the same files matches byte for byte.
//
// In the grader the output directory is /output; anywhere else, point
// MAKEFUN_OUTPUT_DIR at a folder to stand in for it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The caps the scorer enforces; buildDossier refuses anything over them.
const CAPS: DossierCaps = {
  text_max_bytes: 163840, // the judge's source text budget: 160 KiB
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648, // 48 MiB
  game_path_max_bytes: 1000,
};

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first thing it refuses. Say what it said and
  // add the measured sizes a local run can fix, then fail the run.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(measuredSizes(outDir));
  process.exitCode = 1;
}

/** The entry's vital signs: game file count and bytes, each screenshot's bytes. */
function measuredSizes(dir: string): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  let files = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(full).size;
      }
    }
  };
  if (existsSync(gameDir)) {
    walk(gameDir);
    lines.push(`  game/: ${files} files, ${bytes} bytes (caps: ${CAPS.game_max_files} files, ${CAPS.game_max_bytes} bytes)`);
  } else {
    lines.push('  game/: missing');
  }
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    lines.push(`  screenshots/: ${shots.length} files (cap: ${CAPS.screenshots.max})`);
    for (const name of shots) {
      lines.push(`    ${name}: ${lstatSync(join(shotsDir, name)).size} bytes (cap: ${CAPS.screenshots.max_bytes})`);
    }
  } else {
    lines.push('  screenshots/: missing');
  }
  return lines.join('\n');
}
