/**
 * Learnivo AI API — Cloudflare Worker (Hono).
 *
 * Flow for every AI request: authenticate → validate (Zod, size limits) →
 * choose eligible providers (configured, free, privacy-compatible) → check
 * quota (idempotent per requestId) → call with timeout/cancel → validate
 * output → bounded fallback on transient errors → refund quota if all failed.
 */
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { streamSSE } from 'hono/streaming';
import type { ZodType } from 'zod';
import {
  acceptDoubt,
  AUDIO_LIMITS,
  sniffAudio,
  audioDurationSec,
  type TranscribeResponse,
  AiAssignmentPlanSchema,
  AiDoubtSchema,
  checkImageDataUrl,
  DOUBT_LIMITS,
  DoubtRequestSchema,
  acceptPageText,
  AiPageTextSchema,
  PageScanRequestSchema,
  acceptInterviewReport,
  acceptResumeReview,
  AiPaperSchema,
  PaperExtractRequestSchema,
  AiResumeReviewSchema,
  ResumeReviewRequestSchema,
  acceptInterviewTurn,
  AiInterviewReportSchema,
  AiInterviewTurnSchema,
  MockInterviewRequestSchema,
  AiFlashcardsSchema,
  AiMindMapSchema,
  AiNotesSchema,
  AiPresentationSchema,
  AiVisualSchema,
  VisualizeRequestSchema,
  VisualExtrasRequestSchema,
  VisualCheckRequestSchema,
  AiVisualCheckSchema,
  VisualSourcesRequestSchema,
  AiQuizSchema,
  AiResearchSynthesisSchema,
  AiRubricFeedbackSchema,
  AiWrittenMarkSchema,
  AssignmentRequestSchema,
  ChatRequestSchema,
  CodeRequestSchema,
  extractJson,
  GenerateRequestSchema,
  LIMITS,
  PresentationRequestSchema,
  ResearchSearchRequestSchema,
  EMBED_LIMITS,
  EMBED_MODEL,
  EmbedRequestSchema,
  type EmbedResponse,
  encodeVector,
  quantize,
  type ResearchSearchResponse,
  ResearchSynthesisRequestSchema,
  type UsageStatus,
  WrittenMarkRequestSchema,
} from '@learnivo/shared';
import type { Env } from './env';
import { intVar, supabaseServiceHeaders } from './env';
import { apiError, logEvent } from './http';
import { recordAiOutcome, type AiOutcome, type AiStatus } from './aiLog';
import { requireAuth, type AppVars } from './middleware/auth';
import { eligibleCandidates, loadProviders, type Candidate, type TaskKind } from './ai/providers';
import { completeWithFallback, NoProviderError, streamWithFallback } from './ai/router';
import type { LlmMessage } from './ai/client';
import { buildAssignmentMessages, buildChatMessages, buildCodeMessages, buildDoubtMessages, buildMockInterviewMessages, buildPageScanMessages, buildPaperExtractMessages, buildGenerateMessages, buildPresentationMessages, buildResearchMessages, buildResumeReviewMessages, buildVisualCheckMessages, buildVisualizeMessages, buildWrittenMarkMessages } from './prompts';
import { applyAnswerLanguage, tokensForLanguage, withAnswerLanguage } from './prompts/language';
import { limitsFor, nextResetIso, quotaDay, quotaStore } from './quota';
import { extractPdfPages } from './documents';
import { audioLimits, audioQuota, SttError, sttProvider, transcribe } from './audio';
import { researchLimit, researchQuota, searchScholarly } from './research';
import { visualExtras, wikipediaSources } from './visualize';

type AppEnv = { Bindings: Env; Variables: AppVars };
type Ctx = Context<AppEnv>;

export const VERSION = '0.1.0';
const DEV_ORIGINS = ['http://localhost:*', 'http://127.0.0.1:*'];

/**
 * Exact origins, plus `http://localhost:*` / `http://127.0.0.1:*` entries for local development,
 * which match any port on that loopback host only (Expo moves to 8082+ when 8081 is busy).
 * Wildcards are refused for any other host, so production lists stay exact.
 */
export function originAllowed(origin: string, list: string[]): boolean {
  if (list.includes(origin)) return true;
  const m = /^(http:\/\/(?:localhost|127\.0\.0\.1)):\d{1,5}$/.exec(origin);
  return !!m && list.includes(`${m[1]}:*`);
}

export const app = new Hono<AppEnv>();

app.use('*', async (c, next) => {
  const incoming = c.req.header('X-Request-Id');
  c.set('requestId', incoming && /^[\w-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID());
  await next();
  c.header('X-Request-Id', c.get('requestId'));
});
app.use('*', secureHeaders());
app.use('*', async (c, next) => {
  const allowed = (c.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const list = allowed.length ? allowed : DEV_ORIGINS;
  return cors({
    origin: (origin) => (originAllowed(origin, list) ? origin : null),
    allowHeaders: ['Content-Type', 'Authorization', 'X-Guest-Id', 'X-Request-Id'],
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    exposeHeaders: ['X-Request-Id', 'Retry-After'],
    maxAge: 600,
  })(c, next);
});

app.onError((err, c) => {
  logEvent({ level: 'error', requestId: c.get('requestId'), path: c.req.path, error: err.message.slice(0, 200) });
  return apiError(c, 500, 'internal_error', 'Something went wrong on our side. Please try again.');
});
app.notFound((c) => apiError(c, 404, 'not_found', 'Unknown endpoint.'));

app.get('/api/health', (c) => {
  const providers = loadProviders(c.env);
  // guestsAllowed lets the app say "sign in to use AI" instead of "AI online" to guests.
  return c.json({ ok: true, version: VERSION, time: new Date().toISOString(), aiConfigured: providers.some((p) => p.enabled), guestsAllowed: c.env.ALLOW_GUEST === 'true', meaningSearch: !!c.env.AI });
});

app.get('/api/usage', requireAuth, async (c) => {
  const user = c.get('user');
  const limits = limitsFor(c.env, user.isGuest);
  const used = await quotaStore(c.env).usage(user.key, quotaDay());
  const providers = loadProviders(c.env);
  const body: UsageStatus = {
    aiConfigured: providers.some((p) => p.enabled),
    providers: providers.map((p) => ({ id: p.id, name: p.name, configured: !!p.apiKey, enabled: p.enabled, note: p.disabledReason ?? p.policy.disclosure })),
    dailyLimit: limits.user,
    usedToday: used,
    remainingToday: Math.max(0, limits.user - used),
    resetsAt: nextResetIso(),
  };
  return c.json(body);
});

const jsonLimit = bodyLimit({ maxSize: 96 * 1024, onError: (c) => apiError(c, 413, 'payload_too_large', 'Request is too large.') });

async function parseBody<T>(c: Ctx, schema: ZodType<T>): Promise<{ ok: true; data: T } | { ok: false; res: Response }> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, res: apiError(c, 400, 'invalid_json', 'Request body must be JSON.') };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, res: apiError(c, 400, 'invalid_request', `Invalid request${first ? `: ${first.path.join('.')} ${first.message}` : ''}`) };
  }
  return { ok: true, data: parsed.data };
}

