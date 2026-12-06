import { effectiveAiStatus } from '@/hooks/useAiStatus';
import { ApiError } from '@/services/api';
import { addAssignmentToPlanner, assignmentPlanMarkdown, createAssignment, createWritten, draftHash, markWritten, parseKeyPoints, planAssignment, reviewDraft, saveDraft } from '@/services/assignment';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };
const offline = () => new ApiError('Can’t reach the Learnivo server.', 'network_error', 0);

const DRAFT = 'Introduction\n\nPaging divides memory into fixed-size frames, so there is no external fragmentation (Silberschatz et al., 2018).\n\nComparison\n\nSegmentation follows program structure.';

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
});

describe('assignment guide', () => {
  it('uses the student’s marking scheme, or a labelled general rubric', () => {
    const given = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: 'Analysis - 10 marks\nReferences - 5 marks' });
    expect(given.rubricSource).toBe('given');
    expect(given.rubric.map((r) => r.maxMarks)).toEqual([10, 5]);
    const general = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: 'be clear' });
    expect(general.rubricSource).toBe('general');
    expect(general.rubric.length).toBe(5);
  });

  it('plans with AI, sending the brief and the given rubric', async () => {
    const a = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: 'Analysis - 10', wordTarget: 1000 });
    api.postJson.mockResolvedValue({
      data: { outline: [{ heading: 'Introduction', purpose: 'Context', points: ['Why?'], words: 200 }, { heading: 'Analysis', purpose: 'Compare', points: ['How?'], words: 800 }], researchQuestions: ['Why combine both?'], searchTerms: ['paging'], sourceTypes: ['textbook'], pitfalls: [] },
      meta: { provider: 'Groq', model: 'm' },
    });
    const r = await planAssignment(a.id);
    expect(r.status).toBe('ai');
    const [path, body] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/assignment');
    expect(body).toMatchObject({ action: 'plan', brief: 'Compare paging and segmentation.', wordTarget: 1000, rubric: [{ name: 'Analysis', maxMarks: 10 }] });
    const saved = getState().data.assignments[a.id]!;
    expect(saved.planOrigin).toBe('ai');
    expect(saved.planProvider).toBe('Groq');
    expect(saved.outline.map((o) => o.heading)).toEqual(['Introduction', 'Analysis']);
    expect(new Set(saved.outline.map((o) => o.id)).size).toBe(2);
    expect(assignmentPlanMarkdown(saved)).toMatch(/Research questions[\s\S]*Why combine both\?/);
  });

  it('builds a labelled template outline when AI is unavailable', async () => {
    const a = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: 'Analysis - 10', wordTarget: 500 });
    api.postJson.mockRejectedValue(offline());
    const r = await planAssignment(a.id);
    expect(r.status).toBe('offline');
    expect(r.message).toMatch(/not AI/);
    const saved = getState().data.assignments[a.id]!;
    expect(saved.planOrigin).toBe('offline');
    expect(saved.outline.map((o) => o.heading)).toContain('Analysis');
    expect(assignmentPlanMarkdown(saved)).toMatch(/template, not AI/);
  });

  it('does not hide real errors behind the offline template', async () => {
    const a = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: '' });
    api.postJson.mockRejectedValue(new ApiError('The AI returned content that failed our quality checks', 'invalid_ai_output', 502));
    await expect(planAssignment(a.id)).rejects.toThrow(/quality checks/);
    expect(getState().data.assignments[a.id]!.outline).toEqual([]);
  });

  it('stores reconciled feedback tied to the draft version, and awards XP once a day', async () => {
    const a = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: 'Analysis - 10\nReferences - 5' });
    saveDraft(a.id, DRAFT);
    api.postJson.mockResolvedValue({
      data: { criteria: [{ id: 'c1', marks: 7, comment: 'Clear.', nextStep: 'Add an example.', evidence: 'invented sentence that is not there' }, { id: 'c2', marks: 3, comment: 'One source.', nextStep: 'Add more.' }], strengths: ['Clear'], improvements: ['Examples'] },
      meta: { provider: 'Groq', model: 'm' },
    });
    const first = await reviewDraft(a.id);
    expect(first.xp).toBeGreaterThan(0);
    const fb = getState().data.assignments[a.id]!.feedback!;
    expect(fb.total).toBe(10);
    expect(fb.maxTotal).toBe(15);
    expect(fb.criteria[0]!.evidence).toBeUndefined();
    expect(fb.droppedQuotes).toBe(1);
    expect(fb.draftHash).toBe(draftHash(DRAFT));
    expect((await reviewDraft(a.id)).xp).toBe(0);
    expect(api.postJson.mock.calls[0]![1]).toMatchObject({ action: 'feedback', draft: DRAFT });
  });

  it('adds the deadline to the planner once', () => {
    const a = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: '', due: '2026-12-20' });
    expect(addAssignmentToPlanner(a.id).created).toBe(true);
    expect(addAssignmentToPlanner(a.id).created).toBe(false);
    const tasks = live(getState().data.tasks).filter((t) => t.title === 'Submit: Paging');
    expect(tasks).toHaveLength(1);
    expect(tasks[0]!.due).toBe('2026-12-20');
    const noDate = createAssignment({ title: 'No date', brief: 'Compare paging and segmentation.', rubricText: '' });
    expect(() => addAssignmentToPlanner(noDate.id)).toThrow(/due date/);
  });

  it('keeps the draft and plan after a restart', async () => {
    const a = createAssignment({ title: 'Paging', brief: 'Compare paging and segmentation.', rubricText: 'Analysis - 10' });
    saveDraft(a.id, DRAFT);
    await restart();
    expect(getState().data.assignments[a.id]!.draft).toBe(DRAFT);
  });
});

