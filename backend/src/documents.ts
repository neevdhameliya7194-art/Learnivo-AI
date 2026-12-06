/**
 * Bounded PDF text extraction using unpdf (a serverless build of Mozilla PDF.js).
 * Preserves page numbers. Detects image-only (scanned) PDFs honestly instead of
 * pretending text exists. No OCR at MVP.
 */
import { extractText, getDocumentProxy } from 'unpdf';

export const MAX_PAGES = 600;

export interface ExtractResult {
  pageCount: number;
  pages: { page: number; text: string }[];
  scanned: boolean;
  totalChars: number;
}

export async function extractPdfPages(bytes: Uint8Array): Promise<ExtractResult> {
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  if (header !== '%PDF-') throw new Error('Not a PDF file.');
  const pdf = await getDocumentProxy(bytes);
  if (pdf.numPages > MAX_PAGES) throw new Error(`Too many pages (${pdf.numPages}). The limit is ${MAX_PAGES}; split the PDF into chapters.`);
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const pages = (text as string[]).map((t, i) => ({ page: i + 1, text: t.replace(/\u0000/g, '').trim() }));
  const totalChars = pages.reduce((s, p) => s + p.text.length, 0);
  const scanned = totalPages > 0 && totalChars / totalPages < 25;
  return { pageCount: totalPages, pages, scanned, totalChars };
}