/** Shared gate: pick candidates and reserve quota. */
async function gate(c: Ctx, requestId: string, task: TaskKind, mode: string | undefined, privateSource: boolean | undefined, extra: { allowGemini?: boolean; longContext?: boolean; cost?: number } = {}): Promise<{ ok: true; candidates: Candidate[]; remaining: number } | { ok: false; res: Response }> {
  const providers = loadProviders(c.env);
  if (!providers.some((p) => p.enabled)) {
    return { ok: false, res: apiError(c, 503, 'ai_not_configured', 'AI is not configured on this server yet. Offline tools still work.') };
  }
  const { cost: rawCost, ...pick } = extra;
  const candidates = eligibleCandidates(providers, { task, mode, privateSource, ...pick });
  if (!candidates.length && extra.longContext) {
    return { ok: false, res: apiError(c, 503, 'no_long_reader', 'The long-document reader (Google Gemini) isn’t available right now. Pick fewer pages (up to about 8) and try again.') };
  }
  if (!candidates.length) {
    return {
      ok: false,
      res: apiError(c, 503, privateSource ? 'no_private_provider' : 'no_provider', privateSource ? 'No configured AI provider is approved for private documents. Your document stays on your device; offline search still works.' : 'No eligible AI provider is available.'),
    };
  }
  const user = c.get('user');
  const limits = limitsFor(c.env, user.isGuest);
  // Heavy requests cost more than one credit (ADR-273): each extra credit is one more id in the same daily
  // counter, so no database change is needed, and a refused extra credit gives back the ones already taken.
  const cost = Math.max(1, Math.min(CREDIT_MAX, Math.floor(rawCost ?? 1)));
  const store = quotaStore(c.env);
  let decision = await store.consume(user.key, requestId, quotaDay(), limits.user, limits.global);
  for (let i = 2; decision.allowed && i <= cost; i++) {
    const more = await store.consume(user.key, `${requestId}#${i}`, quotaDay(), limits.user, limits.global);
    if (!more.allowed) {
      await refund(c, requestId, i - 1);
      decision = { ...more, reason: more.reason === 'duplicate' ? 'duplicate' : more.reason ?? 'user_limit' };
      if (decision.reason === 'user_limit') return { ok: false, res: apiError(c, 429, 'user_limit', `This needs ${cost} AI credits and you have ${Math.max(0, limits.user - (more.usedToday - (i - 1)))} left today. They reset at 05:30 IST. Offline tools still work.`, { retryAfterSeconds: Math.ceil((new Date(nextResetIso()).getTime() - Date.now()) / 1000) }) };
    }
    else decision = more;
  }
  if (decision.reason === 'duplicate') return { ok: false, res: apiError(c, 409, 'duplicate_request', 'This request was already sent. Please try again.') };
  if (!decision.allowed) {
    const retry = Math.ceil((new Date(nextResetIso()).getTime() - Date.now()) / 1000);
    const msg = decision.reason === 'global_limit' ? 'Learnivo has reached today’s shared free AI capacity. Offline tools still work; AI resets at 05:30 IST.' : `You’ve used your ${limits.user} free AI credits for today. They reset at 05:30 IST. Offline tools still work.`;
    return { ok: false, res: apiError(c, 429, decision.reason ?? 'quota_exceeded', msg, { retryAfterSeconds: retry }) };
  }
  return { ok: true, candidates, remaining: Math.max(0, limits.user - decision.usedToday) };
}

/** Most AI credits one request can cost. */
const CREDIT_MAX = 5;
/** A Visualizer answer is a long structured answer plus web research: it costs 3 credits. */
export const VISUALIZE_COST = 3;

async function refund(c: Ctx, requestId: string, cost = 1) {
  try {
    const store = quotaStore(c.env);
    for (let i = 1; i <= cost; i++) await store.refund(c.get('user').key, i === 1 ? requestId : `${requestId}#${i}`, quotaDay());
  } catch (e) {
    logEvent({ level: 'warn', msg: 'quota refund failed', error: String(e).slice(0, 120) });
  }
}

/**
 * Whether a failed request goes back to the student's allowance. Only failures the student
 * could not cause are refunded: every provider was busy, down or unreachable. A cancel after
 * the prompt was sent, or an answer that failed our checks, still used a provider, and refunding
 * those would let anyone make unlimited provider calls on purpose (security review 2026-12-10).
 */
export function refundable(e: unknown, cancelled: boolean): boolean {
  if (cancelled) return false;
  if (e instanceof NoProviderError) return !e.attempts.some((a) => a.status === 200 || a.status === 422 || a.status === 499);
  return true;
}

/** Keeps the outcome of an AI request (never its text or who asked), after the response has gone. */
function record(c: Ctx, o: AiOutcome) {
  recordAiOutcome(c.env, o, (work) => c.executionCtx.waitUntil(work));
}

/** Why a request that reached the providers did not produce an answer. */
function failureStatus(e: unknown, cancelled: boolean): AiStatus {
  if (cancelled) return 'stopped';
  if (e instanceof NoProviderError) return e.attempts.some((a) => a.status === 422) ? 'invalid' : e.allRateLimited ? 'busy' : 'failed';
  return 'failed';
}

function providerFailure(c: Ctx, e: unknown) {
  if (e instanceof NoProviderError) {
    logEvent({ level: 'warn', requestId: c.get('requestId'), attempts: e.attempts });
    return e.allRateLimited
      ? apiError(c, 429, 'providers_busy', 'Free AI providers are busy right now. Please try again in a minute.', { retryAfterSeconds: 60 })
      : apiError(c, 503, 'providers_unavailable', 'AI providers are temporarily unavailable. Your request was not counted. Please try again.');
  }
  throw e;
}

