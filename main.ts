// EMBER RUSH — the entry program (Node 22, standard library only).
//
// It hands the game in: it copies game/ and screenshots/ from this repository
// into the output directory and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts, the kit's library, unchanged. Outside the
// grader, MAKEFUN_OUTPUT_DIR stands in for /output.
//
// Run it locally the way the grader runs it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It must exit 0 and write out/dossier.json, deterministically: two runs
// write the same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Start from a clean output directory: clear only the entries inside it.
// The output directory itself is a mount point in the grader and must never
// be removed, renamed or recreated — only its contents may go.
if (existsSync(outDir)) {
  for (const entry of readdirSync(outDir)) {
    rmSync(join(outDir, entry), { recursive: true, force: true });
  }
}
mkdirSync(outDir, { recursive: true });

// The game and its screenshots, copied whole: nothing is generated here,
// so what the grader reads is exactly what the repository holds.
let copiedFiles = 0;
const countFiles = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) countFiles(join(dir, entry.name));
    else copiedFiles += 1;
  }
};
for (const name of ['game', 'screenshots']) {
  const src = join(repoRoot, name);
  if (!existsSync(src)) throw new Error(`main.ts: ${name}/ is missing from the repository`);
  countFiles(src);
  cpSync(src, join(outDir, name), { recursive: true });
}
console.log(`copied ${copiedFiles} files into ${outDir}`);

// The dossier is whatever buildDossier writes from the copied files, so the
// sealed scorer's rebuild matches this one byte for byte.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`dossier.json written: ${dossier.length} bytes`);
