#!/usr/bin/env node
/**
 * Builds the study packs for every JEE Main, JEE Advanced and NEET chapter (ADR-280–282), a few chapters at a
 * time, so a stop (laptop off, free allowance used up) loses at most one batch. Each batch: detailed notes
 * checked by two models, diagrams, Wikimedia pictures for biology, the app's pack files and the three PDFs.
 * Everything already done is kept (packs.json outside the repo), so running it again carries on.
 *
 *   node scripts/study-content/run-all.mjs [--exam=jee-main,jee-adv,neet] [--batch=3]
 *
 * Writes only mobile/public/study/**. Never commits, pushes or deploys. Log: <data>/run-all.log.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const ROOT = path.resolve(import.meta.dirname, '../..');
const DATA = 'C:/Users/Neev/dev/study-content';
const BUNDLE = path.join(DATA, 'notes.bundle.mjs');
const LOCK = path.join(DATA, 'run-all.lock');
const LOG = path.join(DATA, 'run-all.log');
const EXAMS = arg('exam') || 'jee-main,jee-adv,neet';
const BATCH = Number(arg('batch') || 3);
const WRITERS = '--model=gemini-3.1-flash-lite,gemini-2.5-flash-lite';
const PORT = 4190;

const log = (m) => fs.appendFileSync(LOG, `[${new Date().toLocaleString('en-IN', { hour12: false })}] ${m}\n`);
const node = (args) => execFileSync(process.execPath, args, { cwd: ROOT, stdio: ['ignore', fs.openSync(LOG, 'a'), fs.openSync(LOG, 'a')], timeout: 24 * 3600_000 });
const npm = (args) => execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { cwd: ROOT, stdio: ['ignore', fs.openSync(LOG, 'a'), fs.openSync(LOG, 'a')], shell: process.platform === 'win32' });

// One run at a time: a second start (e.g. the morning task firing twice) leaves.
if (fs.existsSync(LOCK)) {
  const pid = Number(fs.readFileSync(LOCK, 'utf8'));
  let alive = false;
  try {
    process.kill(pid, 0);
    alive = true;
  } catch {
    // stale lock from a run that was cut off
  }
  if (alive) {
    console.log(`already running (pid ${pid})`);
    process.exit(0);
  }
}
fs.writeFileSync(LOCK, String(process.pid));
const unlock = () => fs.rmSync(LOCK, { force: true });
process.on('exit', unlock);
process.on('SIGINT', () => process.exit(130));

const status = () => JSON.parse(execFileSync(process.execPath, [BUNDLE, DATA, `--exam=${EXAMS}`, '--status'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').at(-1));

log(`start (exams ${EXAMS}, batch ${BATCH})`);

for (let round = 1; ; round++) {
  // Rebuilt every batch, so a fix to the generator takes effect without restarting the run.
  execFileSync(process.execPath, [path.join(ROOT, 'node_modules/esbuild/bin/esbuild'), 'scripts/study-content/notes.mjs', '--bundle', '--platform=node', '--format=esm', '--log-level=warning', `--outfile=${BUNDLE}`], { cwd: ROOT });
  const before = status();
  log(`round ${round}: ${before.checked}/${before.total} chapters written, ${before.diagrams} with diagrams, ${before.figures} biology with pictures`);
  if (before.checked >= before.total && before.diagrams >= before.total && before.figures >= before.bio) break;
  node([BUNDLE, DATA, `--exam=${EXAMS}`, `--max=${BATCH}`, WRITERS]);
  node([BUNDLE, DATA, `--exam=${EXAMS}`, '--diagrams', WRITERS]);
  node([BUNDLE, DATA, `--exam=${EXAMS}`, '--figures', WRITERS]);
  node([BUNDLE, DATA, '--write']);
  // Print the PDFs of every pack whose PDF is missing or older than its pack file.
  const study = path.join(ROOT, 'mobile/public/study');
  const index = JSON.parse(fs.readFileSync(path.join(study, 'index.json'), 'utf8'));
  const stale = Object.keys(index).filter((k) => {
    const pdf = path.join(study, 'pdf', `${k}-notes.pdf`);
    return !fs.existsSync(pdf) || fs.statSync(pdf).mtimeMs < fs.statSync(path.join(study, `${k}.json`)).mtimeMs;
  });
  if (stale.length) {
    npm(['run', 'export:web']);
    const server = spawn(process.execPath, ['scripts/serve-web.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    try {
      await new Promise((r) => setTimeout(r, 3000));
      node(['scripts/study-content/pdf.mjs', `--base=http://localhost:${PORT}`, `--only=${stale.join(',')}`]);
    } finally {
      server.kill();
    }
  }
  const after = status();
  if (after.checked === before.checked && after.diagrams === before.diagrams && after.figures === before.figures && !stale.length) {
    log('no progress this round (free allowances used up?); waiting 30 minutes');
    await new Promise((r) => setTimeout(r, 30 * 60_000));
  }
}
log('all chapters done');