function sseStream(c: Ctx, requestId: string, candidates: Candidate[], messages: LlmMessage[], remaining: number, maxTokens: number) {
  const timeoutMs = intVar(c.env.PROVIDER_TIMEOUT_MS, 30_000);
  return streamSSE(c, async (stream) => {
    const ctrl = new AbortController();
    stream.onAbort(() => ctrl.abort());
    const started = Date.now();
    let opened: Awaited<ReturnType<typeof streamWithFallback>>;
    try {
      opened = await streamWithFallback(candidates, messages, { maxTokens, timeoutMs, signal: ctrl.signal });
    } catch (e) {
      if (refundable(e, ctrl.signal.aborted)) await refund(c, requestId);
      const busy = e instanceof NoProviderError && e.allRateLimited;
      if (e instanceof NoProviderError) logEvent({ level: 'warn', requestId, attempts: e.attempts });
      record(c, { requestId, route: c.req.path, status: failureStatus(e, ctrl.signal.aborted), latencyMs: Date.now() - started });
      await stream.writeSSE({ data: JSON.stringify({ type: 'error', code: busy ? 'providers_busy' : 'providers_unavailable', message: busy ? 'Free AI providers are busy. Please try again in a minute.' : 'AI providers are temporarily unavailable. Your request was not counted.' }) });
      return;
    }
    const { candidate, tokens, attempts } = opened;
    await stream.writeSSE({ data: JSON.stringify({ type: 'meta', provider: candidate.provider.name, model: candidate.model, requestId, remainingToday: remaining }) });
    let chars = 0;
    let interrupted = false;
    try {
      for await (const t of tokens) {
        if (ctrl.signal.aborted) break;
        chars += t.length;
        await stream.writeSSE({ data: JSON.stringify({ type: 'delta', text: t }) });
      }
      await stream.writeSSE({ data: JSON.stringify({ type: 'done', latencyMs: Date.now() - started }) });
    } catch (e) {
      // No silent fallback mid-answer: tell the client the answer is partial.
      await stream.writeSSE({ data: JSON.stringify({ type: 'error', code: 'stream_interrupted', partial: true, message: 'The answer was interrupted. You can retry.' }) });
      interrupted = true;
      logEvent({ level: 'warn', requestId, msg: 'stream interrupted', error: String(e).slice(0, 120) });
    }
    logEvent({ level: 'info', requestId, route: c.req.path, provider: candidate.provider.id, model: candidate.model, attempts: attempts.length, outChars: chars, latencyMs: Date.now() - started });
    // A student pressing Stop is not a failure; an answer that broke off on its own is.
    record(c, { requestId, route: c.req.path, provider: candidate.provider.id, model: candidate.model, status: ctrl.signal.aborted ? 'stopped' : interrupted ? 'interrupted' : 'ok', latencyMs: Date.now() - started });
  });
}

app.post('/api/ai/chat', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, withAnswerLanguage(ChatRequestSchema));
  if (!body.ok) return body.res;
  const req = body.data;
  const g = await gate(c, req.requestId, req.mode === 'deep' ? 'reasoning' : 'chat', req.mode, req.privateSource || !!req.passages?.length);
  if (!g.ok) return g.res;
  return sseStream(c, req.requestId, g.candidates, applyAnswerLanguage(buildChatMessages(req), req.answerLanguage), g.remaining, tokensForLanguage(req.mode === 'quick' ? 900 : 2200, req.answerLanguage));
});

app.post('/api/ai/code', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, withAnswerLanguage(CodeRequestSchema));
  if (!body.ok) return body.res;
  const req = body.data;
  const g = await gate(c, req.requestId, 'reasoning', 'coding', false);
  if (!g.ok) return g.res;
  return sseStream(c, req.requestId, g.candidates, applyAnswerLanguage(buildCodeMessages(req), req.answerLanguage), g.remaining, tokensForLanguage(2200, req.answerLanguage));
});

const VALIDATORS: Record<string, ZodType> = { notes: AiNotesSchema, quiz: AiQuizSchema, flashcards: AiFlashcardsSchema, mindmap: AiMindMapSchema };

async function handleGenerate(c: Ctx, forcedKind?: 'notes' | 'quiz' | 'flashcards' | 'mindmap') {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return apiError(c, 400, 'invalid_json', 'Request body must be JSON.');
  }
  const input = forcedKind && raw && typeof raw === 'object' ? { ...(raw as Record<string, unknown>), kind: forcedKind } : raw;
  const parsed = withAnswerLanguage(GenerateRequestSchema).safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return apiError(c, 400, 'invalid_request', `Invalid request${first ? `: ${first.path.join('.')} ${first.message}` : ''}`);
  }
  const req = parsed.data;
  // Text from the student's own documents is private whatever the client says (security review 2026-12-10).
  // Long sources (whole documents) go only to Gemini, and only when the student allowed it.
  const long = (req.sourceText?.length ?? 0) > LIMITS.sourceTextChars;
  if (long && !req.allowGemini) {
    return apiError(c, 413, 'source_too_long', `That's more than ${LIMITS.sourceTextChars.toLocaleString('en-IN')} characters. Turn on the long-document reader in Privacy, or pick fewer pages.`);
  }
  // Whole documents start with the stronger model: the light one covered only the first pages in a live test (2026-12-11).
  const g = await gate(c, req.requestId, 'json', long ? 'deep' : 'general', req.privateSource || !!req.sourceText, { allowGemini: req.allowGemini, longContext: long });
  if (!g.ok) return g.res;
  const schema = VALIDATORS[req.kind]!;
  const validate = (text: string) => schema.safeParse(extractJson(text)).success;
  const started = Date.now();
  try {
    const messages = applyAnswerLanguage(buildGenerateMessages(req), req.answerLanguage, { json: true, keepEnglish: req.kind === 'mindmap' ? 'Node "id" values (such as "root") stay short English ids.' : undefined });
    const { result, candidate, attempts } = await completeWithFallback(g.candidates, messages, {
      maxTokens: tokensForLanguage(long ? 12_000 : 3000, req.answerLanguage),
      json: true,
      timeoutMs: intVar(c.env.PROVIDER_TIMEOUT_MS, 30_000) + (long ? 90_000 : 15_000),
      signal: c.req.raw.signal,
      validate,
      temperature: 0.3,
    });
    const data = schema.parse(extractJson(result.text));
    logEvent({ level: 'info', requestId: req.requestId, route: 'generate', kind: req.kind, provider: candidate.provider.id, model: candidate.model, attempts: attempts.length, promptTokens: result.promptTokens, completionTokens: result.completionTokens });
    record(c, { requestId: req.requestId, route: `generate:${req.kind}`, provider: candidate.provider.id, model: candidate.model, status: 'ok', latencyMs: Date.now() - started, inputTokens: result.promptTokens, outputTokens: result.completionTokens });
    return c.json({ kind: req.kind, data, meta: { provider: candidate.provider.name, model: candidate.model, requestId: req.requestId, remainingToday: g.remaining } });
  } catch (e) {
    if (refundable(e, c.req.raw.signal.aborted)) await refund(c, req.requestId);
    record(c, { requestId: req.requestId, route: `generate:${req.kind}`, status: failureStatus(e, c.req.raw.signal.aborted), latencyMs: Date.now() - started });
    if (e instanceof NoProviderError && e.attempts.some((a) => a.status === 422)) {
      return apiError(c, 502, 'invalid_ai_output', 'The AI returned content that failed our quality checks, so we discarded it. This counted as one request. Please try again or rephrase.');
    }
    return providerFailure(c, e);
  }
}

