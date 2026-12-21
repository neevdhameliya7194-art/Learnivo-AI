/**
 * Learnivo Intelligence Engine — provider catalog.
 *
 * Model IDs and policy facts were checked against official docs on 2026-12-05
 * (see docs/DECISIONS.md, ADR-005). They change often: override with env vars
 * instead of editing code. Only free-tier models are listed. OpenRouter models
 * MUST end in ":free" — anything else is rejected at config time, so a paid
 * fallback is impossible.
 */
import type { Env } from "../env";

export type ProviderId = "groq" | "gemini" | "openrouter";
export type ModelTier = "fast" | "general" | "reasoning";

export interface ProviderPolicy {
  /** Provider may use free-tier prompts to improve/train models */
  mayTrainOnData: boolean;
  /** Acceptable to send passages from a student's private uploaded documents */
  privateDocsAllowed: boolean;
  /** Plain-language disclosure shown in the app */
  disclosure: string;
}

export interface ProviderConfig {
  id: ProviderId;
  name: string;
  baseUrl: string;
  apiKey?: string;
  enabled: boolean;
  disabledReason?: string;
  models: Record<ModelTier, string>;
  /** Model that accepts images, if this provider has an approved one. */
  visionModel?: string;
  /** Extra models that read whole documents, tried after the tier models (only for longContext requests). */
  longModels?: string[];
  policy: ProviderPolicy;
  extraHeaders?: Record<string, string>;
}

const DEFAULT_MODELS: Record<ProviderId, Record<ModelTier, string>> = {
  // Groq retired its Llama 3.x models; checked against GET /openai/v1/models on 2026-12-06.
  groq: {
    fast: "openai/gpt-oss-20b",
    general: "openai/gpt-oss-120b",
    reasoning: "openai/gpt-oss-120b",
  },
  gemini: {
    fast: "gemini-3.5-flash-lite",
    general: "gemini-3.5-flash-lite",
    // Tested 2026-12-08: gemini-3.8-flash, 3.7 and 3.6 timed out or returned 503 on the free tier; 3.5-flash answered.
    reasoning: "gemini-3.5-flash",
  },
  openrouter: {
    // Tested 2026-12-08 on all free models: the free Gemma models returned 429 on every try;
    // these three answered chat, JSON quiz and numerical checks correctly.
    fast: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    // Re-checked 2026-12-21: muse-ember stopped being free (404) and nemotron-3-ultra returned 400 on every
    // request; GLM 5.3 and the Nemotron nano model answered (GLM is busy at times, so nano follows it).
    general: "z-ai/glm-5.3:free",
    reasoning: "z-ai/glm-5.3:free",
  },
};

export function parseModelOverrides(
  raw: string | undefined,
  base: Record<ModelTier, string>,
): Record<ModelTier, string> {
  const out = { ...base };
  if (!raw) return out;
  for (const part of raw.split(",")) {
    const [k, v] = part.split("=").map((s) => s?.trim());
    if (k && v && (k === "fast" || k === "general" || k === "reasoning"))
      out[k] = v;
  }
  return out;
}

export function isFreeOpenRouterModel(id: string): boolean {
  return id.endsWith(":free");
}

