/**
 * Image doubt scanner: photo of a question → the question as the AI read it, plus a worked
 * solution or a single hint.
 *
 * The photo is picked or taken only when the student taps a button (camera permission is asked
 * at that moment), shrunk on the device to at most 1600 px as JPEG, sent once to the Learnivo API
 * (which forwards it only to an AI provider approved for private material) and never saved.
 * What is saved: the question text the AI read and its answer, labelled as AI.
 */
import { type AiDoubt, DOUBT_LIMITS, type DoubtMode, type DoubtRequest, doubtMarkdown } from '@learnivo/shared';
import { getState } from '@/stores/db';
import type { DoubtRec, Note } from '@/types/models';
import { uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { logSession } from './learning';

export interface PreparedImage {
  /** `data:image/jpeg;base64,…`, kept in memory only. */
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
}

export class DoubtError extends Error {}

/** Opens the camera or the photo library. Returns null if the student cancels. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<{ uri: string; width: number; height: number } | null> {
  const ImagePicker = await import('expo-image-picker');
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new DoubtError(
        perm.canAskAgain ? 'Camera permission is needed to take a photo. You can choose a photo from your gallery instead.' : 'Camera access is turned off for Learnivo. Turn it on in your phone settings, or choose a photo from your gallery.',
      );
    }
  }
  const opts = { mediaTypes: ['images' as const], quality: 1, allowsEditing: source === 'camera', exif: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/** Shrinks the photo so the longest side is at most 1600 px and re-encodes it as JPEG (also drops location data). */
export async function preparePhoto(photo: { uri: string; width: number; height: number }): Promise<PreparedImage> {
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const scale = Math.min(1, DOUBT_LIMITS.maxSide / Math.max(photo.width || 1, photo.height || 1));
  const ctx = ImageManipulator.manipulate(photo.uri);
  if (scale < 1) ctx.resize(photo.width >= photo.height ? { width: Math.round(photo.width * scale) } : { height: Math.round(photo.height * scale) });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  if (!out.base64) throw new DoubtError('Could not read that photo. Please try another one.');
  const bytes = Math.floor((out.base64.length * 3) / 4);
  if (bytes > DOUBT_LIMITS.imageBytes) throw new DoubtError('That photo is too large even after shrinking. Try a closer, simpler photo.');
  return { dataUrl: `data:image/jpeg;base64,${out.base64}`, width: out.width, height: out.height, bytes };
}

/**
 * Sends the photo for a solution or hint (one AI request) and saves the text result. A follow-up
 * on a question already read from a photo sends that question's text instead of the photo: it
 * works after a restart and doesn't use the small shared allowance of the photo-reading model.
 */
export async function solveDoubt(input: ({ image: PreparedImage } | { question: string }) & { mode: DoubtMode; note?: string; subjectId?: string | null }, signal?: AbortSignal): Promise<DoubtRec> {
  const note = input.note?.trim().slice(0, DOUBT_LIMITS.noteChars) || undefined;
  const source = 'image' in input ? { image: input.image.dataUrl } : { question: input.question.slice(0, DOUBT_LIMITS.questionChars) };
  const req: DoubtRequest = { requestId: uuid(), ...source, mode: input.mode, ...(note ? { note } : {}) };
  let res: { data: AiDoubt; meta: { provider: string } };
  try {
    res = await postJson<{ data: AiDoubt; meta: { provider: string } }>('/api/ai/doubt', req, signal, 120_000);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') throw new ApiError('Reading a photo needs an internet connection. Your saved doubts are still here.', e.code, e.status);
    if (e instanceof ApiError && e.code === 'no_private_provider') throw new ApiError('No AI service approved for private photos is set up on this server, so the photo was not sent.', e.code, e.status);
    throw e;
  }
  const d = res.data;
  const rec = getState().create('doubts', {
    mode: input.mode,
    legible: d.legible,
    question: d.question,
    topic: d.topic,
    steps: d.steps.map((s) => ({ title: s.title, text: s.text })),
    finalAnswer: d.finalAnswer,
    confidence: d.confidence,
    unclear: d.unclear,
    checks: d.checks,
    note: note ?? null,
    subjectId: input.subjectId ?? null,
    provider: res.meta.provider,
  });
  if (d.legible) logSession('doubt', 3);
  return rec;
}

export function markDoubtWrong(id: string, wrong = true) {
  getState().update('doubts', id, { reportedWrong: wrong });
}

export function saveDoubtAsNote(id: string): Note {
  const s = getState();
  const d = s.data.doubts[id];
  if (!d) throw new Error('Doubt not found');
  return s.create('notes', {
    title: d.topic?.trim() || 'Scanned question',
    body: doubtMarkdown(d),
    subjectId: d.subjectId ?? null,
    topicName: d.topic || null,
    origin: 'ai',
    provider: d.provider ?? null,
  });
}

/** A short question for the tutor, so the student can follow up in chat. */
export function tutorPrompt(d: DoubtRec): string {
  const q = d.question.trim().slice(0, 1200);
  return d.mode === 'hint' ? `I'm working on this question and got a hint. Help me with the next step, one hint at a time:\n\n${q}` : `Explain this solution step by step and check my understanding:\n\n${q}`;
}

// The last few photos stay in memory only (never on disk), so a hint can become a full solution
// without retaking the photo. They are gone when the app closes.
const recentPhotos = new Map<string, PreparedImage>();

export function rememberPhoto(doubtId: string, photo: PreparedImage) {
  recentPhotos.set(doubtId, photo);
  while (recentPhotos.size > 3) recentPhotos.delete(recentPhotos.keys().next().value!);
}

export function photoFor(doubtId: string): PreparedImage | undefined {
  return recentPhotos.get(doubtId);
}

export function forgetPhotos() {
  recentPhotos.clear();
}