// Big enough for a whole document (LIMITS.longSourceChars, up to 3 bytes per character in UTF-8).
const generateLimit = bodyLimit({ maxSize: LIMITS.longSourceChars * 3 + 16 * 1024, onError: (c) => apiError(c, 413, 'payload_too_large', 'That document is too large to send at once. Pick fewer pages.') });
app.post('/api/ai/generate', requireAuth, generateLimit, (c) => handleGenerate(c));
// Spec aliases: /api/ai/notes, /quiz, /flashcards, /mindmap
for (const kind of ['notes', 'quiz', 'flashcards', 'mindmap'] as const) {
  app.post(`/api/ai/${kind}`, requireAuth, generateLimit, (c) => handleGenerate(c, kind));
}

/**
 * One validated JSON answer from the AI (same pipeline as /generate): gate and quota,
 * fallback only on transient errors or output that fails `accept`, refund on failure.
 */
async function structured<T>(c: Ctx, o: { requestId: string; route: string; schema: ZodType<T>; accept?: (data: T) => boolean; messages: LlmMessage[]; maxTokens: number; privateSource?: boolean; task?: TaskKind; cost?: number; after?: (data: T) => Promise<Record<string, unknown>> }) {
  const g = await gate(c, o.requestId, o.task ?? 'json', 'general', o.privateSource ?? true, { cost: o.cost }); // student drafts and answers are private
  if (!g.ok) return g.res;
  const check = (text: string) => {
    const r = o.schema.safeParse(extractJson(text));
    return r.success && (!o.accept || o.accept(r.data));
  };
  const started = Date.now();
  try {
    const { result, candidate, attempts } = await completeWithFallback(g.candidates, o.messages, {
      maxTokens: o.maxTokens,
      json: true,
      timeoutMs: intVar(c.env.PROVIDER_TIMEOUT_MS, 30_000) + 15_000,
      signal: c.req.raw.signal,
      validate: check,
      temperature: 0.2,
      // The free vision model has a small per-minute token limit shared by everyone; a wait of up
      // to 20 s (the app waits 120 s) turns most "busy" answers into a slower success.
      maxWaitSec: o.task === 'vision' ? 20 : 0,
    });
    const data = o.schema.parse(extractJson(result.text));
    logEvent({ level: 'info', requestId: o.requestId, route: o.route, provider: candidate.provider.id, model: candidate.model, attempts: attempts.length, promptTokens: result.promptTokens, completionTokens: result.completionTokens });
    record(c, { requestId: o.requestId, route: o.route, provider: candidate.provider.id, model: candidate.model, status: 'ok', latencyMs: Date.now() - started, inputTokens: result.promptTokens, outputTokens: result.completionTokens });
    // Extra non-AI lookups (e.g. the Visualizer's videos and 3D models) never fail the request.
    const extra = o.after ? await o.after(data).catch(() => ({})) : {};
    return c.json({ data, ...extra, meta: { provider: candidate.provider.name, model: candidate.model, requestId: o.requestId, remainingToday: g.remaining } });
  } catch (e) {
    if (refundable(e, c.req.raw.signal.aborted)) await refund(c, o.requestId, o.cost ?? 1);
    record(c, { requestId: o.requestId, route: o.route, status: failureStatus(e, c.req.raw.signal.aborted), latencyMs: Date.now() - started });
    if (e instanceof NoProviderError && e.attempts.some((a) => a.status === 422)) {
      return apiError(c, 502, 'invalid_ai_output', 'The AI returned content that failed our quality checks, so we discarded it. This counted as one request. Please try again.');
    }
    return providerFailure(c, e);
  }
}

const assignmentLimit = bodyLimit({ maxSize: 128 * 1024, onError: (c) => apiError(c, 413, 'payload_too_large', 'Request is too large.') });

/** Assignment guide: a plan (outline + research plan) or marking-scheme feedback on a draft. Never writes the assignment. */
app.post('/api/ai/assignment', requireAuth, assignmentLimit, async (c) => {
  const body = await parseBody(c, withAnswerLanguage(AssignmentRequestSchema));
  if (!body.ok) return body.res;
  const req = body.data;
  const language = (messages: LlmMessage[]) =>
    applyAnswerLanguage(messages, req.answerLanguage, { json: true, keepEnglish: 'Criterion "id" values stay exactly as given, and any "evidence" quote is copied exactly from the draft in its own language.' });
  if (req.action === 'plan') {
    return structured(c, { requestId: req.requestId, route: 'assignment_plan', schema: AiAssignmentPlanSchema, messages: language(buildAssignmentMessages(req)), maxTokens: tokensForLanguage(2500, req.answerLanguage) });
  }
  const ids = new Set(req.rubric.map((r) => r.id));
  const max = new Map(req.rubric.map((r) => [r.id, r.maxMarks]));
  return structured(c, {
    requestId: req.requestId,
    route: 'assignment_feedback',
    schema: AiRubricFeedbackSchema,
    // Every criterion must be marked, with no unknown ids and no marks above the maximum.
    accept: (d) => d.criteria.every((x) => ids.has(x.id) && x.marks <= (max.get(x.id) ?? 0)) && ids.size === new Set(d.criteria.map((x) => x.id)).size,
    messages: language(buildAssignmentMessages(req)),
    maxTokens: tokensForLanguage(3000, req.answerLanguage),
  });
});

