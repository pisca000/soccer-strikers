// main.ts — the entry program for Strikers' Meadow (Node 22, standard
// library only). It hands the game in: it copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every problem found by a
  // walk of the same trees, so a local run shows all of them at once.
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry:`);
  for (const line of checkEntry(out)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- a local pre-check that mirrors the caps above ----

// Walk a directory tree and return every entry's relative path, kind and size.
function walkTree(root: string): { path: string; isDir: boolean; bytes: number }[] {
  const found: { path: string; isDir: boolean; bytes: number }[] = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dir = rel === '' ? root : join(root, rel);
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      found.push({ path: rel, isDir: true, bytes: -1 });
      continue;
    }
    for (const entry of entries) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const full = join(root, path);
      const stat = lstatSync(full);
      if (stat.isDirectory()) {
        found.push({ path, isDir: true, bytes: 0 });
        stack.push(path);
      } else if (stat.isFile()) {
        found.push({ path, isDir: false, bytes: stat.size });
      } else {
        found.push({ path, isDir: false, bytes: -1 }); // link or special file
      }
    }
  }
  return found;
}

// Every cap problem in `dir`'s game/ and screenshots/, one line each.
function checkEntry(dir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    problems.push('dossier: game/ is missing (it is a directory of static files, its index.html at its root)');
  } else {
    const entries = walkTree(gameDir);
    const files = entries.filter((e) => !e.isDir);
    for (const entry of entries) {
      if (Buffer.byteLength(entry.path) > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: game/${entry.path} is a path of ${fmt(Buffer.byteLength(entry.path))} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`);
      }
      if (entry.bytes === -1) problems.push(`dossier: game/${entry.path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
    if (entries.length > 993) problems.push(`dossier cap: game/ has ${fmt(entries.length)} files and directories (max 993)`);
    const total = files.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
    if (total > 50331648) problems.push(`dossier cap: game/'s files come to ${fmt(total)} bytes (max ${fmt(50331648)})`);
    const index = files.find((f) => f.path === 'index.html');
    if (!index) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) problems.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > Math.min(262144, DOSSIER_MAX_BYTES)) problems.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(262144)})`);
    }
  }
  return problems;
}
