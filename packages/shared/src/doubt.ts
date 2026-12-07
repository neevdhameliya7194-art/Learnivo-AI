/**
 * Image doubt scanner (the product spec §2, V1.1): a photo of a question → the question as text and a
 * worked solution (or one hint in guided mode).
 *
 * The photo is compressed on the device, sent once to an approved vision model and never stored.
 * The AI reply is validated here: it must say whether the photo was readable, give the question it
 * read (so the student can check it), and in hint mode must not reveal the final answer.
 */
import { z } from 'zod';

export const DOUBT_LIMITS = {
  /** Decoded image bytes accepted by the API (the app sends far less after compression). */
  imageBytes: 4 * 1024 * 1024,
  /** Longest side the app resizes photos to before sending. */
  maxSide: 1600,
  noteChars: 500,
  questionChars: 3_000,
  stepChars: 2_000,
  maxSteps: 12,
} as const;

export type DoubtMode = 'solve' | 'hint';
export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Decodes the first bytes of a base64 string (enough to check a file signature). */
export function base64Head(b64: string, bytes = 12): number[] {
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of b64) {
    if (ch === '=') break;
    const v = B64.indexOf(ch);
    if (v < 0) return [];
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
      if (out.length >= bytes) break;
    }
  }
  return out;
}

/** Size in bytes of the data a base64 string encodes. */
export function base64Bytes(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

/** Reads the real file type from its first bytes (not from the declared type). */
export function sniffImage(head: number[]): ImageMime | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => head[i + k] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

export type ImageCheck = { ok: true; mime: ImageMime; bytes: number } | { ok: false; reason: 'format' | 'type' | 'size' | 'empty' };

/** Checks a `data:image/…;base64,…` URL: allowed type, matching file signature, size limit. */
export function checkImageDataUrl(dataUrl: string, maxBytes: number = DOUBT_LIMITS.imageBytes): ImageCheck {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) return { ok: false, reason: 'format' };
  const declared = m[1] as ImageMime;
  const b64 = m[2]!;
  const bytes = base64Bytes(b64);
  if (bytes < 32) return { ok: false, reason: 'empty' };
  if (bytes > maxBytes) return { ok: false, reason: 'size' };
  const real = sniffImage(base64Head(b64));
  if (!real || real !== declared) return { ok: false, reason: 'type' };
  return { ok: true, mime: real, bytes };
}

export const DoubtRequestSchema = z
  .object({
    requestId: z.string().min(8).max(64),
    /** The photo as a data URL; checked with checkImageDataUrl on the server. */
    image: z.string().min(40).max(Math.ceil((DOUBT_LIMITS.imageBytes * 4) / 3) + 64).optional(),
    /**
     * Instead of a photo: the question as already read from it (follow-ups such as the full solution
     * after a hint). Solved by a text model, so the photo is not sent or read a second time.
     */
    question: z.string().trim().min(3).max(DOUBT_LIMITS.questionChars).optional(),
    mode: z.enum(['solve', 'hint']),
    /** What the student is stuck on, or which part of the page to solve. */
    note: z.string().max(DOUBT_LIMITS.noteChars).optional(),
  })
  .refine((r) => (r.image === undefined) !== (r.question === undefined), { message: 'Send either a photo or the question text, not both.' });
export type DoubtRequest = z.infer<typeof DoubtRequestSchema>;

export const AiDoubtSchema = z.object({
  /** False when the photo can't be read well enough to solve (blurred, cut off, not a question). */
  legible: z.boolean(),
  /** The question exactly as read from the photo (Markdown; math in LaTeX). */
  question: z.string().max(DOUBT_LIMITS.questionChars),
  topic: z.string().max(120).optional().default(''),
  steps: z
    .array(z.object({ title: z.string().max(120).optional().default(''), text: z.string().min(1).max(DOUBT_LIMITS.stepChars) }))
    .max(DOUBT_LIMITS.maxSteps),
  finalAnswer: z.string().max(1_000).optional().default(''),
  confidence: z.enum(['high', 'medium', 'low']),
  /** Parts of the photo the model could not read or was unsure about. */
  unclear: z.array(z.string().max(300)).max(6).optional().default([]),
  /** Ways the student can check the answer themselves. */
  checks: z.array(z.string().max(300)).max(5).optional().default([]),
});
export type AiDoubt = z.infer<typeof AiDoubtSchema>;

/** Server-side acceptance rules on top of the schema. */
export function acceptDoubt(d: AiDoubt, mode: DoubtMode): boolean {
  // An unreadable photo must not come with a made-up solution.
  if (!d.legible) return d.steps.length === 0 && !d.finalAnswer.trim();
  if (d.question.trim().length < 3 || d.steps.length === 0) return false;
  if (mode === 'hint') return d.steps.length <= 2 && !d.finalAnswer.trim();
  return true;
}

/** The scanned doubt as Markdown, for saving to notes. */
export function doubtMarkdown(d: { question: string; topic?: string; steps: { title?: string; text: string }[]; finalAnswer?: string; checks?: string[]; mode: DoubtMode; provider?: string | null }): string {
  const lines = [`# ${d.topic?.trim() || 'Scanned question'}`, '', '## Question (as read from the photo)', '', d.question.trim(), ''];
  if (d.steps.length) {
    lines.push(d.mode === 'hint' ? '## Hint' : '## Worked solution', '');
    d.steps.forEach((s, i) => lines.push(`**${s.title?.trim() || `Step ${i + 1}`}**`, '', s.text.trim(), ''));
  }
  if (d.finalAnswer?.trim()) lines.push('## Answer', '', d.finalAnswer.trim(), '');
  if (d.checks?.length) lines.push('## Check it yourself', '', ...d.checks.map((c) => `- ${c}`), '');
  lines.push(`_AI solution${d.provider ? ` by ${d.provider}` : ''}, from a photo: check each step._`, '');
  return lines.join('\n');
}
