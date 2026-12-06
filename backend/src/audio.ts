/**
 * Speech to text (voice tutor questions and lecture recordings).
 *
 * The audio arrives as raw bytes, its real format is read from the first bytes, and it is sent
 * once to Groq's Whisper endpoint (the provider approved for private material). Nothing is stored
 * or logged except the length in seconds, which counts against a separate daily audio allowance:
 * the free speech-to-text quota is shared by everyone and measured in audio time.
 */
import { AUDIO_MIME, cleanSegments, type AudioFormat, type TranscriptSegment } from '@learnivo/shared';
import type { Env } from './env';
import { intVar, supabaseServiceHeaders } from './env';
import { loadProviders } from './ai/providers';

export const DEFAULT_STT_MODEL = 'whisper-large-v3-turbo';

export function sttProvider(env: Env) {
  return loadProviders(env).find((p) => p.id === 'groq' && p.enabled && p.apiKey && p.policy.privateDocsAllowed) ?? null;
}

export class SttError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function transcribe(
  env: Env,
  audio: Uint8Array,
  format: AudioFormat,
  opts: { language?: string; signal?: AbortSignal; timeoutMs?: number },
): Promise<{ text: string; durationSec: number; language: string | null; segments: TranscriptSegment[]; model: string }> {
  const p = sttProvider(env);
  if (!p) throw new SttError('no speech provider', 503);
  const model = env.GROQ_STT_MODEL?.trim() || DEFAULT_STT_MODEL;
  const form = new FormData();
  form.append('file', new Blob([audio], { type: AUDIO_MIME[format] }), `audio.${format}`);
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  if (opts.language) form.append('language', opts.language);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 120_000);
  const onAbort = () => ctrl.abort();
  opts.signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(`${p.baseUrl}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${p.apiKey}` }, body: form, signal: ctrl.signal });
    if (!res.ok) throw new SttError(`stt HTTP ${res.status}`, res.status);
    const j = (await res.json()) as { text?: unknown; duration?: unknown; language?: unknown; segments?: unknown };
    const segments = cleanSegments(j.segments);
    const text = typeof j.text === 'string' ? j.text.replace(/\s+/g, ' ').trim() : segments.map((s) => s.text).join(' ');
    const duration = Number(j.duration);
    return {
      text,
      durationSec: Number.isFinite(duration) && duration >= 0 ? duration : (segments.at(-1)?.end ?? 0),
      language: typeof j.language === 'string' ? j.language : null,
      segments,
      model,
    };
  } catch (e) {
    if (e instanceof SttError) throw e;
    throw new SttError(opts.signal?.aborted ? 'cancelled' : 'stt network/timeout', opts.signal?.aborted ? 499 : 504);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

// ---------- Daily audio allowance (seconds) ----------

export interface AudioQuota {
  /** Reserves what the student has left (at least `minReserve`) until the real length is settled. */
  consume(userKey: string, requestId: string, day: string, minReserve: number, userLimit: number, globalLimit: number): Promise<{ allowed: boolean; used: number; reason?: string; reserved?: number }>;
  settle(userKey: string, requestId: string, day: string, seconds: number): Promise<void>;
  refund(userKey: string, requestId: string, day: string): Promise<void>;
}

class MemoryAudioQuota implements AudioQuota {
  private rows = new Map<string, number>(); // `${day}|${user}|${request}` → seconds
  private sum(day: string, user?: string) {
    let t = 0;
    for (const [k, v] of this.rows) {
      const [d, u] = k.split('|');
      if (d === day && (!user || u === user)) t += v;
    }
    return t;
  }
  async consume(userKey: string, requestId: string, day: string, minReserve: number, userLimit: number, globalLimit: number) {
    const key = `${day}|${userKey}|${requestId}`;
    const used = this.sum(day, userKey);
    const all = this.sum(day);
    if (this.rows.has(key)) return { allowed: false, used, reason: 'duplicate' };
    if (used >= userLimit) return { allowed: false, used, reason: 'user_limit' };
    if (all >= globalLimit) return { allowed: false, used, reason: 'global_limit' };
    const reserved = Math.max(Math.min(userLimit - used, globalLimit - all), Math.max(0, minReserve));
    this.rows.set(key, reserved);
    return { allowed: true, used: used + reserved, reserved };
  }
  async settle(userKey: string, requestId: string, day: string, seconds: number) {
    const key = `${day}|${userKey}|${requestId}`;
    if (this.rows.has(key)) this.rows.set(key, Math.max(0, seconds));
  }
  async refund(userKey: string, requestId: string, day: string) {
    this.rows.delete(`${day}|${userKey}|${requestId}`);
  }
}

class SupabaseAudioQuota implements AudioQuota {
  constructor(
    private url: string,
    private key: string,
  ) {}
  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const res = await fetch(`${this.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...supabaseServiceHeaders(this.key), 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!res.ok) throw new Error(`audio quota rpc ${fn} failed: ${res.status}`);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }
  consume(userKey: string, requestId: string, day: string, minReserve: number, userLimit: number, globalLimit: number) {
    return this.rpc<{ allowed: boolean; used: number; reason?: string; reserved?: number }>('consume_audio_quota', { p_user_key: userKey, p_request_id: requestId, p_day: day, p_reserve: minReserve, p_user_limit: userLimit, p_global_limit: globalLimit });
  }
  async settle(userKey: string, requestId: string, day: string, seconds: number) {
    await this.rpc('settle_audio_quota', { p_user_key: userKey, p_request_id: requestId, p_day: day, p_seconds: seconds });
  }
  async refund(userKey: string, requestId: string, day: string) {
    await this.rpc('refund_audio_quota', { p_user_key: userKey, p_request_id: requestId, p_day: day });
  }
}

const memory = new MemoryAudioQuota();

export function audioQuota(env: Env): AudioQuota {
  return env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY ? new SupabaseAudioQuota(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY) : memory;
}

/** Seconds of audio per day: 30 min signed in, 5 min guests, 6 h for everyone together (the free tier allows 8 h). */
export function audioLimits(env: Env, isGuest: boolean) {
  return {
    user: isGuest ? intVar(env.DAILY_GUEST_AUDIO_SECONDS, 300) : intVar(env.DAILY_AUDIO_SECONDS, 1800),
    global: intVar(env.DAILY_GLOBAL_AUDIO_SECONDS, 21_600),
  };
}
