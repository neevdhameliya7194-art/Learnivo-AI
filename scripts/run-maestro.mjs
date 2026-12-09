// Runs the native flow tests in .maestro/ against the Android emulator or phone that is connected.
// Maestro is a free, open-source tool installed outside the project (see .maestro/README.md).
// Usage: npm run test:native            (all flows)
//        npm run test:native -- .maestro/04-code-check.yaml
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const win = process.platform === 'win32';
const name = win ? 'maestro.bat' : 'maestro';
const candidates = [
  process.env.MAESTRO_HOME && path.join(process.env.MAESTRO_HOME, 'bin', name),
  path.join(os.homedir(), 'dev', 'maestro', 'bin', name),
  path.join(os.homedir(), '.maestro', 'bin', name),
].filter(Boolean);
const found = candidates.find((p) => fs.existsSync(p));
const cmd = found ?? name; // fall back to PATH

const sdk = process.env.ANDROID_HOME ?? path.join(os.homedir(), 'dev', 'android-sdk');
const env = {
  ...process.env,
  MAESTRO_CLI_NO_ANALYTICS: '1', // send no usage data
  ANDROID_HOME: sdk,
  PATH: `${process.env.PATH}${path.delimiter}${path.join(sdk, 'platform-tools')}`,
};
const target = process.argv[2] ?? '.maestro';
const r = spawnSync(win ? `"${cmd}"` : cmd, ['test', target], { stdio: 'inherit', env, shell: win });
if (r.error || r.status === null) {
  console.error('✖ Could not start Maestro. Install it first: see .maestro/README.md');
  process.exit(1);
}
process.exit(r.status);
