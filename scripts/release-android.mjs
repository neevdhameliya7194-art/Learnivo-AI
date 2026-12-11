#!/usr/bin/env node
/**
 * Prepare a new Android version that installed apps can update to (ADR-146).
 *
 *   npm run release:android -- --notes "Faster website|Age setting"
 *   npm run deploy:web            (publishes it; installed apps then see "Update available")
 *
 * 1. Raises the version in mobile/app.json (0.2.0 → 0.2.1, build 2 → 3). Use --keep to build the
 *    current number again (only if that number was never published).
 * 2. Builds the phone APK (64-bit phones, arm64-v8a), signed with the private release key.
 * 3. Writes build/release/Learnivo-AI.apk and build/release/app-version.json. The APK is published as a
 *    GitHub release (v<version>, asset Learnivo-AI.apk): it outgrew the website host's 25 MiB file limit.
 *    `npm run deploy:web` copies app-version.json into the website, outside the offline cache; it
 *    points the app at the GitHub file and carries its size and SHA-256, which the app checks.
 *
 * Order: create the GitHub release first, then deploy the website.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'neevdhameliya7194-art/Learnivo-AI';
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const signing = join(process.env.LEARNIVO_SIGNING_DIR || join(homedir(), 'dev', 'learnivo-signing'), 'keystore.properties');
if (!existsSync(signing)) {
  console.error('✖ The release key is missing (' + signing + '). Releases must be signed with it, or installed apps cannot update.');
  process.exit(1);
}

// 1. Version
const appJsonPath = join(ROOT, 'mobile', 'app.json');
const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'));
const expo = appJson.expo;
if (!process.argv.includes('--keep')) {
  const [maj, min, patch] = String(expo.version).split('.').map(Number);
  expo.version = `${maj}.${min}.${patch + 1}`;
  expo.android.versionCode = (expo.android.versionCode ?? 1) + 1;
  writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2) + '\n');
}
const { version } = expo;
const versionCode = expo.android.versionCode;
console.log(`▶ Releasing Learnivo ${version} (build ${versionCode})`);

// 2. Build
const r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'build-apk.mjs'), '--phones'], { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);
const built = join(ROOT, 'build', `learnivo-ai-${version}.apk`);
const size = statSync(built).size;

// 3. Files for the website
const out = join(ROOT, 'build', 'release');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const name = 'Learnivo-AI.apk';
copyFileSync(built, join(out, name));
const notes = (arg('--notes') ?? '')
  .split('|')
  .map((n) => n.trim())
  .filter(Boolean);
const manifest = {
  android: {
    version,
    versionCode,
    url: `https://github.com/${REPO}/releases/download/v${version}/${name}`,
    sizeBytes: size,
    sha256: createHash('sha256').update(readFileSync(built)).digest('hex'),
    notes,
    publishedAt: new Date().toISOString(),
  },
};
writeFileSync(join(out, 'app-version.json'), JSON.stringify(manifest, null, 2) + '\n');
// Committed copy (with mobile/app.json), so any checkout's deploy:web publishes the same update file.
mkdirSync(join(ROOT, 'release'), { recursive: true });
writeFileSync(join(ROOT, 'release', 'app-version.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`\n✔ Release ready: ${name} (${(size / 1048576).toFixed(1)} MiB).\n  1. Commit mobile/app.json and release/app-version.json, and push.\n  2. gh release create v${version} build/release/${name} --repo ${REPO} --title "Learnivo AI ${version}"\n  3. npm run deploy:web`);