/**
 * Mock interview (Placement Prep): the next interviewer question, or the final practice scorecard.
 * The app holds the transcript and decides when the interview ends; the server checks each turn
 * (topic chosen, one follow-up at a time, no extra or repeated questions) and the scorecard
 * (every main question and competency once). Answers can be personal (HR questions), so only
 * providers approved for private material are used.
 */
app.post('/api/ai/interview', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, MockInterviewRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  const messages = buildMockInterviewMessages(req);
  if (req.phase === 'report') {
    return structured(c, {
      requestId: req.requestId,
      route: 'interview_report',
      schema: AiInterviewReportSchema,
      accept: (r) => acceptInterviewReport(r, req.questionCount),
      messages,
      maxTokens: 2500,
      privateSource: true,
    });
  }
  return structured(c, {
    requestId: req.requestId,
    route: 'interview_turn',
    schema: AiInterviewTurnSchema,
    accept: (t) => acceptInterviewTurn(t, req),
    messages,
    maxTokens: 500,
    privateSource: true,
  });
});

/**
 * Past-paper analyser: the questions in one exam paper, each with a topic and the printed marks.
 * The app checks every question against the paper text and does all the counting. Papers come
 * from the student's own documents, so only providers approved for private material are used.
 */
app.post('/api/ai/paper', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, PaperExtractRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  return structured(c, {
    requestId: req.requestId,
    route: 'paper_extract',
    schema: AiPaperSchema,
    messages: buildPaperExtractMessages(req),
    maxTokens: 4000,
    privateSource: true,
  });
});

/**
 * Resume review (Placement Prep): scores, rewrites of weak lines and top fixes. A resume is
 * personal, so only providers approved for private material are used; the app removes contact
 * details before sending and the prompt builder removes them again.
 */
app.post('/api/ai/resume', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, ResumeReviewRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  return structured(c, {
    requestId: req.requestId,
    route: 'resume_review',
    schema: AiResumeReviewSchema,
    accept: acceptResumeReview,
    messages: buildResumeReviewMessages(req),
    maxTokens: 2500,
    privateSource: true,
  });
});

/** Written-answer practice: mark one answer against key points (or examiner-style points). */
app.post('/api/ai/written', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, WrittenMarkRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  return structured(c, {
    requestId: req.requestId,
    route: 'written_mark',
    schema: AiWrittenMarkSchema,
    accept: (d) => d.points.every((p) => p.marks <= p.maxMarks),
    messages: buildWrittenMarkMessages(req),
    maxTokens: 2000,
  });
});

/**
 * Research search: real works from Crossref and OpenAlex. Counts against a separate daily search
 * allowance (not AI quota), refunded if both indexes fail. Only the search words leave the server.
 */
app.post('/api/research/search', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, ResearchSearchRequestSchema);
  if (!body.ok) return body.res;
  const { requestId, query, fromYear } = body.data;
  const user = c.get('user');
  const limit = researchLimit(c.env, user.isGuest);
  const quota = researchQuota(c.env);
  const day = quotaDay();
  const q = await quota.consume(user.key, requestId, day, limit);
  if (q.reason === 'duplicate') return apiError(c, 409, 'duplicate_request', 'This request was already sent. Please try again.');
  if (!q.allowed) {
    const retry = Math.ceil((new Date(nextResetIso()).getTime() - Date.now()) / 1000);
    return apiError(c, 429, 'research_limit', `You’ve used your ${limit} research searches for today. They reset at 05:30 IST. Your saved research still works.`, { retryAfterSeconds: retry });
  }
  const r = await searchScholarly(c.env, query, fromYear, c.req.raw.signal);
  if (!Object.values(r.indexes).includes('ok')) {
    await quota.refund(user.key, requestId, day).catch(() => undefined);
    logEvent({ level: 'warn', requestId, route: 'research_search', errors: r.errors });
    return apiError(c, 502, 'research_unavailable', 'The research indexes (Crossref and OpenAlex) didn’t answer. Please try again in a minute.');
  }
  logEvent({ level: 'info', requestId, route: 'research_search', results: r.sources.length, indexes: r.indexes });
  const res: ResearchSearchResponse = { sources: r.sources, indexes: r.indexes, remainingToday: Math.max(0, limit - q.used) };
  return c.json(res);
});

/**
 * Search by meaning: turns passages of a student's own document (or one question) into compact
 * vectors with a small open embedding model on Workers AI. Nothing is stored or logged here; the
 * vectors go back to the device. Separate daily allowance, per student and for the whole service,
 * kept well inside the free Workers AI allocation.
 */
