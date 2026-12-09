// Runs the live OpenRouter check (backend/test/openrouter.live.test.ts). Uses a few free requests.
import { spawnSync } from 'node:child_process';
const r = spawnSync('npx', ['vitest', 'run', 'test/openrouter.live.test.ts'], { cwd: 'backend', stdio: 'inherit', shell: true, env: { ...process.env, LIVE_OPENROUTER: '1' } });
process.exit(r.status ?? 1);
