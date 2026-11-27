// main — MUSI SKYLINE RALLY: Ampera Precision Run (best flight game, v4).
// Node 22, standard library only, erasable TypeScript. Takes no arguments:
// nothing is read from the command line, a missing /input is fine, and the
// entry is written into the output directory.
//
// Output directory, in order: MAKEFUN_OUTPUT_DIR, MAKEFUN_OUTPUT,
// "/output". The output directory itself is never deleted; only the files
// and folders inside it are removed, one child at a time.
//
// What it does: copies game/ and screenshots/ from beside this script into
// the output directory, writes entry.txt (the entry's text: the game's name,
// its idea in one line, how to play it, how it scores), then writes the
// dossier (dossier.json) with buildDossier from vendor/makefun-game.ts.
// After writing, it reads the key output files back and refuses to finish
// (throws) if any of them is missing or empty.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const ENTRY_TEXT = `MUSI SKYLINE RALLY — Ampera Precision Run

Terbang menyusuri Sungai Musi di Palembang: lewati 9 gate per run, pilih jalur di tiga fork, survey Jembatan Ampera dari udara, lalu mendarat presisi di runway — semua dalam satu run pseudo-3D tanpa network.

Cara main: panah atau WASD untuk pitch dan roll, Shift throttle naik, Control/Alt throttle turun, P jeda, R ulangi run, M bisu. Keyboard + mouse, desktop Chrome, tanpa network.

Skor (maksimum teori 1650, rute TTT):
- Gate ring: 8 gate x 100 poin, dari presisi melewati pusat ring (0-100 per gate).
- Fork: di tiap fork pilih Open (ring cyan, lebar) atau Technical (oktagon amber, sempit); tiap pilihan Technical memberi bonus rute +50 (maks 3 x 50).
- Survey: 2 survey per run (CP07 bentang tengah Ampera, FORK 03 Twin Tower Alignment), masing-masing A x 200 poin dengan A = 0.8P + 0.2F (P presisi pass, F framing target).
- Landing presisi: sukses bila heading error <= 10 derajat, roll <= 10 derajat, sink rate <= 300 FPM; skor landing 0-100 dikali 3 (0-300 poin).
- 8 rute: OOO, OOT, OTO, OTT, TOO, TOT, TTO, TTT.
`;

function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR || process.env.MAKEFUN_OUTPUT;
  return fromEnv ? resolve(fromEnv) : '/output';
}

function repoRoot(): string {
  // The repository root is the directory holding this script: argv[1] is
  // the script's own path, never a caller-supplied argument.
  return dirname(resolve(process.argv[1]));
}

// Clears a directory's contents only: the directory itself stays put.
function clearChildren(dir: string): void {
  if (!existsSync(dir)) return;
  for (const child of readdirSync(dir)) {
    // Each child is removed on its own; the output directory itself is
    // never passed to rmSync.
    rmSync(join(dir, child), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  for (const child of readdirSync(src)) {
    const from = join(src, child);
    const to = join(dest, child);
    if (statSync(from).isDirectory()) copyTree(from, to);
    else copyFileSync(from, to);
  }
}

// Files that must exist and be non-empty in the output before we finish.
const REQUIRED_OUTPUTS = [
  'game/index.html',
  'game/src/main.js',
  'game/src/config.js',
  'game/src/scoringSystem.js',
  'game/src/amperaSurveyEvaluator.js',
  'game/src/landingEvaluator.js',
  'screenshots/1-ampera-skyline-cover.png',
  'screenshots/2-fork-decision.png',
  'screenshots/3-twin-tower-crest-survey.png',
  'screenshots/4-precision-landing.png',
  'entry.txt',
  'dossier.json',
];

function verifyOutputs(out: string): void {
  for (const rel of REQUIRED_OUTPUTS) {
    const path = join(out, rel);
    if (!existsSync(path)) throw new Error(`self-check: missing output file: ${rel}`);
    const bytes = readFileSync(path);
    if (bytes.length === 0) throw new Error(`self-check: empty output file: ${rel}`);
    if (rel === 'dossier.json') JSON.parse(bytes.toString('utf8'));
  }
}

function main(): { out: string; entryBytes: number; dossierBytes: number } {
  const out = outputDir();
  const root = repoRoot();
  mkdirSync(out, { recursive: true });
  clearChildren(out);
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/: no such directory beside main.ts');
  copyTree(gameDir, join(out, 'game'));
  if (existsSync(shotsDir)) copyTree(shotsDir, join(out, 'screenshots'));
  writeFileSync(join(out, 'entry.txt'), ENTRY_TEXT, 'utf8');
  // This entry needs no input: a missing /input is normal, and a present
  // one is left alone.
  // The dossier: the scorer runs this same vendor file, byte for byte, on
  // what is handed in, so the dossier written here must be the one it
  // writes from this output directory.
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  // Read everything back: a missing or empty key file fails the run.
  verifyOutputs(out);
  return {
    out,
    entryBytes: Buffer.byteLength(ENTRY_TEXT, 'utf8'),
    dossierBytes: dossier.length,
  };
}

const result = main();
console.log(`musi-skyline-rally: wrote ${result.out} (entry.txt ${result.entryBytes} bytes, dossier.json ${result.dossierBytes} bytes)`);