export function loadProviders(env: Env): ProviderConfig[] {
  const groq: ProviderConfig = {
    id: "groq",
    name: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    apiKey: env.GROQ_API_KEY,
    enabled: !!env.GROQ_API_KEY,
    models: parseModelOverrides(env.GROQ_MODELS, DEFAULT_MODELS.groq),
    // Image input (3 images, 20 MB per request); listed by GET /openai/v1/models and docs/vision on 2026-12-07.
    visionModel: env.GROQ_VISION_MODEL?.trim() || "qwen/qwen3.8-27b",
    policy: {
      mayTrainOnData: false,
      privateDocsAllowed: true,
      disclosure:
        "Groq does not retain inference data by default; it may keep data up to 30 days for reliability/abuse checks.",
    },
  };
  const openrouterModels = parseModelOverrides(
    env.OPENROUTER_MODELS,
    DEFAULT_MODELS.openrouter,
  );
  const paid = Object.values(openrouterModels).filter(
    (m) => !isFreeOpenRouterModel(m),
  );
  const openrouter: ProviderConfig = {
    id: "openrouter",
    name: "OpenRouter (free models)",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: env.OPENROUTER_API_KEY,
    enabled: !!env.OPENROUTER_API_KEY && paid.length === 0,
    disabledReason: paid.length
      ? `Rejected non-free model IDs: ${paid.join(", ")}`
      : undefined,
    models: openrouterModels,
    policy: {
      mayTrainOnData: true,
      privateDocsAllowed: false,
      disclosure:
        "Free OpenRouter models are served by third parties that may log prompts. Private documents are never sent here.",
    },
    extraHeaders: { "X-OpenRouter-Title": "Learnivo AI" },
  };
  const geminiAck = env.GEMINI_TERMS_ACK === "true";
  const gemini: ProviderConfig = {
    id: "gemini",
    name: "Google Gemini (free tier)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey: env.GEMINI_API_KEY,
    enabled: !!env.GEMINI_API_KEY && geminiAck,
    disabledReason:
      env.GEMINI_API_KEY && !geminiAck
        ? "Set GEMINI_TERMS_ACK=true after reviewing the free-tier terms (18+ only, content may be used by Google)."
        : undefined,
    models: parseModelOverrides(env.GEMINI_MODELS, DEFAULT_MODELS.gemini),
    // All read about a million tokens. Probed 2026-12-11: each answered at some point while others returned
    // "high demand" (503), so a whole document gets several chances before the light model.
    longModels: ["gemini-3-flash-preview", "gemini-3.6-flash"],
    policy: {
      mayTrainOnData: true,
      privateDocsAllowed: false,
      disclosure:
        "Gemini free tier: Google may use prompts to improve products and humans may review them. Do not share personal info.",
    },
  };
  // Order = default preference (privacy-first).
  return [groq, openrouter, gemini];
}

export type TaskKind = "chat" | "reasoning" | "json" | "vision";

export function tierFor(task: TaskKind, mode?: string): ModelTier {
  if (task === "reasoning" || mode === "deep" || mode === "coding")
    return "reasoning";
  if (mode === "quick") return "fast";
  return "general";
}

export interface Candidate {
  provider: ProviderConfig;
  model: string;
}

/** Filter by configuration, privacy and budget; returns an ordered fallback list. */
export function eligibleCandidates(
  providers: ProviderConfig[],
  opts: {
    task: TaskKind;
    mode?: string;
    privateSource?: boolean;
    /** The student allowed Google Gemini to read their private material (opt-in, default off). */
    allowGemini?: boolean;
    /** Only providers that can read a whole document in one request (Gemini, ~1M tokens). */
    longContext?: boolean;
  },
): Candidate[] {
  if (opts.task === "vision") {
    // Photos are always treated as private: only providers approved for private material.
    return providers
      .filter(
        (p) =>
          p.enabled && p.apiKey && p.visionModel && p.policy.privateDocsAllowed,
      )
      .flatMap((p) => {
        // Few providers have an approved vision model, so allow one second try on the same one (bounded; same request id, counted once).
        const c = { provider: p, model: p.visionModel! };
        return [c, c];
      });
  }
  const tier = tierFor(opts.task, opts.mode);
  // Preferred tier first, then the provider's other configured models as backups
  // (a model can be rate-limited or retired independently of the others).
  const order: ModelTier[] = [
    tier,
    ...(["general", "reasoning", "fast"] as const).filter((t) => t !== tier),
  ];
  const lists = providers
    .filter((p) => p.enabled && p.apiKey)
    // Gemini's free tier is for people aged 18+ and may use content, so only students who opted in (and confirmed 18+) reach it.
    .filter((p) => p.id !== "gemini" || opts.allowGemini === true)
    .filter((p) => !opts.privateSource || p.policy.privateDocsAllowed || p.id === "gemini")
    .filter((p) => !opts.longContext || p.id === "gemini")
    .flatMap((p) => {
      const tiers = order.map((t) => p.models[t]);
      // Whole documents: the preferred model, then the other long-context models, then the rest (the light model last).
      const models = opts.longContext ? [tiers[0]!, ...(p.longModels ?? []), ...tiers.slice(1)] : tiers;
      return [[...new Set(models)].map((model) => ({ provider: p, model })).filter((c) => c.provider.id !== "openrouter" || isFreeOpenRouterModel(c.model))];
    });
  // Providers take turns (Groq, OpenRouter, Groq, ...): a provider at its limit usually refuses all its
  // models at once, and only a few attempts are made, so one busy provider must not use them all up.
  const out: Candidate[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) out.push(l[i]!);
  return out;
}
