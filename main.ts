// Paper Moon Post — delivery program for the grader.
// The night courier hands over two parcels: the playable game and
// its four screenshots. A dossier describing both is written last,
// so the judges can read the route without opening every envelope.
// Run locally with MAKEFUN_OUTPUT_DIR pointing at a scratch folder.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const dropBox = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function deliverParcel(name: string): void {
  const source = path.join(repoRoot, name);
  if (!fs.existsSync(source)) return;
  fs.cpSync(source, path.join(dropBox, name), { recursive: true });
}

fs.mkdirSync(dropBox, { recursive: true });
deliverParcel('game');
deliverParcel('screenshots');
fs.mkdirSync(path.join(dropBox, 'screenshots'), { recursive: true });

const postalLimits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(dropBox, postalLimits);
  fs.writeFileSync(path.join(dropBox, 'dossier.json'), dossier);
} catch (problem) {
  const reason = problem instanceof Error ? problem.message : String(problem);
  console.error(`Paper Moon Post could not seal its dossier: ${reason}`);
  process.exitCode = 1;
}

// Leave every delivered file readable by whoever collects the post.
function stampPermissions(folder: string): void {
  for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, item.name);
    if (item.isDirectory()) {
      fs.chmodSync(full, 0o755);
      stampPermissions(full);
    } else if (item.isFile()) {
      fs.chmodSync(full, 0o644);
    }
  }
}
stampPermissions(dropBox);