const CF_EMBED_MODEL = '@cf/baai/bge-small-en-v1.5';
const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: ';
app.post('/api/documents/embed', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, EmbedRequestSchema);
  if (!body.ok) return body.res;
  const { requestId, kind, texts } = body.data;
  if (!c.env.AI) return apiError(c, 503, 'embed_unavailable', 'Search by meaning is not switched on for this server. Keyword search still works.');
  const user = c.get('user');
  const limit = user.isGuest ? intVar(c.env.DAILY_GUEST_EMBED_LIMIT, 30) : intVar(c.env.DAILY_EMBED_LIMIT, 150);
  const globalLimit = intVar(c.env.DAILY_GLOBAL_EMBED_LIMIT, 250);
  const quota = researchQuota(c.env);
  const day = quotaDay();
  const retry = () => Math.ceil((new Date(nextResetIso()).getTime() - Date.now()) / 1000);
  const q = await quota.consume(`emb:${user.key}`, requestId, day, limit);
  if (q.reason === 'duplicate') return apiError(c, 409, 'duplicate_request', 'This request was already sent. Please try again.');
  if (!q.allowed) return apiError(c, 429, 'embed_limit', 'You’ve used today’s allowance for search by meaning. It resets at 05:30 IST. Keyword search still works.', { retryAfterSeconds: retry() });
  const g = await quota.consume('emb:all', requestId, day, globalLimit);
  if (!g.allowed) {
    await quota.refund(`emb:${user.key}`, requestId, day).catch(() => undefined);
    return apiError(c, 429, 'embed_busy', 'Search by meaning has reached today’s shared free allowance. It resets at 05:30 IST. Keyword search still works.', { retryAfterSeconds: retry() });
  }
  const refund = async () => {
    await quota.refund(`emb:${user.key}`, requestId, day).catch(() => undefined);
    await quota.refund('emb:all', requestId, day).catch(() => undefined);
  };
  let vectors: string[] | null = null;
  let localOnly = false;
  try {
    const out = (await c.env.AI.run(CF_EMBED_MODEL, { text: kind === 'query' ? texts.map((t) => QUERY_PREFIX + t) : texts, pooling: 'cls' })) as { data?: unknown };
    const data = Array.isArray(out?.data) ? (out.data as unknown[]) : [];
    const packed = data.map((v) => (Array.isArray(v) && v.length === EMBED_LIMITS.dims ? quantize(v as number[]) : null));
    if (packed.length === texts.length && packed.every((v) => v)) vectors = packed.map((v) => encodeVector(v!));
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    // A local development server has no embedding model; only the deployed API does.
    localOnly = /run remotely/i.test(message);
    logEvent({ level: 'warn', requestId, route: 'embed', error: message.slice(0, 160) });
  }
  if (!vectors) {
    await refund();
    if (localOnly) return apiError(c, 503, 'embed_unavailable', 'Search by meaning is not switched on for this server. Keyword search still works.');
    return apiError(c, 502, 'embed_failed', 'Search by meaning is not answering right now. Keyword search still works; try again later.');
  }
  logEvent({ level: 'info', requestId, route: 'embed', kind, count: texts.length });
  const res: EmbedResponse = { model: EMBED_MODEL, dims: EMBED_LIMITS.dims, vectors, remainingToday: Math.max(0, limit - q.used) };
  return c.json(res);
});

/** Research summary: AI reads only the chosen sources' metadata and abstracts and must cite them by label. */
app.post('/api/ai/research', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, ResearchSynthesisRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  const labels = new Set(req.sources.map((s) => s.label));
  if (labels.size !== req.sources.length) return apiError(c, 400, 'invalid_request', 'Invalid request: source labels must be unique.');
  return structured(c, {
    requestId: req.requestId,
    route: 'research_summary',
    schema: AiResearchSynthesisSchema,
    // Every cited label must be one we sent; at least one point must be grounded in a source.
    accept: (d) => d.points.every((p) => p.sources.every((l) => labels.has(l))) && d.points.some((p) => p.kind === 'source' && p.sources.length > 0),
    messages: buildResearchMessages(req),
    maxTokens: 2500,
    privateSource: false, // published abstracts and a study question, not a private document
  });
});

const doubtLimit = bodyLimit({ maxSize: Math.ceil((DOUBT_LIMITS.imageBytes * 4) / 3) + 8 * 1024, onError: (c) => apiError(c, 413, 'image_too_large', 'That photo is too large. Try again; the app shrinks photos before sending.') });

/** Image doubt: a photo of a question → the question as text and a worked solution or one hint. The photo is not stored. */
app.post('/api/ai/doubt', requireAuth, doubtLimit, async (c) => {
  const body = await parseBody(c, withAnswerLanguage(DoubtRequestSchema));
  if (!body.ok) return body.res;
  const req = body.data;
  if (req.image !== undefined) {
    const img = checkImageDataUrl(req.image);
    if (!img.ok) {
      if (img.reason === 'size') return apiError(c, 413, 'image_too_large', 'That photo is too large.');
      return apiError(c, 415, 'unsupported_image', 'Please send a JPEG, PNG or WebP photo.');
    }
  }
  return structured(c, {
    requestId: req.requestId,
    route: 'doubt',
    schema: AiDoubtSchema,
    accept: (d) => acceptDoubt(d, req.mode),
    messages: applyAnswerLanguage(buildDoubtMessages(req), req.answerLanguage, { json: true, keepEnglish: '"question" is copied exactly as written in the photo, never translated.' }),
    // Groq counts max_tokens against the vision model's 8,000 tokens a minute; replies use 300-700,
    // so a hint followed by a full solution fits in one minute.
    maxTokens: req.mode === 'hint' ? 1000 : 2000,
    privateSource: true,
    // A follow-up on a question already read from the photo needs no vision model.
    task: req.image === undefined ? 'reasoning' : 'vision',
  });
});

/**
 * Page scan: a photo of one page → its text, so photographed or scanned material becomes a
 * document with page numbers. One page per request keeps each call within the vision model's
 * limits and lets the app show progress. The photo is not stored or logged.
 */
