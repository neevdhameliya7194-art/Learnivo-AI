import type { ResearchSource } from '@learnivo/shared';
import { ApiError } from '@/services/api';
import { createResearch, referenceList, researchMarkdown, saveResearchAsNote, searchResearch, summariseResearch, toggleSource } from '@/services/research';
import { getState } from '@/stores/db';
import { freshStore, restart } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const src = (n: number, over: Partial<ResearchSource> = {}): ResearchSource => ({
  id: `doi:10.1/p${n}`,
  title: `Paper ${n} on page replacement`,
  authors: [`Asha Rao${n}`, 'Vikram Shah'],
  year: 2010 + n,
  venue: 'Journal of Systems',
  type: 'journal-article',
  doi: `10.1/p${n}`,
  url: `https://doi.org/10.1/p${n}`,
  openAccessUrl: null,
  abstract: `Abstract ${n}.`,
  citedBy: n,
  foundIn: ['Crossref'],
  ...over,
});
const found = (sources: ResearchSource[]) => ({ sources, indexes: { OpenAlex: 'ok', Crossref: 'ok' }, remainingToday: 39 });

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
});

describe('research', () => {
  it('turns the question into search words and sends only those', async () => {
    const r = createResearch({ question: 'How do LRU and CLOCK page replacement compare?', fromYear: 2015 });
    expect(r.query).toBe('lru clock page replacement');
    api.postJson.mockResolvedValue(found([src(1), src(2)]));
    const res = await searchResearch(r.id);
    expect(res.count).toBe(2);
    const [path, body] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/research/search');
    expect(Object.keys(body).sort()).toEqual(['fromYear', 'query', 'requestId']);
    expect(body).toMatchObject({ query: 'lru clock page replacement', fromYear: 2015 });
    expect(getState().data.research[r.id]!.sources).toHaveLength(2);
  });

  it('keeps chosen sources when searching again', async () => {
    const r = createResearch({ question: 'Page replacement algorithms in operating systems' });
    api.postJson.mockResolvedValueOnce(found([src(1), src(2)]));
    await searchResearch(r.id);
    toggleSource(r.id, 'doi:10.1/p2');
    api.postJson.mockResolvedValueOnce(found([src(3), src(2)]));
    await searchResearch(r.id, { query: 'clock algorithm' });
    const saved = getState().data.research[r.id]!;
    expect(saved.query).toBe('clock algorithm');
    expect(saved.sources.map((s) => s.id)).toEqual(['doi:10.1/p2', 'doi:10.1/p3']);
    expect(saved.selected).toEqual(['doi:10.1/p2']);
  });

  it('limits the number of chosen sources', async () => {
    const r = createResearch({ question: 'Page replacement algorithms in operating systems' });
    api.postJson.mockResolvedValue(found(Array.from({ length: 10 }, (_, i) => src(i))));
    await searchResearch(r.id);
    for (let i = 0; i < 8; i++) expect(toggleSource(r.id, `doi:10.1/p${i}`).ok).toBe(true);
    expect(toggleSource(r.id, 'doi:10.1/p8')).toMatchObject({ ok: false, message: expect.stringMatching(/at most 8/) });
    expect(toggleSource(r.id, 'doi:10.1/p0').ok).toBe(true); // un-choosing always works
  });

  it('explains that searching needs internet, and keeps saved research', async () => {
    const r = createResearch({ question: 'Page replacement algorithms in operating systems' });
    api.postJson.mockResolvedValueOnce(found([src(1)]));
    await searchResearch(r.id);
    api.postJson.mockRejectedValueOnce(new ApiError('Can’t reach the Learnivo server.', 'network_error', 0));
    await expect(searchResearch(r.id)).rejects.toThrow(/needs an internet connection/);
    expect(getState().data.research[r.id]!.sources).toHaveLength(1);
  });

  it('summarises only the chosen sources, maps labels back and removes invented citations', async () => {
    const r = createResearch({ question: 'Which page replacement algorithm works best?' });
    api.postJson.mockResolvedValueOnce(found([src(1), src(2), src(3)]));
    await searchResearch(r.id);
    toggleSource(r.id, 'doi:10.1/p3');
    toggleSource(r.id, 'doi:10.1/p1');
    api.postJson.mockResolvedValueOnce({
      data: {
        points: [
          { text: 'Paper 3 finds X.', sources: ['S1'], kind: 'source' },
          { text: 'Unsupported claim.', sources: ['S5'], kind: 'source' },
        ],
        gaps: ['No benchmarks on SSDs'],
        nextSearches: ['clock pro'],
      },
      meta: { provider: 'Groq' },
    });
    const res = await summariseResearch(r.id);
    expect(res).toMatchObject({ provider: 'Groq', droppedLabels: 1 });
    expect(res.xp).toBeGreaterThan(0);
    const body = api.postJson.mock.calls[1]![1];
    expect(body.sources.map((s: { label: string; title: string }) => `${s.label}:${s.title}`)).toEqual(['S1:Paper 3 on page replacement', 'S2:Paper 1 on page replacement']);
    const sm = getState().data.research[r.id]!.summary!;
    expect(sm.points[0]).toEqual({ text: 'Paper 3 finds X.', sourceIds: ['doi:10.1/p3'], kind: 'source' });
    expect(sm.points[1]!.kind).toBe('inference');
    // Asking again the same day gives no more XP.
    api.postJson.mockResolvedValueOnce({ data: { points: [{ text: 'Paper 3 finds X.', sources: ['S1'], kind: 'source' }], gaps: [], nextSearches: [] }, meta: { provider: 'Groq' } });
    expect((await summariseResearch(r.id)).xp).toBe(0);
  });

  it('refuses to summarise with nothing chosen', async () => {
    const r = createResearch({ question: 'Which page replacement algorithm works best?' });
    await expect(summariseResearch(r.id)).rejects.toThrow(/Choose at least one source/);
    expect(api.postJson).not.toHaveBeenCalled();
  });

  it('formats references in citation order (IEEE) or alphabetically (APA), and saves a note', async () => {
    const r = createResearch({ question: 'Which page replacement algorithm works best?' });
    api.postJson.mockResolvedValueOnce(found([src(1, { authors: ['Zoya Verma'] }), src(2, { authors: ['Arjun Mehta'] })]));
    await searchResearch(r.id);
    toggleSource(r.id, 'doi:10.1/p1');
    toggleSource(r.id, 'doi:10.1/p2');
    const rec = getState().data.research[r.id]!;
    expect(referenceList(rec, 'ieee')[0]).toMatch(/^\[1\] Z\. Verma, “Paper 1/);
    expect(referenceList(rec, 'apa')[0]).toMatch(/^Mehta, A\. \(2012\)/);
    expect(researchMarkdown(rec)).toMatch(/## References \(IEEE\)[\s\S]*\[2\] A\. Mehta/);
    const note = saveResearchAsNote(r.id);
    expect(note.origin).toBe('manual'); // no AI guide yet
    expect(note.body).toContain('Read each paper before citing it');
  });

  it('keeps research after a restart (readable offline)', async () => {
    const r = createResearch({ question: 'Which page replacement algorithm works best?' });
    api.postJson.mockResolvedValueOnce(found([src(1)]));
    await searchResearch(r.id);
    toggleSource(r.id, 'doi:10.1/p1');
    await restart();
    expect(getState().data.research[r.id]!.selected).toEqual(['doi:10.1/p1']);
  });
});
