/**
 * Cloudflare Worker entry. Only the default handler may be exported from this
 * module: Workers treat every named export as an entrypoint.
 */
import { app } from './app';
import { dailyHousekeeping } from './cron';
import type { Env } from './env';

export default {
  fetch: app.fetch,
  // Daily cron trigger (wrangler.jsonc "triggers"): cleanup that also keeps the free database active.
  scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    ctx.waitUntil(dailyHousekeeping(env));
  },
};
