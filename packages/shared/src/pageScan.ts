/**
 * Scan pages into a document: photos of printed or handwritten pages → text per page, read by a
 * vision model (one photo per request), saved as an ordinary document with page numbers so
 * tutor answers, notes, quizzes and flashcards can cite it.
 *
 * The text is AI-read, so it is labelled as such and the student is told to check it against
 * the page. Pages the model could not read are kept as empty pages with the reason, never guessed.
 */
import { z } from 'zod';
import { DOUBT_LIMITS } from './doubt';

export const PAGE_SCAN_LIMITS = {
  /** Pages in one scanned document (each page is one AI request against the daily allowance). */
  maxPages: 20,
  /** Characters of text kept per page. */
  pageChars: 8_000,
  /** Decoded bytes per photo, as for doubts. */
  imageBytes: DOUBT_LIMITS.imageBytes,
  titleChars: 120,
} as const;

export const PageScanRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  /** The page photo as a data URL; checked with checkImageDataUrl on the server. */
  image: z.string().min(40).max(Math.ceil((PAGE_SCAN_LIMITS.imageBytes * 4) / 3) + 64),
  /** 1-based page number in the document, only used in the prompt. */
  page: z.number().int().min(1).max(PAGE_SCAN_LIMITS.maxPages),
});
export type PageScanRequest = z.infer<typeof PageScanRequestSchema>;

export const AiPageTextSchema = z.object({
  /** False when the photo is not a readable page of text (blurred, dark, cut off, not a page). */
  legible: z.boolean(),
  /** The page's text in reading order, as Markdown; math in LaTeX. */
  text: z.string().max(PAGE_SCAN_LIMITS.pageChars * 2),
  /** Parts that could not be read or were uncertain. */
  unclear: z.array(z.string().max(300)).max(8).optional().default([]),
  /** Whether the page was mostly handwriting (handwriting is read less reliably). */
  handwritten: z.boolean().optional().default(false),
});
export type AiPageText = z.infer<typeof AiPageTextSchema>;

/** A readable page must have some real text; an unreadable one must say why. */
export function acceptPageText(p: AiPageText): boolean {
  if (p.legible) return cleanPageText(p.text).replace(/\s+/g, '').length >= 3;
  return true;
}

/**
 * Tidies the model's text: drops a wrapping code fence, invisible characters and runs of blank
 * lines, and caps the length. Form feeds are removed because they split pages on import.
 */
export function cleanPageText(text: string): string {
  let t = text.replace(/\r\n?/g, '\n').trim();
  const fence = /^```(?:markdown|md|text)?\n([\s\S]*?)\n```$/i.exec(t);
  if (fence) t = fence[1]!.trim();
  return t
    .replace(/[\f\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .slice(0, PAGE_SCAN_LIMITS.pageChars)
    .trim();
}

export type ScannedPageStatus = 'read' | 'unreadable' | 'failed';

export interface ScannedPage {
  page: number;
  status: ScannedPageStatus;
  text: string;
  unclear: string[];
  handwritten: boolean;
  /** Why the page has no text (unreadable photo, or the request failed). */
  reason?: string;
}

/** Pages that will become the document: text pages keep their number; others become empty pages. */
export function scannedDocumentPages(pages: readonly ScannedPage[]): { page: number; text: string }[] {
  return [...pages].sort((a, b) => a.page - b.page).map((p) => ({ page: p.page, text: p.status === 'read' ? p.text : '' }));
}

/** True when at least one page has text, so the document is worth saving. */
export function hasReadablePage(pages: readonly ScannedPage[]): boolean {
  return pages.some((p) => p.status === 'read' && p.text.trim().length > 0);
}

/** Short summary for the student, e.g. "5 of 6 pages read · 1 handwritten · 1 unreadable". */
export function scanSummary(pages: readonly ScannedPage[]): string {
  const read = pages.filter((p) => p.status === 'read').length;
  const hand = pages.filter((p) => p.status === 'read' && p.handwritten).length;
  const bad = pages.filter((p) => p.status === 'unreadable').length;
  const failed = pages.filter((p) => p.status === 'failed').length;
  return [`${read} of ${pages.length} page${pages.length === 1 ? '' : 's'} read`, hand ? `${hand} handwritten` : '', bad ? `${bad} unreadable` : '', failed ? `${failed} not read` : ''].filter(Boolean).join(' · ');
}
