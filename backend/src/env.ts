/** Worker bindings / environment. Secrets live in .dev.vars locally and `wrangler secret` in production. */
export interface Env {
  // AI providers (all optional — the API degrades gracefully with none configured)
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  GEMINI_API_KEY?: string;
  /** Gemini's free-tier terms prohibit apps likely used by under-18s and allow Google to use content. Must be explicitly acknowledged. */
  GEMINI_TERMS_ACK?: string;
  /** Optional comma-separated overrides, e.g. "fast=llama-3.1-8b-instant,general=...,reasoning=..." */
  GROQ_MODELS?: string;
  /** Vision model for the image doubt scanner (Groq; checked 2026-12-07). */
  GROQ_VISION_MODEL?: string;
  /** Speech-to-text model (Groq Whisper; checked 2026-12-07). */
  GROQ_STT_MODEL?: string;
  /** Audio seconds per day for the voice tutor and lecture notes. */
  DAILY_AUDIO_SECONDS?: string;
  DAILY_GUEST_AUDIO_SECONDS?: string;
  DAILY_GLOBAL_AUDIO_SECONDS?: string;
  OPENROUTER_MODELS?: string;
  GEMINI_MODELS?: string;

  // Supabase (optional; enables JWT auth + durable quotas/logs)
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  /** Legacy HS256 JWT secret, only if the project still uses symmetric JWTs */
  SUPABASE_JWT_SECRET?: string;

  // Policy
  ALLOW_GUEST?: string; // "true" to accept X-Guest-Id without login (local dev / demo)
  ALLOWED_ORIGINS?: string; // comma separated
  DAILY_USER_LIMIT?: string;
  DAILY_GUEST_LIMIT?: string;
  DAILY_GLOBAL_LIMIT?: string;
  PROVIDER_TIMEOUT_MS?: string;

  // Research search (Crossref needs no key; an optional free OpenAlex key raises its daily budget)
  OPENALEX_API_KEY?: string;
  DAILY_RESEARCH_LIMIT?: string;
  /** PDFs a student may have the server read per day (default 30). */
  DAILY_PDF_LIMIT?: string;
  DAILY_VISUAL_LOOKUPS?: string; // Visualizer Wikipedia and video/3D lookups per student per day (no AI)
  DAILY_GUEST_RESEARCH_LIMIT?: string;

  /**
   * Cloudflare Workers AI binding, used only for document embeddings (search by meaning).
   * Free daily allowance; on the free Workers plan requests beyond it fail instead of being billed.
   */
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  /** Embedding requests per day (each up to 32 passages). */
  DAILY_EMBED_LIMIT?: string;
  DAILY_GUEST_EMBED_LIMIT?: string;
  DAILY_GLOBAL_EMBED_LIMIT?: string;
}

export function intVar(v: string | undefined, fallback: number): number {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Headers for server-to-Supabase calls with the secret key.
 * New `sb_secret_...` keys are not JWTs and must only go in `apikey`
 * (Supabase docs, API keys guide). Legacy `service_role` JWTs also need
 * `Authorization: Bearer`.
 */
export function supabaseServiceHeaders(key: string): Record<string, string> {
  return key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}
