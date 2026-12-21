#!/usr/bin/env node
// Serves the exported web app (mobile/dist) on http://localhost:4173 with SPA fallback.
// For local testing of the production build / PWA only — not a production server.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// WEB_ROOT serves another export (e.g. a preview copy) so rebuilding mobile/dist for tests never breaks it.
const root = normalize(process.env.WEB_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', 'mobile', 'dist'));
const port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

if (!existsSync(root)) {
  console.error('No web build found. Run: npm run export:web');
  process.exit(1);
}

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  let file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': file.endsWith('index.html') || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=31536000, immutable' });
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log(`Learnivo web build: http://localhost:${port}`));
