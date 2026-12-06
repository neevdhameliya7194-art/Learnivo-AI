import { describe, expect, it } from 'vitest';
import {
  AiAssignmentPlanSchema,
  AssignmentRequestSchema,
  countCitations,
  DEFAULT_ASSIGNMENT_RUBRIC,
  draftChecks,
  keyPointCoverage,
  offlineOutline,
  parseRubric,
  quoteInText,
  reconcileRubricFeedback,
  reconcileWrittenMark,
  rubricTotal,
  splitWords,
  wordCount,
} from '../src';

let n = 0;
const id = () => `s${++n}`;

describe('parseRubric', () => {
  it('reads the common ways teachers write marks', () => {
    const r = parseRubric(['Introduction - 5 marks', 'Analysis of algorithms (15)', 'References: 5', '10 marks – Design and diagrams', 'Conclusion 5%', '• Testing [10]', 'Total: 50 marks'].join('\n'));
    expect(r.map((c) => [c.name, c.maxMarks])).toEqual([
      ['Introduction', 5],
      ['Analysis of algorithms', 15],
      ['References', 5],
      ['Design and diagrams', 10],
      ['Conclusion', 5],
      ['Testing', 10],
    ]);
    expect(r.map((c) => c.id)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6']);
    expect(rubricTotal(r)).toBe(50);
  });

  it('keeps a description after the marks and ignores lines without marks', () => {
    const r = parseRubric('Read the brief carefully\nCritical analysis - 20 marks - depth of comparison and trade-offs\n\nPresentation');
    expect(r).toEqual([{ id: 'c1', name: 'Critical analysis', maxMarks: 20, description: 'depth of comparison and trade-offs' }]);
  });

  it('refuses zero, absurd marks and more than 12 criteria', () => {
    expect(parseRubric('Intro - 0 marks\nBody - 500 marks')).toEqual([]);
    expect(parseRubric(Array.from({ length: 20 }, (_, i) => `Part ${String.fromCharCode(65 + i)} - 2 marks`).join('\n'))).toHaveLength(12);
  });
});

describe('text measures', () => {
  it('counts words including hyphenated and numeric tokens', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('  O(n log n) is the well-known bound for 2 cases.  ')).toBe(11);
  });

  it('counts author-year and numbered citations, references and URLs', () => {
    const text = `Paging avoids external fragmentation (Silberschatz et al., 2018). TLBs help [3], [4, 5].\nIt was measured (Tanenbaum, 2015, p. 210).\n\n## References\nSilberschatz, A. et al. (2018) Operating System Concepts.\nTanenbaum, A. (2015) Modern Operating Systems.\nhttps://example.org/notes\n`;
    expect(countCitations(text)).toEqual({ inText: 4, references: 3, urls: 1 });
    expect(countCitations('No sources here.')).toEqual({ inText: 0, references: 0, urls: 0 });
  });
});

describe('outline and draft checks', () => {
  it('splits words by weight in tens, summing exactly to the target', () => {
    const w = splitWords(1500, [1, 2, 2, 1]);
    expect(w.reduce((s, x) => s + x, 0)).toBe(1500);
    expect(w.every((x) => x % 10 === 0)).toBe(true);
    expect(w[1]).toBeGreaterThan(w[0]!);
  });

  it('builds an offline outline from content criteria only, with guiding questions', () => {
    const rubric = parseRubric('Comparison of approaches - 20\nCase study - 10\nPresentation - 5\nReferencing - 5');
    const o = offlineOutline(rubric, 1000, id);
    expect(o.map((s) => s.heading)).toEqual(['Introduction', 'Comparison of approaches', 'Case study', 'Conclusion', 'References']);
    expect(o.slice(0, -1).reduce((s, x) => s + (x.words ?? 0), 0)).toBe(1000);
    expect(o.find((s) => s.heading === 'References')!.words).toBeUndefined();
    expect(o.flatMap((s) => s.points).every((p) => p.endsWith('?') || p.endsWith('.'))).toBe(true);
    expect(o[1]!.words!).toBeGreaterThan(o[2]!.words!); // 20 marks vs 10 marks
  });

  it('falls back to general sections when the rubric is only about presentation', () => {
    const o = offlineOutline(parseRubric('Presentation - 10\nStructure - 10'), undefined, id);
    expect(o.map((s) => s.heading)).toEqual(['Introduction', DEFAULT_ASSIGNMENT_RUBRIC[0]!.name, DEFAULT_ASSIGNMENT_RUBRIC[1]!.name, 'Conclusion', 'References']);
    expect(o.every((s) => s.words === undefined)).toBe(true);
  });

  it('reports length against the limit (±10%) and outline sections not yet written', () => {
    const outline = offlineOutline(parseRubric('Comparison - 10'), 100, id);
    const draft = `Introduction\n\nMemory management decides where each process lives in physical memory at run time.\n\nComparison\n\nPaging uses fixed frames while segmentation uses variable segments that follow program structure.`;
    const c = draftChecks(draft, { wordTarget: 20, outline });
    expect(c.words).toBe(wordCount(draft));
    expect(c.wordStatus).toBe('long');
    expect(c.missingSections).toEqual(['Conclusion']);
    expect(c.paragraphs).toBe(2);
    expect(draftChecks(draft, { wordTarget: c.words }).wordStatus).toBe('on_target');
    expect(draftChecks(draft, { wordTarget: c.words * 2 }).wordStatus).toBe('short');
    expect(draftChecks(draft).wordStatus).toBe('none');
  });
});

