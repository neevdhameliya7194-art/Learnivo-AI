import { LIMITS } from '@learnivo/shared';
import { documentSpan } from '@/services/documents';
import { coverageText, enableLongReader, longReaderAllowed, longReaderOn, sourceLimit } from '@/services/longReader';
import { sourceFor } from '@/services/generate';
import type { ChunkRec } from '@/types/models';
import { getState } from '@/stores/db';

const T0 = '2026-12-11T00:00:00.000Z';
function book(pages: number, charsPerPage: number): Record<string, ChunkRec> {
  const out: Record<string, ChunkRec> = {};
  for (let p = 1; p <= pages; p++) {
    const id = `c${p}`;
    out[id] = { id, documentId: 'doc1', page: p, index: 0, text: `Page ${p}. ` + 'x'.repeat(charsPerPage - 9), createdAt: T0, updatedAt: T0, version: 1, deletedAt: null } as unknown as ChunkRec;
  }
  return out;
}

describe('long-document reader', () => {
  afterEach(() => getState().setSettings({ geminiForDocs: false }));

  it('is off by default and keeps the normal limit', () => {
    expect(longReaderOn()).toBe(false);
    expect(sourceLimit()).toBe(LIMITS.sourceTextChars);
    getState().setSettings({ geminiForDocs: true });
    expect(sourceLimit()).toBe(LIMITS.longSourceChars);
  });

  it('says which pages a request reads when a long document is cut off', () => {
    const chunks = book(100, 2000); // ~200k characters
    const short = documentSpan('doc1', undefined, LIMITS.sourceTextChars, chunks);
    expect(short.truncated).toBe(true);
    expect(short.fromPage).toBe(1);
    expect(short.pagesUsed).toBeLessThan(15);
    expect(short.pagesWanted).toBe(100);
    expect(coverageText(short)).toMatch(/^Reads pages 1–\d+ only \(\d+ of 100 pages\)/);

    const full = documentSpan('doc1', undefined, LIMITS.longSourceChars, chunks);
    expect(full.truncated).toBe(false);
    expect(full.pagesUsed).toBe(100);
    expect(full.text).toContain('[p.100]');
    expect(coverageText(full)).toBe('Reads all 100 pages.');
  });

  it('reads only the chosen pages', () => {
    const span = documentSpan('doc1', [40, 41, 42], LIMITS.sourceTextChars, book(100, 2000));
    expect([span.fromPage, span.toPage, span.pagesUsed, span.truncated]).toEqual([40, 42, 3, false]);
    expect(span.text.startsWith('[p.40]')).toBe(true);
  });

  it('notes when pasted text is longer than one request can carry', () => {
    const long = 'a'.repeat(30_000);
    const r = sourceFor({ topic: 'x', kinds: ['notes'], sourceText: long }, LIMITS.sourceTextChars);
    expect(r.text).toHaveLength(LIMITS.sourceTextChars);
    expect(r.note).toMatch(/first 24,000 of 30,000 characters/);
    expect(sourceFor({ topic: 'x', kinds: ['notes'], sourceText: long }, LIMITS.longSourceChars).note).toBeNull();
  });
});

describe('long-document reader for school students', () => {
  afterEach(() => { getState().setSettings({ geminiForDocs: false }); getState().setProfile({ stage: 'college' }); });
  it('is never used for Class 8–12, even if it was on before switching to School', async () => {
    getState().setSettings({ geminiForDocs: true });
    getState().setProfile({ stage: 'school', grade: '10' });
    expect(longReaderAllowed()).toBe(false);
    expect(longReaderOn()).toBe(false);
    expect(sourceLimit()).toBe(LIMITS.sourceTextChars);
    await expect(enableLongReader()).resolves.toBe(false);
  });
  it('stays available to college and exam-prep students', () => {
    getState().setProfile({ stage: 'college' });
    getState().setSettings({ geminiForDocs: true });
    expect(longReaderOn()).toBe(true);
  });
});
