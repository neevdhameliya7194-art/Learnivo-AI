/**
 * Cloudflare Worker entry. Only the default handler may be exported from this
 * module: Workers treat every named export as an entrypoint.
 */
import { app } from './app';

export default app;