describe('written-answer practice', () => {
  it('parses marking points from bullets and numbering', () => {
    expect(parseKeyPoints('- Mutual exclusion\n2) Hold and wait\n\n• No preemption\nx')).toEqual(['Mutual exclusion', 'Hold and wait', 'No preemption']);
  });

  it('marks with AI and scales points to the question’s marks', async () => {
    const w = createWritten({ question: 'State the conditions for deadlock.', maxMarks: 4, keyPointsText: 'Mutual exclusion\nCircular wait' });
    getState().update('written', w.id, { answer: 'Mutual exclusion means one process uses a resource at a time.' });
    api.postJson.mockResolvedValue({ data: { points: [{ point: 'Mutual exclusion', maxMarks: 1, marks: 1, status: 'full' }, { point: 'Circular wait', maxMarks: 1, marks: 0, status: 'missing' }], feedback: 'Add circular wait.' }, meta: { provider: 'Groq', model: 'm' } });
    const r = await markWritten(w.id);
    expect(r.status).toBe('ai');
    const saved = getState().data.written[w.id]!;
    expect(saved.result).toMatchObject({ total: 2, maxMarks: 4, method: 'ai', provider: 'Groq' });
    expect(saved.attempts).toBe(1);
    expect(api.postJson.mock.calls[0]![1]).toMatchObject({ keyPoints: ['Mutual exclusion', 'Circular wait'], maxMarks: 4 });
  });

  it('falls back to a labelled key-word check offline, but only with marking points', async () => {
    api.postJson.mockRejectedValue(offline());
    const w = createWritten({ question: 'State the conditions for deadlock.', maxMarks: 4, keyPointsText: 'Mutual exclusion\nCircular wait' });
    getState().update('written', w.id, { answer: 'Mutual exclusion means one process uses a resource at a time.' });
    const r = await markWritten(w.id);
    expect(r.status).toBe('offline');
    expect(getState().data.written[w.id]!.result).toMatchObject({ method: 'keywords', total: 2, provider: null });

    const bare = createWritten({ question: 'Explain paging.', maxMarks: 5, keyPointsText: '' });
    getState().update('written', bare.id, { answer: 'Paging splits memory into frames.' });
    await expect(markWritten(bare.id)).rejects.toThrow(/add the marking points/);
    expect(getState().data.written[bare.id]!.result ?? null).toBeNull();
  });

  it('refuses to mark an empty answer', async () => {
    const w = createWritten({ question: 'Explain paging.', maxMarks: 5, keyPointsText: '' });
    await expect(markWritten(w.id)).rejects.toThrow(/Write your answer/);
    expect(api.postJson).not.toHaveBeenCalled();
  });
});

describe('AI status for guests', () => {
  it('says “sign in” instead of “AI online” when the server only serves signed-in students', () => {
    expect(effectiveAiStatus('online', false, false)).toBe('sign_in');
    expect(effectiveAiStatus('online', false, true)).toBe('online');
    expect(effectiveAiStatus('online', true, false)).toBe('online');
    expect(effectiveAiStatus('online', null, false)).toBe('online'); // older server: unchanged
    expect(effectiveAiStatus('offline', false, false)).toBe('offline');
  });
});