describe('reconciling AI feedback', () => {
  const rubric = parseRubric('Analysis - 10\nEvidence - 5\nStructure - 5');
  const draft = 'Paging divides memory into “fixed-size frames”, so there is no external fragmentation.';

  it('orders by rubric, clamps marks to half marks within the maximum, and computes the total itself', () => {
    const fb = reconcileRubricFeedback(
      {
        criteria: [
          { id: 'c2', marks: 7, comment: 'Too generous AI.', nextStep: 'Cite sources.' },
          { id: 'c1', marks: 6.3, comment: 'Clear.', nextStep: 'Add an example.', evidence: 'Paging divides memory into "fixed-size frames"' },
          { id: 'c9', marks: 3, comment: 'Unknown criterion', nextStep: 'x' },
        ],
        strengths: ['Clear definitions'],
        improvements: ['Cite sources'],
      },
      rubric,
      draft,
    );
    expect(fb.criteria.map((c) => [c.criterionId, c.marks])).toEqual([
      ['c1', 6.5],
      ['c2', 5],
      ['c3', 0],
    ]);
    expect(fb.criteria[2]!.comment).toMatch(/No feedback/);
    expect(fb.total).toBe(11.5);
    expect(fb.maxTotal).toBe(20);
    expect(fb.percent).toBe(58);
    expect(fb.criteria[0]!.evidence).toBeDefined();
  });

  it('drops quotes that are not in the draft', () => {
    const fb = reconcileRubricFeedback({ criteria: [{ id: 'c1', marks: 4, comment: 'ok', nextStep: 'more', evidence: 'segments are always faster than pages' }] }, rubric, draft);
    expect(fb.criteria[0]!.evidence).toBeUndefined();
    expect(fb.droppedQuotes).toBe(1);
  });

  it('matches quotes ignoring case, quote marks, spacing and trailing ellipses', () => {
    expect(quoteInText('…PAGING divides   memory into fixed-size frames...', draft)).toBe(true);
    expect(quoteInText('abc', draft)).toBe(false);
  });

  it('scales written-answer points to the question’s marks and keeps status consistent', () => {
    const m = reconcileWrittenMark(
      {
        points: [
          { point: 'Mutual exclusion', maxMarks: 2, marks: 2, status: 'partial' },
          { point: 'Hold and wait', maxMarks: 2, marks: 1, status: 'full' },
          { point: 'Circular wait', maxMarks: 6, marks: 0, status: 'full' },
        ],
        feedback: 'Mention circular wait.',
      },
      5,
    );
    expect(m.points.map((p) => [p.maxMarks, p.marks, p.status])).toEqual([
      [1, 1, 'full'],
      [1, 0.5, 'partial'],
      [3, 0, 'missing'],
    ]);
    expect(m.total).toBe(1.5);
    expect(m.percent).toBe(30);
    expect(m.method).toBe('ai');
  });
});

describe('offline key-point check', () => {
  const points = ['Mutual exclusion of resources', 'Hold and wait', 'No preemption', 'Circular chain of resources'];

  it('finds covered, partly covered and missing points by keywords (with simple stemming)', () => {
    const m = keyPointCoverage(points, 'A deadlock needs mutual exclusion: resources cannot be shared. Processes hold resources while they are waiting. The processes form a circle.', 8);
    expect(m.points.map((p) => p.status)).toEqual(['full', 'full', 'missing', 'partial']);
    expect(m.total).toBe(5);
    expect(m.method).toBe('keywords');
    expect(m.feedback).toMatch(/not AI/);
  });

  it('scores an empty answer zero and never exceeds the maximum', () => {
    expect(keyPointCoverage(points, '', 8).total).toBe(0);
    expect(keyPointCoverage(points, points.join('. '), 8).total).toBe(8);
  });
});

describe('schemas', () => {
  it('refuses AI plans with links or DOIs', () => {
    const plan = { outline: [{ heading: 'Intro', purpose: 'Context', points: ['Why?'] }, { heading: 'Body', purpose: 'Argue', points: ['How?'] }], researchQuestions: ['What is paging?'] };
    expect(AiAssignmentPlanSchema.safeParse(plan).success).toBe(true);
    expect(AiAssignmentPlanSchema.safeParse({ ...plan, searchTerms: ['doi.org/10.1145/1234'] }).success).toBe(false);
    expect(AiAssignmentPlanSchema.safeParse({ ...plan, sourceTypes: ['www.example.com'] }).success).toBe(false);
  });

  it('only accepts the plan and feedback actions', () => {
    const base = { requestId: 'req-12345678', title: 'Paging', brief: 'Compare paging and segmentation.' };
    expect(AssignmentRequestSchema.safeParse({ action: 'plan', ...base }).success).toBe(true);
    expect(AssignmentRequestSchema.safeParse({ action: 'feedback', ...base, rubric: DEFAULT_ASSIGNMENT_RUBRIC, draft: 'x'.repeat(60) }).success).toBe(true);
    expect(AssignmentRequestSchema.safeParse({ action: 'write', ...base }).success).toBe(false);
  });
});
