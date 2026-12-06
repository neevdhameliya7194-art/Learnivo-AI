import { describe, expect, it } from 'vitest';
import crossref from './fixtures/crossref-works.json';
import openalex from './fixtures/openalex-works.json';
import {
  abstractFromInvertedIndex,
  AiResearchSynthesisSchema,
  formatReference,
  fromCrossref,
  fromOpenAlex,
  inTextCitation,
  mergeSources,
  normalizeDoi,
  queryFromQuestion,
  reconcileSynthesis,
  ResearchSearchRequestSchema,
  safeUrl,
  stripMarkup,
  type ResearchSource,
} from '../src';

const src = (over: Partial<ResearchSource>): ResearchSource => ({
  id: 'doi:10.1/x',
  title: 'A title',
  authors: [],
  year: 2020,
  venue: null,
  type: 'journal-article',
  doi: '10.1/x',
  url: 'https://doi.org/10.1/x',
  openAccessUrl: null,
  abstract: null,
  citedBy: null,
  foundIn: ['Crossref'],
  ...over,
});

describe('normalising real API responses', () => {
  it('reads OpenAlex works, rebuilding the abstract', () => {
    const s = fromOpenAlex(openalex.results[0])!;
    expect(s.title).toBe('A Comparison of Page Replacement Algorithms');
    expect(s.doi).toBe('10.7763/ijet.2011.v3.218');
    expect(s.url).toBe('https://doi.org/10.7763/ijet.2011.v3.218');
    expect(s.year).toBe(2011);
    expect(s.authors[0]).toBe('Amit Chavan');
    expect(s.venue).toBe('International Journal of Engineering and Technology');
    expect(s.abstract).toMatch(/^A virtual memory system needs efficient page replacement algorithms/);
    expect(s.foundIn).toEqual(['OpenAlex']);
  });

  it('reads Crossref works', () => {
    const s = fromCrossref(crossref.message.items[0])!;
    expect(s.id).toBe('doi:10.7763/ijet.2011.v3.218');
    expect(s.authors).toEqual(['Amit S. Chavan', 'Kartik R. Nayak', 'Keval D. Vora', 'Manish D. Purohit', 'Pramila M. Chawan']);
    expect(s.year).toBe(2011);
    expect(s.abstract).toBeNull();
  });

  it('merges the same paper from both indexes, keeping the richer fields', () => {
    const merged = mergeSources([openalex.results.map(fromOpenAlex).filter((x) => !!x), crossref.message.items.map(fromCrossref).filter((x) => !!x)]);
    const same = merged.filter((m) => m.doi === '10.7763/ijet.2011.v3.218');
    expect(same).toHaveLength(1);
    expect(same[0]!.foundIn.sort()).toEqual(['Crossref', 'OpenAlex']);
    expect(same[0]!.authors).toHaveLength(5); // Crossref listed more authors
    expect(same[0]!.abstract).toBeTruthy(); // OpenAlex had the abstract
    expect(merged.length).toBe(3);
  });

  it('falls back to the published date when Crossref has no issued year', () => {
    expect(fromCrossref({ DOI: '10.1000/x', title: ['T'], issued: { 'date-parts': [[null]] }, published: { 'date-parts': [[1994, 6]] } })!.year).toBe(1994);
    expect(fromCrossref({ DOI: '10.1000/x', title: ['T'], issued: { 'date-parts': [[null]] } })!.year).toBeNull();
  });

  it('drops items without a title, and Crossref items without a DOI', () => {
    expect(fromOpenAlex({ display_name: '' })).toBeNull();
    expect(fromCrossref({ title: ['Something'] })).toBeNull();
  });

  it('only keeps http(s) links and upgrades http', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('data:text/html,x')).toBeNull();
    expect(safeUrl('http://example.org/a')).toBe('https://example.org/a');
    expect(fromOpenAlex({ display_name: 'T', primary_location: { landing_page_url: 'javascript:alert(1)' }, open_access: { oa_url: 'ftp://x' } })!.url).toBeNull();
  });

  it('normalises DOIs and strips markup', () => {
    expect(normalizeDoi('https://doi.org/10.1145/170035.170081')).toBe('10.1145/170035.170081');
    expect(normalizeDoi('DOI:10.1000/ABC.')).toBe('10.1000/abc');
    expect(normalizeDoi('not a doi')).toBeNull();
    expect(stripMarkup('<jats:title>Abstract</jats:title><jats:p>Paging &amp; <i>segmentation</i></jats:p>')).toBe('Paging & segmentation');
    expect(abstractFromInvertedIndex({ world: [1], Hello: [0] })).toBe('Hello world');
    expect(abstractFromInvertedIndex(null)).toBeNull();
  });
});

