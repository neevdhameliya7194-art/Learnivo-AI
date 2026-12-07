import { describe, expect, it } from 'vitest';
import { acceptPageText, AiPageTextSchema, cleanPageText, hasReadablePage, PAGE_SCAN_LIMITS, PageScanRequestSchema, scanSummary, scannedDocumentPages, type ScannedPage } from '../src';

const pg = (page: number, status: ScannedPage['status'], text = '', handwritten = false): ScannedPage => ({ page, status, text, unclear: [], handwritten });

describe('page scan', () => {
  it('cleans model text: code fence, invisible characters, form feeds, blank lines and length', () => {
    expect(cleanPageText('```markdown\n# Title\n\n\n\nBody​  \n```')).toBe('# Title\n\nBody');
    expect(cleanPageText('a\fb\r\nc')).toBe('ab\nc');
    expect(cleanPageText('x'.repeat(PAGE_SCAN_LIMITS.pageChars + 50))).toHaveLength(PAGE_SCAN_LIMITS.pageChars);
  });

  it('accepts readable pages only with real text, and honest unreadable ones', () => {
    const p = (o: object) => AiPageTextSchema.parse(o);
    expect(acceptPageText(p({ legible: true, text: 'Ohm law' }))).toBe(true);
    expect(acceptPageText(p({ legible: true, text: ' \n ' }))).toBe(false);
    expect(acceptPageText(p({ legible: false, text: '', unclear: ['blurred'] }))).toBe(true);
    expect(p({ legible: true, text: 'x' }).unclear).toEqual([]);
  });

  it('limits requests to page numbers within the document size', () => {
    const base = { requestId: 'scan-12345', image: `data:image/png;base64,${'A'.repeat(60)}` };
    expect(PageScanRequestSchema.safeParse({ ...base, page: 1 }).success).toBe(true);
    expect(PageScanRequestSchema.safeParse({ ...base, page: PAGE_SCAN_LIMITS.maxPages + 1 }).success).toBe(false);
  });

  it('keeps page numbers, leaves unreadable pages empty and summarises honestly', () => {
    const pages = [pg(2, 'unreadable'), pg(1, 'read', 'One', true), pg(3, 'failed'), pg(4, 'read', 'Four')];
    expect(scannedDocumentPages(pages)).toEqual([{ page: 1, text: 'One' }, { page: 2, text: '' }, { page: 3, text: '' }, { page: 4, text: 'Four' }]);
    expect(hasReadablePage(pages)).toBe(true);
    expect(hasReadablePage([pg(1, 'unreadable')])).toBe(false);
    expect(scanSummary(pages)).toBe('2 of 4 pages read · 1 handwritten · 1 unreadable · 1 not read');
    expect(scanSummary([pg(1, 'read', 'x')])).toBe('1 of 1 page read');
  });
});
