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

const procs = [];
function run(name, color, args, extraEnv = {}) {
  const child = spawn(npm, args, { cwd: root, shell: process.platform === 'win32', env: { ...process.env, FORCE_COLOR: '1', ...extraEnv } });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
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
  child.on('exit', (code) => {
    console.log(`${tag}stopped (code ${code})`);
    shutdown();
  });
  procs.push(child);
}

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  for (const p of procs) if (!p.killed) p.kill();
  setTimeout(() => process.exit(0), 500);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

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

run('api', '36', ['run', 'dev', '--workspace', 'backend', '--', '--port', String(apiPort)]);
run('app', '35', ['run', noWeb ? 'start' : 'web', '--workspace', 'mobile'], { EXPO_PUBLIC_API_PORT: String(apiPort) });
