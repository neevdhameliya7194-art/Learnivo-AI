/**
 * Authentication.
 * - Supabase users: the access token's signature, issuer, audience and expiry are
 *   verified (JWKS for asymmetric keys, or the legacy HS256 secret). Decoded-only
 *   claims are never trusted.
 * - Guests (local demo): only when ALLOW_GUEST=true, identified by a random
 *   X-Guest-Id UUID with a smaller daily cap. Intended for local development.
 */
import type { MiddlewareHandler } from 'hono';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { Env } from '../env';
import { apiError } from '../http';

export interface AuthUser {
  key: string; // stable quota/ownership key
  userId: string | null;
  isGuest: boolean;
}

export type AppVars = { user: AuthUser; requestId: string };

const jwksCache = new Map<string, JWTVerifyGetKey>();

function jwksFor(supabaseUrl: string): JWTVerifyGetKey {
  let j = jwksCache.get(supabaseUrl);
  if (!j) {
    j = createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`));
    jwksCache.set(supabaseUrl, j);
  }
  return j;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function verifyToken(token: string, env: Env): Promise<string | null> {
  if (!env.SUPABASE_URL) return null;
  const issuer = `${env.SUPABASE_URL}/auth/v1`;
  try {
    const { payload } = env.SUPABASE_JWT_SECRET
      ? await jwtVerify(token, new TextEncoder().encode(env.SUPABASE_JWT_SECRET), { issuer, audience: 'authenticated', algorithms: ['HS256'] })
      : // Only the algorithms Supabase signs with (security review 2026-12-10).
        await jwtVerify(token, jwksFor(env.SUPABASE_URL), { issuer, audience: 'authenticated', algorithms: ['ES256', 'RS256'] });
    return typeof payload.sub === 'string' && UUID.test(payload.sub) ? payload.sub : null;
  } catch {
    return null;
  }
}

export const requireAuth: MiddlewareHandler<{ Bindings: Env; Variables: AppVars }> = async (c, next) => {
  const header = c.req.header('Authorization');
  if (header?.startsWith('Bearer ')) {
    const sub = await verifyToken(header.slice(7), c.env);
    if (!sub) return apiError(c, 401, 'unauthorized', 'Your session is invalid or expired. Please sign in again.');
    c.set('user', { key: `u:${sub}`, userId: sub, isGuest: false });
    return next();
  }
  const guest = c.req.header('X-Guest-Id');
  if (c.env.ALLOW_GUEST === 'true' && guest && UUID.test(guest)) {
    c.set('user', { key: `g:${guest.toLowerCase()}`, userId: null, isGuest: true });
    return next();
  }
  return apiError(c, 401, 'unauthorized', 'Sign in to use AI features.');
};