app.post('/api/ai/page-scan', requireAuth, doubtLimit, async (c) => {
  const body = await parseBody(c, PageScanRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  const img = checkImageDataUrl(req.image);
  if (!img.ok) {
    if (img.reason === 'size') return apiError(c, 413, 'image_too_large', 'That photo is too large.');
    return apiError(c, 415, 'unsupported_image', 'Please send a JPEG, PNG or WebP photo.');
  }
  return structured(c, {
    requestId: req.requestId,
    route: 'page-scan',
    schema: AiPageTextSchema,
    accept: acceptPageText,
    messages: buildPageScanMessages(req),
    // A dense printed page measured about 650 tokens of text; Groq counts max_tokens against the vision model's per-minute limit, so keep it modest.
    maxTokens: 2000,
    privateSource: true,
    task: 'vision',
  });
});

/**
 * Speech to text for a spoken tutor question (purpose=voice, ≤ 3 MB) or a lecture recording
 * (purpose=lecture, ≤ 24 MB). Raw audio bytes in the body; the format is read from the bytes.
 * Uses a separate daily allowance in audio seconds. The audio is not stored or logged.
 * The size limit is applied while the body streams in, so a voice upload stops at 3 MB.
 */
const lectureAudioLimit = bodyLimit({ maxSize: AUDIO_LIMITS.lectureBytes + 1024, onError: (c) => apiError(c, 413, 'audio_too_large', 'That recording is too large (over 24 MB). Split it into shorter parts.') });
const voiceAudioLimit = bodyLimit({ maxSize: AUDIO_LIMITS.voiceBytes, onError: (c) => apiError(c, 413, 'audio_too_large', 'Spoken questions can be up to about a minute.') });
app.post(
  '/api/ai/transcribe',
  requireAuth,
  (c, next) => (c.req.query('purpose') === 'lecture' ? lectureAudioLimit : voiceAudioLimit)(c, next),
  async (c) => {
    const purpose = c.req.query('purpose');
    const requestId = c.req.query('requestId') ?? '';
    const language = c.req.query('language');
    if (purpose !== 'voice' && purpose !== 'lecture') return apiError(c, 400, 'invalid_request', 'Invalid request: purpose must be voice or lecture.');
    if (!/^[A-Za-z0-9-]{8,64}$/.test(requestId)) return apiError(c, 400, 'invalid_request', 'Invalid request: missing request id.');
    if (language !== undefined && !/^[a-z]{2}$/.test(language)) return apiError(c, 400, 'invalid_request', 'Invalid request: language must be a two-letter code.');
    const audio = new Uint8Array(await c.req.arrayBuffer());
    if (audio.length < AUDIO_LIMITS.minBytes) return apiError(c, 400, 'empty_audio', 'The recording is empty. Hold the button a little longer and speak.');
    if (purpose === 'voice' && audio.length > AUDIO_LIMITS.voiceBytes) return apiError(c, 413, 'audio_too_large', 'Spoken questions can be up to about a minute.');
    const format = sniffAudio(audio.subarray(0, 16));
    if (!format) return apiError(c, 415, 'unsupported_audio', 'Please use an audio file (m4a, mp3, wav, ogg, webm or flac).');
    if (!sttProvider(c.env)) return apiError(c, 503, 'ai_not_configured', 'Speech to text is not set up on this server yet. You can type instead.');
    // The real length from the file's own headers (null when it doesn't say), checked before sending.
    const headerSeconds = audioDurationSec(audio, format);
    if (purpose === 'voice' && headerSeconds !== null && headerSeconds > AUDIO_LIMITS.voiceSeconds) return apiError(c, 413, 'audio_too_long', 'Spoken questions can be up to about a minute.');

    const user = c.get('user');
    const limits = audioLimits(c.env, user.isGuest);
    const day = quotaDay();
    const quota = audioQuota(c.env);
    // The provider bills at least 10 seconds per request; the rest of today's time is held until settled.
    const q = await quota.consume(user.key, requestId, day, 10, limits.user, limits.global);
    if (q.reason === 'duplicate') return apiError(c, 409, 'duplicate_request', 'This request was already sent. Please try again.');
    if (!q.allowed) {
      const retry = Math.ceil((new Date(nextResetIso()).getTime() - Date.now()) / 1000);
      return apiError(
        c,
        429,
        'audio_limit',
        q.reason === 'global_limit'
          ? 'Learnivo has used today’s shared free speech-to-text time. You can type instead; it resets at 05:30 IST.'
          : `You’ve used your ${Math.round(limits.user / 60)} free minutes of speech to text for today. It resets at 05:30 IST; you can type instead.`,
        { retryAfterSeconds: retry },
      );
    }
    // Everything left today was reserved above; a recording longer than that is refused before it uses shared time.
    if (headerSeconds !== null && Math.ceil(headerSeconds) > (q.reserved ?? 0)) {
      await quota.refund(user.key, requestId, day).catch(() => undefined);
      const left = Math.floor((q.reserved ?? 0) / 60);
      return apiError(c, 413, 'audio_too_long', `This recording is ${Math.ceil(headerSeconds / 60)} min long, but you have ${left} min of speech to text left today. Split it into shorter parts or try after 05:30 IST.`);
    }
    let r: Awaited<ReturnType<typeof transcribe>>;
    try {
      r = await transcribe(c.env, audio, format, { ...(language ? { language } : {}), signal: c.req.raw.signal, timeoutMs: purpose === 'voice' ? 30_000 : 150_000 });
    } catch (e) {
      const status = e instanceof SttError ? e.status : 502;
      // A cancel after upload still used the speech service (see refundable).
      if (status !== 499) await quota.refund(user.key, requestId, day).catch(() => undefined);
      logEvent({ level: 'warn', requestId, route: 'transcribe', purpose, status, bytes: audio.length, format });
      if (status === 499) return apiError(c, 400, 'cancelled', 'Cancelled.');
      if (status === 429) return apiError(c, 429, 'providers_busy', 'The free speech-to-text service is busy. Please try again in a minute.', { retryAfterSeconds: 60 });
      if (status === 413) return apiError(c, 413, 'audio_too_large', 'That recording is too large for the speech-to-text service.');
      if (status === 400) return apiError(c, 422, 'unreadable_audio', 'The speech-to-text service could not read this recording. Try another file or record again.');
      return apiError(c, 503, 'providers_unavailable', 'Speech to text is temporarily unavailable. Your time was not counted. Please try again.');
    }
    // The transcript exists now: a failure to record the real length must not throw it away.
    const seconds = Math.max(10, Math.ceil(r.durationSec));
    try {
      await quota.settle(user.key, requestId, day, seconds);
    } catch (e) {
      logEvent({ level: 'warn', requestId, route: 'transcribe', msg: 'audio settle failed', error: String(e).slice(0, 120) });
    }
    logEvent({ level: 'info', requestId, route: 'transcribe', purpose, model: r.model, seconds, bytes: audio.length, format });
    const res: TranscribeResponse = {
      text: r.text.slice(0, 200_000),
      durationSec: Math.round(r.durationSec * 10) / 10,
      language: r.language,
      segments: r.segments,
      remainingSeconds: Math.max(0, limits.user - (q.used - (q.reserved ?? 10) + seconds)),
    };
    return c.json(res);
  },
);

/**
 * Visualizer (ADR-272): a structured visual explanation. Wikipedia extracts are fetched first and given
 * to the AI as untrusted reference text; videos and 3D models are looked up after, from the AI's search
 * words. Every link in the response comes from those searches, never from the AI.
 */
app.post('/api/ai/visualize', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, withAnswerLanguage(VisualizeRequestSchema));
  if (!body.ok) return body.res;
  const req = body.data;
  const sources = await wikipediaSources(req.topic, c.req.raw.signal);
  return structured(c, {
    requestId: req.requestId,
    route: 'visualize',
    cost: VISUALIZE_COST,
    schema: AiVisualSchema,
    messages: applyAnswerLanguage(buildVisualizeMessages(req, sources), req.answerLanguage, { json: true, keepEnglish: '"modelQuery" and "videoQuery" stay in English: they are search words.' }),
    maxTokens: tokensForLanguage(3500, req.answerLanguage),
    privateSource: false, // a topic the student typed, not their documents
    // extras: false — the app shows the explanation at once and asks for videos and 3D models separately.
    after: async (data) => ({
      research: { sources, ...(req.extras ? await visualExtras(req.topic, data.videoQuery, data.modelQuery, c.req.raw.signal) : { videos: [], models: [], videoSearches: [] }) },
    }),
  });
});

