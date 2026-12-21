import { describe, expect, it } from 'vitest';
import { NCERT_BOOKS, NCERT_REFS, ncertLinks } from '../src/pyqStudy';
import { PYQ_CHAPTERS, pyqChapter } from '../src/pyqSyllabus';

describe('NCERT study links', () => {
  it('only points at chapters that exist in the checked NCERT books', () => {
    for (const [id, refs] of Object.entries(NCERT_REFS)) {
      expect(pyqChapter(id), id).toBeDefined();
      for (const [code, n] of refs) {
        const b = NCERT_BOOKS.find((x) => x.code === code);
        expect(b, `${id} ${code}`).toBeDefined();
        expect(n, `${id} ${code}${n}`).toBeGreaterThanOrEqual(1);
        expect(n, `${id} ${code}${n}`).toBeLessThanOrEqual(b!.count);
      }
    }
  });

  it("links to NCERT's own chapter PDF and numbers Part II chapters after Part I", () => {
    expect(ncertLinks('p-solids')[0]).toMatchObject({ url: 'https://ncert.nic.in/textbook/pdf/keph201.pdf', chapterNumber: 8, cls: 11 });
    expect(ncertLinks('c-halo')[0]).toMatchObject({ url: 'https://ncert.nic.in/textbook/pdf/lech201.pdf', chapterNumber: 6 });
    expect(ncertLinks('b-biodiversity')[0]!.url).toBe('https://ncert.nic.in/textbook/pdf/lebo113.pdf');
  });

  it('gives every current NEET biology chapter an NCERT chapter, and none for chapters outside NCERT', () => {
    for (const c of PYQ_CHAPTERS.filter((x) => (x.subject === 'zoology' || x.subject === 'botany') && x.exams.includes('neet'))) expect(ncertLinks(c.id).length, c.id).toBeGreaterThan(0);
    expect(ncertLinks('p-exp')).toEqual([]);
    expect(ncertLinks('nope')).toEqual([]);
  });
});
