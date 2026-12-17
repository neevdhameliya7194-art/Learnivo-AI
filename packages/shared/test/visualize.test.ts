import { describe, expect, it } from 'vitest';
import { AiVisualSchema, chartScale, mindNodesFromVisual, relatedByWords, stripHtml, VisualizeRequestSchema, youtubeSearchUrl } from '../src/visualize';

const steps = { kind: 'steps', title: 'How it runs', steps: [{ label: 'One', detail: 'First step.' }, { label: 'Two', detail: 'Second step.' }] };
const base = {
  title: 'Binary search',
  oneLiner: 'Halve the range each step.',
  summary: 'Binary search finds a value in a sorted list by halving the range.',
  analogy: 'Like finding a word in a dictionary.',
  keyPoints: ['Needs sorted data', 'O(log n)'],
  sections: [steps],
  mindmap: { center: 'Binary search', branches: [{ label: 'Needs', children: ['Sorted data'] }, { label: 'Cost', children: [] }] },
  modelQuery: null,
  videoQuery: 'binary search',
  pitfalls: [],
};

describe('VisualizeRequestSchema', () => {
  it('defaults the level and rejects too-short topics', () => {
    expect(VisualizeRequestSchema.parse({ requestId: 'req-12345678', topic: 'heap sort' }).level).toBe('exam');
    expect(VisualizeRequestSchema.safeParse({ requestId: 'req-12345678', topic: 'ab' }).success).toBe(false);
  });
});

describe('AiVisualSchema (tolerant of small AI mistakes)', () => {
  it('accepts a well-formed answer', () => {
    expect(AiVisualSchema.safeParse(base).success).toBe(true);
  });

  it('drops a broken section but keeps the good ones', () => {
    const brokenCompare = { kind: 'compare', title: 'X vs Y', columns: ['X', 'Y'], rows: [{ label: 'Speed', cells: ['fast'] }] };
    const r = AiVisualSchema.parse({ ...base, sections: [steps, brokenCompare] });
    expect(r.sections.map((s) => s.kind)).toEqual(['steps']);
  });

  it('fails when no section is usable', () => {
    const oneStep = { kind: 'steps', title: 'Only one', steps: [{ label: 'One', detail: 'Lonely.' }] };
    expect(AiVisualSchema.safeParse({ ...base, sections: [oneStep] }).success).toBe(false);
  });

  it('keeps at most 6 sections and trims long lists instead of failing', () => {
    const r = AiVisualSchema.parse({ ...base, sections: Array.from({ length: 9 }, () => steps), keyPoints: Array.from({ length: 10 }, (_, i) => `Point ${i}`) });
    expect(r.sections).toHaveLength(6);
    expect(r.keyPoints).toHaveLength(6);
  });

  it('treats a missing videoQuery and modelQuery as empty', () => {
    const { videoQuery: _v, modelQuery: _m, ...rest } = base;
    const r = AiVisualSchema.parse(rest);
    expect(r.videoQuery ?? '').toBe('');
    expect(r.modelQuery ?? null).toBeNull();
  });

  it('rejects links written by the AI', () => {
    expect(AiVisualSchema.safeParse({ ...base, summary: 'See https://example.com for more.' }).success).toBe(false);
  });
});

describe('mindNodesFromVisual', () => {
  it('builds a centre, its branches and their children with parent links', () => {
    const nodes = mindNodesFromVisual(base);
    expect(nodes.map((n) => n.label)).toEqual(['Binary search', 'Needs', 'Sorted data', 'Cost']);
    expect(nodes[0]!.parentId).toBeNull();
    expect(nodes[1]!.parentId).toBe(nodes[0]!.id);
    expect(nodes[2]!.parentId).toBe(nodes[1]!.id);
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
  });
});

describe('chartScale', () => {
  it('rounds up to a nice maximum', () => {
    expect(chartScale([12, 47, 33])).toEqual({ min: 0, max: 60, step: 20 });
    expect(chartScale([120, 170, 150])).toEqual({ min: 0, max: 200, step: 50 });
  });
  it('handles all zeros and negatives', () => {
    expect(chartScale([0, 0]).max).toBeGreaterThan(0);
    const s = chartScale([-30, 20]);
    expect(s.min).toBeLessThanOrEqual(-30);
    expect(s.max).toBeGreaterThanOrEqual(20);
  });
});

describe('research helpers', () => {
  it('youtubeSearchUrl encodes the query', () => {
    expect(youtubeSearchUrl('ohm’s law & power')).toBe('https://www.youtube.com/results?search_query=ohm%E2%80%99s%20law%20%26%20power');
  });
  it('stripHtml removes tags and entities', () => {
    expect(stripHtml('<span class="x">Heat &amp; work</span>  &quot;Q&quot;')).toBe('Heat & work "Q"');
  });
  it('relatedByWords prefers title matches and ignores weak ones', () => {
    const labs = [
      { title: 'Sorting', desc: 'Bubble, insertion and merge sort step by step.' },
      { title: 'Binary search', desc: 'Watch the range halve.' },
      { title: 'Ohm’s law', desc: 'Voltage, current and resistance.' },
    ];
    expect(relatedByWords('how does binary search work', labs).map((l) => l.title)).toEqual(['Binary search']);
    expect(relatedByWords('photosynthesis', labs)).toEqual([]);
  });
});