describe('reference formatting', () => {
  const paper = src({ authors: ['Amit S. Chavan', 'Kartik R. Nayak', 'Keval D. Vora'], title: 'A Comparison of Page Replacement Algorithms', venue: 'International Journal of Engineering and Technology', year: 2011, doi: '10.7763/ijet.2011.v3.218' });

  it('IEEE', () => {
    expect(formatReference(paper, 'ieee', 1)).toBe('[1] A. S. Chavan, K. R. Nayak, and K. D. Vora, “A Comparison of Page Replacement Algorithms,” International Journal of Engineering and Technology, 2011. doi: 10.7763/ijet.2011.v3.218.');
    expect(inTextCitation(paper, 'ieee', 3)).toBe('[3]');
  });

  it('APA', () => {
    expect(formatReference(paper, 'apa')).toBe('Chavan, A. S., Nayak, K. R., & Vora, K. D. (2011). A Comparison of Page Replacement Algorithms. International Journal of Engineering and Technology. https://doi.org/10.7763/ijet.2011.v3.218');
    expect(inTextCitation(paper, 'apa', 1)).toBe('(Chavan et al., 2011)');
    expect(inTextCitation({ ...paper, authors: ['Amit Chavan', 'Kartik Nayak'] }, 'apa', 1)).toBe('(Chavan & Nayak, 2011)');
  });

  it('leaves missing fields out instead of inventing them', () => {
    const bare = src({ title: 'Untitled report', year: null, doi: null, url: null });
    expect(formatReference(bare, 'ieee', 2)).toBe('[2] “Untitled report.”');
    expect(formatReference(bare, 'apa')).toBe('Untitled report (n.d.).');
    expect(formatReference(src({ authors: ['A B', 'C D', 'E F', 'G H', 'I J', 'K L', 'M N'] }), 'ieee')).toMatch(/^A\. B et al\., “A title,”/);
  });
});

describe('checking the AI summary', () => {
  it('maps labels to real sources, drops invented ones and downgrades unsupported claims', () => {
    const ai = AiResearchSynthesisSchema.parse({
      points: [
        { text: 'LRU approximates optimal replacement well in practice.', sources: ['S1', 'S1'], kind: 'source' },
        { text: 'A made-up claim.', sources: ['S9'], kind: 'source' },
        { text: 'This suggests workloads matter.', sources: [], kind: 'inference' },
      ],
      gaps: ['No recent benchmarks'],
      nextSearches: ['clock algorithm'],
    });
    const r = reconcileSynthesis(ai, { S1: 'doi:10.1/a', S2: 'doi:10.1/b' });
    expect(r.points[0]).toEqual({ text: 'LRU approximates optimal replacement well in practice.', sourceIds: ['doi:10.1/a'], kind: 'source' });
    expect(r.points[1]!.kind).toBe('inference');
    expect(r.points[1]!.sourceIds).toEqual([]);
    expect(r.points[2]!.kind).toBe('inference');
    expect(r.droppedLabels).toBe(1);
  });

  it('refuses summaries that contain links or DOIs (sources come from metadata only)', () => {
    const withLink = { points: [{ text: 'See https://example.com for more.', sources: ['S1'], kind: 'source' }], gaps: [], nextSearches: [] };
    expect(AiResearchSynthesisSchema.safeParse(withLink).success).toBe(false);
    const withDoi = { points: [{ text: 'As shown in 10.1145/170035.170081 the idea works.', sources: [], kind: 'inference' }], gaps: [], nextSearches: [] };
    expect(AiResearchSynthesisSchema.safeParse(withDoi).success).toBe(false);
  });
});

describe('queries', () => {
  it('turns a question into search words', () => {
    expect(queryFromQuestion('What is the difference between LRU and FIFO page replacement?')).toBe('lru fifo page replacement');
  });

  it('validates search requests', () => {
    expect(ResearchSearchRequestSchema.safeParse({ requestId: 'req-12345', query: 'ab' }).success).toBe(false);
    expect(ResearchSearchRequestSchema.safeParse({ requestId: 'req-12345', query: 'x'.repeat(201) }).success).toBe(false);
    expect(ResearchSearchRequestSchema.safeParse({ requestId: 'req-12345', query: '  paging  ' }).data?.query).toBe('paging');
  });
});
