#!/usr/bin/env node
// Starts the Learnivo API (port 8787, or the next free port) and the Expo dev server (web + Expo Go QR) together.
// Usage: npm run dev            (web opens in your browser; press Ctrl+C to stop both)
//        npm run dev -- --no-web (only start Expo; scan the QR code with Expo Go)
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const noWeb = process.argv.includes('--no-web');

if (!existsSync(join(root, 'backend', '.dev.vars'))) {
  console.log('First run: creating local config files…');
  await import('./setup.mjs');
}

const isWin = process.platform === 'win32';
const tagFor = (name, color) => `\x1b[${color}m[${name}]\x1b[0m `;
const say = (msg) => console.log(`${tagFor('dev', '33')}${msg}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Start an npm script with prefixed output. Returns the child process. */
function run(name, color, args, extraEnv = {}) {
  const child = spawn(npm, args, { cwd: root, shell: isWin, env: { ...process.env, FORCE_COLOR: '1', ...extraEnv } });
  const tag = tagFor(name, color);
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const l of lines) out.write(tag + l + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  return child;
}

/**
 * Stop a child and everything it started. On Windows, child.kill() would only stop
 * the cmd.exe wrapper and leave wrangler/workerd/Metro running (still holding ports).
 */
function killTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    child.once('exit', () => resolve());
    if (isWin) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }).once('exit', () => setTimeout(resolve, 1500));
    else child.kill('SIGTERM');
    setTimeout(resolve, 5000); // never hang shutdown
  });
}

let closing = false;
let api = null;
let app = null;
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  say('Stopping…');
  await Promise.all([killTree(api), killTree(app)]);
  process.exit(code);
}
process.on('SIGINT', () => void shutdown(0));
process.on('SIGTERM', () => void shutdown(0));

/** True if something already answers on this port, or we can't bind it. */
function portBusy(port) {
  return new Promise((resolve) => {
    const sock = connect({ port, host: '127.0.0.1' });
    sock.setTimeout(400);
    sock.once('connect', () => {
      sock.destroy();
      resolve(true);
    });
    const tryBind = () => {
      sock.destroy();
      const srv = createServer();
      srv.once('error', () => resolve(true));
      srv.listen(port, '0.0.0.0', () => srv.close(() => resolve(false)));
    };
    sock.once('timeout', tryBind);
    sock.once('error', tryBind);
  });
}

let apiPort = 8787;
while (apiPort < 8800 && (await portBusy(apiPort))) apiPort++;
if (apiPort !== 8787) console.log(`Port 8787 is used by another program, so the API will run on port ${apiPort}.`);

// ---------------------------------------------------------------------------
// API supervisor: the local Workers runtime can die when the laptop sleeps.
// Restart it automatically (same port, so the app keeps working) instead of
// stopping everything. The web app keeps running throughout.
// ---------------------------------------------------------------------------
const healthUrl = `http://127.0.0.1:${apiPort}/api/health`;
let restarting = false;
let restartsInWindow = 0;
let windowStart = Date.now();

async function apiHealthy() {
  try {
    const res = await fetch(healthUrl, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

function startApi() {
  const child = run('api', '36', ['run', 'dev', '--workspace', 'backend', '--', '--port', String(apiPort)]);
  api = child;
  child.on('exit', (code) => {
    if (closing || api !== child) return; // we stopped it on purpose
    say(`The API stopped (code ${code}). Restarting it…`);
    void restartApi();
  });
}

async function restartApi() {
  if (restarting || closing) return;
  restarting = true;
  // Rate limit: if it keeps dying, stop retrying and explain (the web app stays up).
  if (Date.now() - windowStart > 5 * 60_000) {
    windowStart = Date.now();
    restartsInWindow = 0;
  }
  restartsInWindow++;
  if (restartsInWindow > 5) {
    say('The API keeps stopping, so automatic restarts are paused. The app still works offline.');
    say('Check the [api] messages above, then press Ctrl+C and run "npm run dev" again.');
    restarting = false;
    return;
  }
  const old = api;
  api = null;
  await killTree(old);
  await sleep(Math.min(1000 * 2 ** (restartsInWindow - 1), 15_000));
  // Wait for the port to be released before starting again.
  for (let i = 0; i < 20 && (await portBusy(apiPort)); i++) await sleep(500);
  if (!closing) startApi();
  restarting = false;
}

// Watchdog: notice sleep/wake (timer jumps) and an API that stops answering.
let everHealthy = false;
let failures = 0;
let lastTick = Date.now();
setInterval(async () => {
  if (closing || restarting || !api) return;
  const now = Date.now();
  const woke = now - lastTick > 60_000;
  lastTick = now;
  if (woke) say('Welcome back — the computer was asleep. Checking the API…');
  const ok = await apiHealthy();
  if (ok) {
    if (!everHealthy) say(`API ready at http://localhost:${apiPort}`);
    everHealthy = true;
    failures = 0;
    return;
  }
  if (!everHealthy) return; // still starting up
  failures++;
  // After waking, give wrangler's own runtime restart a moment; otherwise 3 misses in a row.
  if (failures >= 3) {
    say('The API is not answering. Restarting it…');
    failures = 0;
    void restartApi();
  }
}, 10_000).unref();

startApi();
app = run('app', '35', ['run', noWeb ? 'start' : 'web', '--workspace', 'mobile'], { EXPO_PUBLIC_API_PORT: String(apiPort) });
app.on('exit', (code) => {
  if (closing) return;
  say(`The app server stopped (code ${code}).`);
  void shutdown(code ?? 0);
});
