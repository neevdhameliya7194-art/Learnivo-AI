/**
 * Speech to text for the voice tutor and lecture notes (the product spec §2, V1.2).
 *
 * Audio is recorded only while the student presses record (or picked from a file), sent once to
 * the Learnivo API as raw bytes, transcribed by an approved provider and never stored. These
 * helpers are shared by the API (format checks) and the app (timestamps, paragraphs, splitting a
 * long lecture into parts that fit one notes request).
 */
import { z } from 'zod';

export type AudioPurpose = 'voice' | 'lecture';

export const AUDIO_LIMITS = {
  /** Spoken tutor question. */
  voiceBytes: 3 * 1024 * 1024,
  voiceSeconds: 90,
  /** Groq's free tier accepts files up to 25 MB; stay just under. */
  lectureBytes: 24 * 1024 * 1024,
  /** One recording in the app stops itself after this long. */
  lectureRecordSeconds: 60 * 60,
  /** Characters of transcript per notes request (the notes request limit is 24,000). */
  notesPartChars: 22_000,
  minBytes: 512,
} as const;

export type AudioFormat = 'webm' | 'ogg' | 'm4a' | 'mp3' | 'wav' | 'flac';

const at = (b: ArrayLike<number>, i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Reads the real audio container from the first bytes (never trusts the declared type). */
export function sniffAudio(b: ArrayLike<number>): AudioFormat | null {
  if (at(b, 0, 0x1a, 0x45, 0xdf, 0xa3)) return 'webm';
  if (at(b, 0, ...ascii('OggS'))) return 'ogg';
  if (at(b, 4, ...ascii('ftyp'))) return 'm4a';
  if (at(b, 0, ...ascii('ID3')) || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0)) return 'mp3';
  if (at(b, 0, ...ascii('RIFF')) && at(b, 8, ...ascii('WAVE'))) return 'wav';
  if (at(b, 0, ...ascii('fLaC'))) return 'flac';
  return null;
}

export const AUDIO_MIME: Record<AudioFormat, string> = { webm: 'audio/webm', ogg: 'audio/ogg', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac' };

export interface TranscriptSegment {
  /** Seconds from the start. */
  start: number;
  end: number;
  text: string;
}

export const TranscribeResponseSchema = z.object({
  text: z.string(),
  durationSec: z.number().nonnegative(),
  language: z.string().nullable(),
  segments: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })),
  /** Audio seconds left today for this student. */
  remainingSeconds: z.number(),
});
export type TranscribeResponse = z.infer<typeof TranscribeResponseSchema>;

/** Normalises Whisper's verbose_json: trims text, drops empty or out-of-order segments, rounds times. */
export function cleanSegments(raw: unknown): TranscriptSegment[] {
  if (!Array.isArray(raw)) return [];
  const out: TranscriptSegment[] = [];
  for (const s of raw as { start?: unknown; end?: unknown; text?: unknown }[]) {
    const start = Number(s?.start);
    const end = Number(s?.end);
    const text = typeof s?.text === 'string' ? s.text.replace(/\s+/g, ' ').trim() : '';
    if (!text || !Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;
    const prev = out[out.length - 1];
    if (prev && start < prev.start) continue;
    out.push({ start: Math.round(start * 10) / 10, end: Math.round(end * 10) / 10, text });
  }
  return out;
}

/** 75 → "1:15", 3725 → "1:02:05". */
export function formatTimestamp(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** Groups short Whisper segments into readable paragraphs of about `seconds` each. */
export function paragraphs(segments: TranscriptSegment[], seconds = 45): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  for (const s of segments) {
    const cur = out[out.length - 1];
    if (cur && s.start - cur.start < seconds) {
      cur.text = `${cur.text} ${s.text}`;
      cur.end = s.end;
    } else out.push({ ...s });
  }
  return out;
}

/** Transcript text with a [m:ss] mark at the start of each paragraph. */
export function timestampedText(segments: TranscriptSegment[], seconds = 45): string {
  return paragraphs(segments, seconds)
    .map((p) => `[${formatTimestamp(p.start)}] ${p.text}`)
    .join('\n\n');
}

/**
 * Splits a long transcript into parts that each fit one notes request, at paragraph boundaries,
 * so every part keeps its own time range ("Part 2 · 24:10–47:55").
 */
export function transcriptParts(segments: TranscriptSegment[], maxChars: number = AUDIO_LIMITS.notesPartChars): { start: number; end: number; text: string }[] {
  const parts: { start: number; end: number; text: string }[] = [];
  for (const p of paragraphs(segments)) {
    const line = `[${formatTimestamp(p.start)}] ${p.text}`;
    const cur = parts[parts.length - 1];
    if (cur && cur.text.length + 2 + line.length <= maxChars) {
      cur.text += `\n\n${line}`;
      cur.end = p.end;
    } else if (line.length <= maxChars) parts.push({ start: p.start, end: p.end, text: line });
    else {
      // A single very long paragraph: cut it at sentence ends.
      let rest = line;
      while (rest.length) {
        let cut = rest.length <= maxChars ? rest.length : rest.lastIndexOf('. ', maxChars) + 1 || maxChars;
        if (cut <= 0) cut = maxChars;
        parts.push({ start: p.start, end: p.end, text: rest.slice(0, cut).trim() });
        rest = rest.slice(cut).trim();
      }
    }
  }
  return parts;
}
