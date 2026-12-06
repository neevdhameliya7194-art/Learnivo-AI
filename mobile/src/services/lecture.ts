/**
 * Lecture to notes: a recording made with permission, or an audio file, becomes a timestamped
 * transcript (Groq Whisper through the Learnivo API), then notes, cards or a quiz per part.
 * The audio is never stored; only the text is saved. Transcripts open offline.
 */
import { transcriptParts, timestampedText, type TranscribeResponse } from '@learnivo/shared';
import { getState } from '@/stores/db';
import type { LectureRec, Note } from '@/types/models';
import { exportTextFile, safeFileName } from '@/utils/exportFile';
import { generateArtifacts, type ArtifactKind, type ArtifactResult } from './generate';
import { logSession } from './learning';
import { transcribeAudio } from './speech';

export class LectureError extends Error {}

/** Turns audio into a saved lecture transcript. The student must have confirmed permission. */
export async function createLecture(
  input: { bytes: Uint8Array; title: string; subjectId?: string | null; source: 'recording' | 'file'; fileName?: string | null; consent: boolean },
  signal?: AbortSignal,
): Promise<LectureRec> {
  if (!input.consent) throw new LectureError('Please confirm you have permission to record or use this lecture.');
  const res: TranscribeResponse = await transcribeAudio(input.bytes, 'lecture', signal);
  if (!res.segments.length && !res.text.trim()) throw new LectureError('No speech was found in this recording.');
  const segments = res.segments.length ? res.segments : [{ start: 0, end: res.durationSec, text: res.text.trim() }];
  const lec = getState().create('lectures', {
    title: input.title.trim() || `Lecture ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
    subjectId: input.subjectId ?? null,
    source: input.source,
    fileName: input.fileName ?? null,
    durationSec: res.durationSec,
    language: res.language,
    segments,
    consent: true,
    provider: 'Groq Whisper',
    outputs: [],
  });
  logSession('lecture', Math.max(1, Math.round(res.durationSec / 60)));
  return lec;
}

export function lectureParts(l: LectureRec) {
  return transcriptParts(l.segments);
}

/** Makes study material from one part of the transcript (AI when available, honest offline extract otherwise). */
export async function makeFromLecture(id: string, part: number, kinds: ArtifactKind[], signal?: AbortSignal): Promise<ArtifactResult[]> {
  const s = getState();
  const l = s.data.lectures[id];
  if (!l) throw new Error('Lecture not found');
  const parts = lectureParts(l);
  const p = parts[part];
  if (!p) throw new Error('That part of the lecture was not found');
  const topic = parts.length > 1 ? `${l.title} (part ${part + 1})` : l.title;
  const results = await generateArtifacts({ topic, subjectId: l.subjectId ?? null, sourceText: p.text, kinds }, signal);
  const made = results.filter((r) => r.id && (r.status === 'ai' || r.status === 'offline')).map((r) => ({ part, kind: r.kind, id: r.id!, status: r.status as 'ai' | 'offline' }));
  if (made.length) getState().update('lectures', id, { outputs: [...(getState().data.lectures[id]?.outputs ?? []), ...made] });
  return results;
}

export function renameLecture(id: string, title: string) {
  getState().update('lectures', id, { title: title.slice(0, 120) });
}

/** The transcript as a note the student can edit (no AI). */
export function saveTranscriptAsNote(id: string): Note {
  const s = getState();
  const l = s.data.lectures[id];
  if (!l) throw new Error('Lecture not found');
  const body = `# ${l.title}\n\n_Transcript (speech to text by ${l.provider}; may contain mistakes)._\n\n${timestampedText(l.segments)}\n`;
  return s.create('notes', { title: `${l.title} (transcript)`, body, subjectId: l.subjectId ?? null, topicName: l.title, origin: 'import' });
}

export async function exportTranscript(id: string): Promise<string> {
  const l = getState().data.lectures[id];
  if (!l) throw new Error('Lecture not found');
  const name = safeFileName(`${l.title}-transcript`, 'txt');
  await exportTextFile(name, `${l.title}\n\n${timestampedText(l.segments)}\n`, 'text/plain');
  return name;
}
