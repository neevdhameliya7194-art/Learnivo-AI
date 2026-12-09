#!/usr/bin/env node
/**
 * Build an installable Android APK on this computer (free, no Expo account).
 *
 *   npm run build:apk
 *
 * Why a separate build folder: Windows limits file paths to 260 characters and the
 * native animation library (react-native-worklets) creates very long paths while
 * compiling. Building inside OneDrive goes over the limit. So the source is copied to a
 * short folder outside OneDrive (default C:\lv, change with LEARNIVO_BUILD_DIR), built
 * there, and the finished APK is copied back to ./build/. The OneDrive copy stays the
 * master; the build folder can be deleted at any time.
 *
 * Needs: Node, Java 17+ (JAVA_HOME), the Android SDK (ANDROID_HOME, default
 * C:\Users\<you>\dev\android-sdk).
 *
 * Signing (ADR-146): when the private release key exists (LEARNIVO_SIGNING_DIR, default
 * C:\Users\<you>\dev\learnivo-signing\keystore.properties) every APK is signed with it, so each new
 * version installs over the last one and keeps the student's data. Without it the standard debug
 * key is used (testing only). The key never enters the project folder or Git.
 *
 *   --phones    build for 64-bit phones only (arm64-v8a; fits the website's 25 MiB file limit), as `npm run release:android` does
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const BUILD = isWin ? process.env.LEARNIVO_BUILD_DIR || 'C:\\lv' : ROOT;
const ABIS = process.argv.includes('--all-abis')
  ? 'armeabi-v7a,arm64-v8a,x86,x86_64'
  : process.argv.includes('--phones')
    ? 'arm64-v8a'
    : 'arm64-v8a,x86_64';

const sdkDefault = join(homedir(), 'dev', 'android-sdk');
const env = { ...process.env, NODE_ENV: 'production', CI: '1' };
if (!env.ANDROID_HOME && existsSync(sdkDefault)) env.ANDROID_HOME = sdkDefault;
// The native "prefab" step stages files in the temp folder, and on this laptop it failed
// there with "path not found" (2026-12-07). A short temp folder inside the build folder fixed it.
if (isWin) {
  const tmp = join(BUILD, 'tmp');
  mkdirSync(tmp, { recursive: true });
  env.TMP = env.TEMP = tmp;
  env.JAVA_TOOL_OPTIONS = `${env.JAVA_TOOL_OPTIONS ?? ''} -Djava.io.tmpdir=${tmp}`.trim();
}

function step(msg) {
  console.log(`\n▶ ${msg}`);
}
function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) {
    console.error(`\n✖ Failed: ${cmd} ${args.join(' ')} (exit ${r.status})`);
    process.exit(r.status ?? 1);
  }
}

// 1. Checks
if (!env.ANDROID_HOME || !existsSync(env.ANDROID_HOME)) {
  console.error('✖ Android SDK not found. Set ANDROID_HOME (see docs/DEPLOYMENT.md, "Android APK").');
  process.exit(1);
}
try {
  execFileSync('java', ['-version'], { stdio: 'ignore', env });
} catch {
  console.error('✖ Java not found. Install a free JDK 17 or 21 and set JAVA_HOME.');
  process.exit(1);
}
const envFile = join(ROOT, 'mobile', '.env');
if (!existsSync(envFile)) console.warn('! mobile/.env missing: the APK will have no cloud sign-in (demo mode only).');

// The installed app needs the published API (a phone cannot reach this PC's local API).
// LEARNIVO_API_URL in mobile/.env is used only here, so `npm run dev` keeps the local API.
// A process value of EXPO_PUBLIC_API_URL wins over mobile/.env when Expo bundles the app.
const apiFromFile = existsSync(envFile) ? (readFileSync(envFile, 'utf8').match(/^LEARNIVO_API_URL=(.*)$/m)?.[1] ?? '').trim() : '';
const apiUrl = (env.EXPO_PUBLIC_API_URL || apiFromFile).trim();
if (apiUrl) {
  if (!/^https:\/\//.test(apiUrl)) {
    console.error(`✖ LEARNIVO_API_URL must start with https:// (got ${apiUrl}). Android release apps block plain http.`);
    process.exit(1);
  }
  env.EXPO_PUBLIC_API_URL = apiUrl;
  console.log(`API for this APK: ${apiUrl}`);
} else console.warn('! No LEARNIVO_API_URL in mobile/.env: the APK will run in offline mode (no AI, no PDF reading).');

// 2. Copy source to the short build folder (Windows)
if (BUILD !== ROOT) {
  step(`Copying source to ${BUILD}`);
  mkdirSync(BUILD, { recursive: true });
  // /MIR mirrors the tree; excluded folders in the build copy (node_modules, android) are kept between builds.
  const r = spawnSync(
    'robocopy',
    [ROOT, BUILD, '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/NP',
      '/XD', 'node_modules', '.git', 'dist', '.expo', 'android', 'ios', '.wrangler', 'build', 'test-results', 'playwright-report', 'coverage', '.temp', '.branches', join(BUILD, 'tmp'),
      '/XF', '.db-password', '.dev.vars', '*.apk', '*.aab'],
    { stdio: 'inherit' },
  );
  if (r.status === null || r.status >= 8) {
    console.error(`✖ Copy failed (robocopy exit ${r.status})`);
    process.exit(1);
  }
}

// 3. Install packages when the lockfile changed
const lock = readFileSync(join(BUILD, 'package-lock.json'));
const lockHash = createHash('sha256').update(lock).digest('hex');
const stamp = join(BUILD, 'node_modules', '.learnivo-lock-hash');
if (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== lockHash) {
  step('Installing packages (npm ci)');
  run('npm', ['ci', '--no-audit', '--no-fund'], BUILD);
  writeFileSync(stamp, lockHash);
} else step('Packages up to date');

// 4. Generate the native Android project from app.json
step('Generating the Android project (expo prebuild)');
run('npx', ['expo', 'prebuild', '--platform', 'android', '--no-install'], join(BUILD, 'mobile'));

// 4b. Release signing with the private key, when present. The values reach Gradle as environment
// variables; no password is written into any file in the build folder.
const signingDir = env.LEARNIVO_SIGNING_DIR || join(homedir(), 'dev', 'learnivo-signing');
const signingProps = join(signingDir, 'keystore.properties');
if (existsSync(signingProps)) {
  const props = Object.fromEntries(
    readFileSync(signingProps, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  );
  const gradleFile = join(BUILD, 'mobile', 'android', 'app', 'build.gradle');
  let gradle = readFileSync(gradleFile, 'utf8');
  if (!gradle.includes('learnivoRelease')) {
    const block = [
      'signingConfigs {',
      '        learnivoRelease {',
      "            storeFile file(findProperty('learnivoStoreFile'))",
      "            storePassword findProperty('learnivoStorePassword')",
      "            keyAlias findProperty('learnivoKeyAlias')",
      "            keyPassword findProperty('learnivoKeyPassword')",
      '        }',
      '',
    ].join('\n');
    gradle = gradle.replace(/signingConfigs \{\r?\n/, block).replace(/(release \{[\s\S]*?)signingConfig signingConfigs\.debug/, '$1signingConfig signingConfigs.learnivoRelease');
    if (!gradle.includes('learnivoRelease {') || !gradle.includes('signingConfig signingConfigs.learnivoRelease')) {
      console.error('✖ Could not add release signing to build.gradle (its layout changed).');
      process.exit(1);
    }
    writeFileSync(gradleFile, gradle);
  }
  Object.assign(env, {
    ORG_GRADLE_PROJECT_learnivoStoreFile: props.storeFile,
    ORG_GRADLE_PROJECT_learnivoStorePassword: props.storePassword,
    ORG_GRADLE_PROJECT_learnivoKeyAlias: props.keyAlias,
    ORG_GRADLE_PROJECT_learnivoKeyPassword: props.keyPassword,
  });
  step('Signing with the Learnivo release key');
} else console.warn('! No release key found: signing with the debug key (testing only; a later build with another key will not install over it).');

// 5. Build
step(`Building the release APK for ${ABIS} (first build takes 10–20 minutes)`);
const androidDir = join(BUILD, 'mobile', 'android');
run(isWin ? `"${join(androidDir, 'gradlew.bat')}"` : './gradlew',['assembleRelease', '--no-daemon', `-PreactNativeArchitectures=${ABIS}`, '-Pexpo.useLegacyPackaging=true'], androidDir);

// 6. Copy the APK back
const apk = join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!existsSync(apk)) {
  console.error('✖ Build finished but no APK was found at ' + apk);
  process.exit(1);
}
const version = JSON.parse(readFileSync(join(ROOT, 'mobile', 'app.json'), 'utf8')).expo.version;
mkdirSync(join(ROOT, 'build'), { recursive: true });
const out = join(ROOT, 'build', `learnivo-ai-${version}.apk`);
copyFileSync(apk, out);
console.log(`\n✔ APK ready: ${out}`);
