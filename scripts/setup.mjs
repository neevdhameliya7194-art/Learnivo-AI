#!/usr/bin/env node
// One-time local setup: creates local config files from the examples (never overwrites).
// Usage: npm run setup
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pairs = [
  ['backend/.dev.vars.example', 'backend/.dev.vars'],
  ['mobile/.env.example', 'mobile/.env'],
];
for (const [from, to] of pairs) {
  const src = join(root, from);
  const dst = join(root, to);
  if (existsSync(dst)) console.log(`✓ ${to} already exists (kept as is)`);
  else {
    copyFileSync(src, dst);
    console.log(`✓ created ${to} from ${from}`);
  }
}
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 19)) console.warn(`! Node ${process.versions.node} is old. Install the current LTS from https://nodejs.org`);
console.log('\nSetup done. Start everything with:  npm run dev');
console.log('Add AI keys later in backend/.dev.vars (see docs/SETUP.md). The app works without them in offline/demo mode.');
