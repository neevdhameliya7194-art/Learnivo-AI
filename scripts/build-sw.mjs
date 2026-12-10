#!/usr/bin/env node
// Runs after `expo export --platform web`. Writes the list of every file in the web build
// into dist/sw.js, so the offline worker downloads the whole app when it installs, not just
// the screens a student happened to open. The version changes whenever any file changes,
// which makes browsers pick up the new worker and drop the old cache.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'mobile', 'dist');
const swPath = join(dist, 'sw.js');
const SKIP = new Set(['sw.js', 'metadata.json', 'index.html']); // index.html is cached as "/"

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(dist)
  .map((f) => '/' + relative(dist, f).split('\\').join('/'))
  // Files for other systems (Android's App Links check) are not part of the app: never cache them.
  .filter((p) => !SKIP.has(p.slice(1)) && !p.startsWith('/.well-known/'))
  .sort();

const hash = createHash('sha256');
for (const p of [...files, '/index.html']) hash.update(p).update(readFileSync(join(dist, p)));
const version = hash.digest('hex').slice(0, 12);
const bytes = files.reduce((n, p) => n + statSync(join(dist, p)).size, 0);

const marker = /const BUILD = \{ version: 'dev', files: \[\] \};/;
const sw = readFileSync(swPath, 'utf8');
if (!marker.test(sw)) {
  console.error('build-sw: marker not found in dist/sw.js (already processed, or public/sw.js changed).');
  process.exit(1);
}
writeFileSync(swPath, sw.replace(marker, `const BUILD = ${JSON.stringify({ version, files })};`));
console.log(`build-sw: ${files.length} files (${(bytes / 1024 / 1024).toFixed(1)} MB) precached, version ${version}`);
