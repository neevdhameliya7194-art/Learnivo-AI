#!/usr/bin/env node
/**
 * Publish the website / installable PWA to Cloudflare (static files on Workers, free plan).
 *
 *   npm run deploy:web
 *
 * 1. Builds the web app against the published API (LEARNIVO_API_URL in mobile/.env), so
 *    `npm run dev` and the browser tests keep using the API on this PC.
 * 2. Adds dist/_headers: security headers and a Content Security Policy that only allows
 *    this site, the Learnivo API and the Supabase project.
 * 3. Publishes mobile/dist to Cloudflare Pages project "learnivo-ai" (main address:
 *    https://learnivo-ai.pages.dev) and to the older Worker "learnivo" (mobile/wrangler.jsonc,
 *    https://learnivo.neevora.workers.dev), so both addresses keep serving the same build.
 *    Static files are free on both.
 *
 * Needs `npx wrangler login` (already done on this PC). Nothing secret is in the build:
 * only the public API address and the Supabase publishable key.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';

const envFile = join(ROOT, 'mobile', '.env');
const fromEnvFile = (key) => (existsSync(envFile) ? (readFileSync(envFile, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1] ?? '').trim() : '');
const api = (process.env.LEARNIVO_API_URL || fromEnvFile('LEARNIVO_API_URL')).replace(/\/+$/, '');
const supabase = fromEnvFile('EXPO_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
if (!/^https:\/\//.test(api)) {
  console.error('✖ Set LEARNIVO_API_URL=https://… in mobile/.env first (the published API, DEPLOYMENT.md §3).');
  process.exit(1);
}

function run(cmd, args, cwd, extraEnv = {}) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: isWin, env: { ...process.env, ...extraEnv } });
  if (r.status !== 0) {
    console.error(`✖ Failed: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}

console.log(`▶ Building the website against ${api}`);
// --clear: always build from the current source. A reused build cache once produced a bundle with an
// older list of practice topics than the source (2026-12-11), which tests caught before it went live.
run('npx', ['expo', 'export', '--platform', 'web', '--clear'], join(ROOT, 'mobile'), { EXPO_PUBLIC_API_URL: api });
run('node', [join(ROOT, 'scripts', 'build-sw.mjs')], ROOT);

// Official NTA papers are downloaded from NTA's own file server on the student's device (ADR-276).
const connect = ["'self'", api, 'https://cdnbbsr.s3waas.gov.in'];
if (supabase) connect.push(supabase, supabase.replace(/^https:/, 'wss:'));
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // react-native-web writes component styles at runtime
  // Visualizer (ADR-272): Wikimedia Commons and Sketchfab preview pictures, Commons videos, Sketchfab's viewer.
  "img-src 'self' data: blob: https://upload.wikimedia.org https://media.sketchfab.com",
  "media-src 'self' https://upload.wikimedia.org",
  'frame-src https://sketchfab.com',
  "font-src 'self' data:",
  `connect-src ${connect.join(' ')}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
const headers = `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000

/sw.js
  Cache-Control: no-cache

/manifest.webmanifest
  Cache-Control: no-cache
`;
// Written after the service-worker build, so it is not part of the offline cache.
writeFileSync(join(ROOT, 'mobile', 'dist', '_headers'), headers + '\n/app-version.json\n  Cache-Control: no-cache\n');

// The latest Android release (npm run release:android), also outside the offline cache (ADR-146).
// build/release holds a release made on this computer; release/app-version.json is the committed copy, so a
// deploy from any clean checkout keeps in-app updates working. Deploying without either would remove it.
// The newer of the two wins (the committed copy on a tie): an old build/release left on this computer once kept
// offering 0.2.13 after 0.2.18 was released (found 2026-12-23).
const versionCodeIn = (dir) => {
  const file = join(dir, 'app-version.json');
  return existsSync(file) ? Number(JSON.parse(readFileSync(file, 'utf8')).android.versionCode) : -1;
};
const [builtHere, committed] = [join(ROOT, 'build', 'release'), join(ROOT, 'release')];
const release = versionCodeIn(builtHere) > versionCodeIn(committed) ? builtHere : committed;
if (!existsSync(join(release, 'app-version.json'))) {
  console.error('✖ No app-version.json (build/release or release/). Deploying now would stop installed apps finding updates.');
  process.exit(1);
}
{
  const info = JSON.parse(readFileSync(join(release, 'app-version.json'), 'utf8')).android;
  // Since 0.2.14 the APK is a GitHub release file (over the 25 MiB limit here); older releases were copied in.
  if (!/^https:\/\//.test(info.url)) {
    const apk = join(release, info.url.replace(/^\//, ''));
    if (!existsSync(apk)) {
      console.error(`✖ ${apk} is missing; run npm run release:android again.`);
      process.exit(1);
    }
    mkdirSync(join(ROOT, 'mobile', 'dist', 'download'), { recursive: true });
    copyFileSync(apk, join(ROOT, 'mobile', 'dist', info.url.replace(/^\//, '')));
  }
  const file = JSON.parse(readFileSync(join(release, 'app-version.json'), 'utf8'));
  const GITHUB = 'https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/download/';
  if (info.url.startsWith(GITHUB)) {
    // Apps up to 0.2.13 only accept a download on this website, so the published file points here and this
    // address redirects to the GitHub release file (newer apps follow the redirect too; the service worker
    // leaves /download/ alone). Size and SHA-256 are still checked against the file.
    const local = `/download/v${info.version}/Learnivo-AI.apk`;
    writeFileSync(join(ROOT, 'mobile', 'dist', '_redirects'), `${local} ${info.url} 302\n`);
    file.android.url = local;
  }
  writeFileSync(join(ROOT, 'mobile', 'dist', 'app-version.json'), JSON.stringify(file, null, 2) + '\n');
  console.log(`▶ Including Android ${info.version} (build ${info.versionCode}) for in-app updates`);
}

console.log('▶ Deploying the website (mobile/wrangler.jsonc)');
// Explicit config path, so the API's backend/wrangler.jsonc can never be picked up by mistake.
run('npx', ['wrangler', 'deploy', '--config', 'wrangler.jsonc'], join(ROOT, 'mobile'));
console.log('▶ Deploying the website to Cloudflare Pages (project learnivo-ai)');
// Explicit project name, so no wrangler config file decides where this goes.
run('npx', ['wrangler', 'pages', 'deploy', 'dist', '--project-name', 'learnivo-ai', '--branch', 'main', '--commit-dirty=true'], join(ROOT, 'mobile'));
console.log('\n✔ Published: https://learnivo-ai.pages.dev (also https://learnivo.neevora.workers.dev).');