/**
 * Visualizer lookups that use no AI (ADR-283): Wikipedia summaries shown while the explanation is
 * written, and videos and 3D models fetched after it appears. Bounded by a daily lookup allowance.
 */
async function lookupAllowed(c: Ctx, requestId: string) {
  const user = c.get('user');
  const q = await researchQuota(c.env).consume(`viz:${user.key}`, requestId, quotaDay(), intVar(c.env.DAILY_VISUAL_LOOKUPS, 300));
  return q.allowed ? null : apiError(c, 429, 'lookup_limit', 'You’ve used today’s Visualizer lookups. They reset at 05:30 IST.');
}

app.post('/api/visualize/sources', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, VisualSourcesRequestSchema);
  if (!body.ok) return body.res;
  const denied = await lookupAllowed(c, body.data.requestId);
  if (denied) return denied;
  return c.json({ sources: await wikipediaSources(body.data.topic, c.req.raw.signal) });
});

app.post('/api/visualize/extras', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, VisualExtrasRequestSchema);
  if (!body.ok) return body.res;
  const denied = await lookupAllowed(c, body.data.requestId);
  if (denied) return denied;
  const { topic, videoQuery, modelQuery } = body.data;
  return c.json(await visualExtras(topic, videoQuery, modelQuery, c.req.raw.signal));
});

/**
 * Visualizer number check (ADR-390): a second AI recomputes the worked examples and number-bearing
 * steps of an explanation already on screen. One request from the daily allowance; the app applies
 * the corrections and marks each item.
 */
app.post('/api/ai/visualize/check', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, VisualCheckRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  const ids = new Set(req.items.map((x) => x.id));
  return structured(c, {
    requestId: req.requestId,
    route: 'visualize_check',
    task: 'reasoning',
    schema: AiVisualCheckSchema,
    // An answer that skips items is retried with the next model.
    accept: (d) => [...ids].every((id) => d.checks.some((x) => x.id === id)),
    messages: buildVisualCheckMessages(req),
    maxTokens: 2000,
    privateSource: false, // the AI's own explanation of a topic the student typed
  });
});

/** Presentation draft: titles, bullets and speaker notes the student edits; the .pptx is built on the device. */
app.post('/api/ai/presentation', requireAuth, jsonLimit, async (c) => {
  const body = await parseBody(c, PresentationRequestSchema);
  if (!body.ok) return body.res;
  const req = body.data;
  return structured(c, {
    requestId: req.requestId,
    route: 'presentation',
    schema: AiPresentationSchema,
    // Close to the requested size: a deck with far fewer slides than asked is retried.
    accept: (d) => d.slides.length >= Math.max(3, req.slideCount - 2),
    messages: buildPresentationMessages(req),
    maxTokens: 3500,
    privateSource: !!req.sourceText,
  });
});

app.post(
  '/api/documents/extract',
  requireAuth,
  bodyLimit({ maxSize: LIMITS.pdfBytes, onError: (c) => apiError(c, 413, 'file_too_large', `PDFs must be under ${LIMITS.pdfBytes / 1024 / 1024} MB.`) }),
  async (c) => {
    const type = c.req.header('Content-Type') ?? '';
    if (!type.startsWith('application/pdf')) return apiError(c, 415, 'unsupported_type', 'Only PDF files are supported here. For other formats, paste the text instead.');
    // Reading a PDF is heavy work for the server: a daily allowance per student (security review 2026-12-10).
    const user = c.get('user');
    const q = await researchQuota(c.env).consume(`pdf:${user.key}`, crypto.randomUUID(), quotaDay(), intVar(c.env.DAILY_PDF_LIMIT, 30));
    if (!q.allowed) {
      return apiError(c, 429, 'pdf_limit', 'You’ve read today’s allowance of PDFs on the server. It resets at 05:30 IST. You can paste the text instead.', { retryAfterSeconds: Math.ceil((new Date(nextResetIso()).getTime() - Date.now()) / 1000) });
    }
    const buf = new Uint8Array(await c.req.arrayBuffer());
    try {
      const result = await extractPdfPages(buf);
      logEvent({ level: 'info', requestId: c.get('requestId'), route: 'extract', pages: result.pageCount, scanned: result.scanned });
      // Stateless: the server does not store the document.
      return c.json(result);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'unreadable';
      return apiError(c, 422, 'unreadable_pdf', msg.startsWith('Not a PDF') || msg.startsWith('Too many') ? msg : 'This PDF could not be read. It may be encrypted or damaged.');
    }
  },
);

/**
 * Permanently delete the signed-in user's cloud account. Deleting the auth user
 * cascades to profiles, sync_records and usage rows (see supabase/migrations).
 * Guests have no cloud account; local data is cleared on the device.
 */
app.post('/api/account/delete', requireAuth, async (c) => {
  const user = c.get('user');
  if (user.isGuest || !user.userId) return apiError(c, 403, 'not_signed_in', 'Only signed-in accounts can be deleted here. Local data is deleted on your device.');
  const url = c.env.SUPABASE_URL;
  const key = c.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return apiError(c, 503, 'account_service_unavailable', 'Account deletion is not configured on this server. Please contact support.');
  const res = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(user.userId)}`, {
    method: 'DELETE',
    headers: supabaseServiceHeaders(key),
  });
  if (!res.ok && res.status !== 404) {
    logEvent({ level: 'error', requestId: c.get('requestId'), route: 'account_delete', status: res.status });
    return apiError(c, 502, 'account_delete_failed', 'Your account could not be deleted right now. Please try again later.');
  }
  logEvent({ level: 'info', requestId: c.get('requestId'), route: 'account_delete', ok: true });
  return c.json({ deleted: true });
});


