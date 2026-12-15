import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const ignored = new Set(['node_modules', '.git', 'dist', 'coverage', 'data']);
function* sources(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.(?:js|mjs|cjs)$/.test(entry.name)) yield path;
  }
}
let failed = false;
let count = 0;
for (const file of [...sources('server'), ...sources('src'), ...sources('scripts'), 'vite.config.js']) {
  count++;
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) failed = true;
}
console.log(`Checked ${count} JavaScript files.`);
process.exitCode = failed ? 1 : 0;
