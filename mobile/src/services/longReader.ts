/**
 * Long-document reader (opt-in, default off).
 *
 * The default AI for private material (Groq) reads about 24,000 characters (roughly 8–10 textbook
 * pages) per request. Google Gemini's free tier can read a whole document at once, but Google may
 * use what is sent to improve its products, people may review it, and it is for people aged 18 or
 * over. So Gemini only ever sees a student's documents or pasted text after the student turns this on.
 */
import { LIMITS, stageOf } from '@learnivo/shared';
import { confirm } from '@/components/ui/feedback';
import { getState } from '@/stores/db';

export const LONG_READER_DISCLOSURE =
  'Google Gemini’s free tier will read your documents and pasted text when they’re too long for the default AI, and when the default AI is busy. Google may use what you send to improve its products, and people may review it. Only for people aged 18 or over. Don’t use it for personal or confidential documents. You can turn it off at any time in Privacy.';

/**
 * Not offered to school students (Class 8–12): Gemini's free tier is for people 18 and over, so a
 * school profile never sends anything to Gemini, even if it was turned on before the switch.
 */
export function longReaderAllowed(): boolean {
  return stageOf(getState().profile) !== 'school';
}

export function longReaderOn(): boolean {
  return longReaderAllowed() && getState().settings.geminiForDocs === true;
}

/** Characters one request may carry for this student. */
export function sourceLimit(on = longReaderOn()): number {
  return on ? LIMITS.longSourceChars : LIMITS.sourceTextChars;
}

/** Asks for consent, then turns the reader on. Returns whether it is on. */
export async function enableLongReader(): Promise<boolean> {
  if (!longReaderAllowed()) return false;
  const ok = await confirm('Use Google Gemini for long documents?', LONG_READER_DISCLOSURE, 'I’m 18+, turn it on');
  if (ok) getState().setSettings({ geminiForDocs: true });
  return ok;
}

export function disableLongReader(): void {
  getState().setSettings({ geminiForDocs: false });
}

/** Plain-language description of which pages a request will read, e.g. "Reads pages 1–9 of 180". */
export function coverageText(span: { fromPage: number; toPage: number; pagesWanted: number; pagesUsed: number; truncated: boolean }): string {
  if (!span.pagesUsed) return 'No readable text on these pages.';
  const range = span.fromPage === span.toPage ? `page ${span.fromPage}` : `pages ${span.fromPage}–${span.toPage}`;
  return span.truncated ? `Reads ${range} only (${span.pagesUsed} of ${span.pagesWanted} pages); the rest doesn’t fit in one request.` : `Reads all ${span.pagesWanted === 1 ? '1 page' : `${span.pagesWanted} pages`}.`;
}
