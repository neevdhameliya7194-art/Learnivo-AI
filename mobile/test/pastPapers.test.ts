import { ApiError } from '@/services/api';
import { importText } from '@/services/documents';
import { addPapers, analyseNext, analysisFor, createPaperSet, getPaperSet, pendingPapers, practiseQuestion, removePaper, retryFailed, topicsForExam } from '@/services/pastPapers';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const P24 = `B.Tech Semester IV Examination, May 2024. Operating Systems. Max marks: 70.
Q1 (a) Explain the process state diagram with a neat sketch. [7]
(b) Compare FCFS and round robin CPU scheduling with an example. [7]
Q2 (a) What is a deadlock? State the four necessary conditions. [7]
(b) Explain Banker's algorithm for deadlock avoidance. [7]`;
const P23 = `B.Tech Semester IV Examination, May 2023. Operating Systems. Max marks: 70.
Q1 State the four necessary conditions for a deadlock. What is a deadlock? [7]
Q2 Explain SJF scheduling with a Gantt chart for the given processes. [7]
Q3 Explain the different file allocation methods with diagrams. [14]`;

const reply = (session: string, questions: { text: string; topic: string; marks?: number | null }[]) => ({ data: { session, questions }, meta: { provider: 'Groq' } });

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
});

describe('past-paper analyser', () => {
  it('needs a name and at least one document', () => {
    const d = importText('OS May 2024', P24);
    expect(() => createPaperSet({ title: '', documentIds: [d.id] })).toThrow(/Name the subject/);
    expect(() => createPaperSet({ title: 'Operating Systems', documentIds: ['missing'] })).toThrow(/at least one document/);
    const rec = createPaperSet({ title: ' Operating Systems ', documentIds: [d.id, d.id] });
    expect(rec).toMatchObject({ title: 'Operating Systems', papers: [{ documentId: d.id, title: 'OS May 2024', status: 'pending', questions: [] }] });
  });

  it('reads each paper once, keeps only questions found in its text and reuses topic names', async () => {
    const a = importText('OS May 2024', P24);
    const b = importText('OS May 2023', P23);
    const rec = createPaperSet({ title: 'Operating Systems', documentIds: [a.id, b.id] });
    expect(pendingPapers(rec)).toBe(2);

    api.postJson.mockResolvedValueOnce(
      reply('May 2024', [
        { text: 'Explain the process state diagram with a neat sketch.', topic: 'Process management', marks: 7 },
        { text: 'Compare FCFS and round robin CPU scheduling with an example.', topic: 'CPU scheduling', marks: 7 },
        { text: 'What is a deadlock? State the four necessary conditions.', topic: 'Deadlocks', marks: 7 },
        { text: "Explain Banker's algorithm for deadlock avoidance.", topic: 'Deadlocks', marks: 7 },
        { text: 'Explain virtual machines and hypervisors in cloud computing.', topic: 'Virtualisation', marks: 7 },
      ]),
    );
    await analyseNext(rec.id);
    const [path, body, , timeout] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/paper');
    expect(timeout).toBe(120_000);
    expect(body.subject).toBe('Operating Systems');
    expect(body.text).toContain('Explain the process state diagram');
    expect(body.knownTopics).toBeUndefined();
    const first = getPaperSet(rec.id)!.papers[0]!;
    expect(first).toMatchObject({ status: 'done', session: 'May 2024', dropped: 1, provider: 'Groq' });
    expect(first.questions).toHaveLength(4);

    api.postJson.mockResolvedValueOnce(
      reply('May 2023', [
        { text: 'State the four necessary conditions for a deadlock. What is a deadlock?', topic: 'Deadlocks', marks: 7 },
        { text: 'Explain SJF scheduling with a Gantt chart for the given processes.', topic: 'CPU scheduling', marks: 7 },
        { text: 'Explain the different file allocation methods with diagrams.', topic: 'File systems', marks: 14 },
      ]),
    );
    await analyseNext(rec.id);
    // The second request carries the topic names found so far.
    expect(api.postJson.mock.calls[1]![1].knownTopics).toEqual(expect.arrayContaining(['Deadlocks', 'CPU scheduling', 'Process management']));
    expect(await analyseNext(rec.id)).toBeNull();
    expect(api.postJson).toHaveBeenCalledTimes(2);

    const done = getPaperSet(rec.id)!;
    const an = analysisFor(done);
    expect(an).toMatchObject({ paperCount: 2, questionCount: 7, marksKnown: true });
    expect(an.topics.map((t) => [t.name, t.count, t.papers])).toEqual([
      ['Deadlocks', 3, 2],
      ['CPU scheduling', 2, 2],
      ['File systems', 1, 1],
      ['Process management', 1, 1],
    ]);
    expect(an.repeated).toHaveLength(1);
    expect(an.repeated[0]!.paperIds).toEqual([a.id, b.id]);
    expect(topicsForExam(done).slice(0, 2)).toEqual([
      { name: 'Deadlocks', priority: 3, confidence: 3 },
      { name: 'CPU scheduling', priority: 3, confidence: 3 },
    ]);
    expect(live(getState().data.sessions).filter((s) => s.kind === 'document').length).toBeGreaterThanOrEqual(2);
  });

  it('marks a paper as failed when nothing can be confirmed or the document is too short, and can retry', async () => {
    const a = importText('OS May 2024', P24);
    const tiny = importText('Cover page', 'Operating Systems question paper, cover page only. Nothing else here.');
    const rec = createPaperSet({ title: 'Operating Systems', documentIds: [tiny.id, a.id] });
    await analyseNext(rec.id);
    expect(getPaperSet(rec.id)!.papers[0]).toMatchObject({ status: 'failed', error: expect.stringMatching(/too little text/) });
    expect(api.postJson).not.toHaveBeenCalled();

    api.postJson.mockResolvedValueOnce(reply('May 2024', [{ text: 'Explain quantum entanglement and Bell inequalities.', topic: 'Physics' }]));
    await analyseNext(rec.id);
    expect(getPaperSet(rec.id)!.papers[1]).toMatchObject({ status: 'failed', error: expect.stringMatching(/could be confirmed/) });
    expect(analysisFor(getPaperSet(rec.id)!).questionCount).toBe(0);

    expect(pendingPapers(retryFailed(rec.id))).toBe(2);
    expect(removePaper(rec.id, tiny.id).papers).toHaveLength(1);
    expect(() => addPapers(rec.id, [tiny.id])).not.toThrow();
  });

  it('keeps a paper waiting when offline, and starts written practice from a question', async () => {
    const a = importText('OS May 2024', P24);
    const rec = createPaperSet({ title: 'Operating Systems', documentIds: [a.id] });
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'network_error', 0));
    await expect(analyseNext(rec.id)).rejects.toThrow(/needs an internet connection/);
    expect(pendingPapers(getPaperSet(rec.id)!)).toBe(1);

    const id = practiseQuestion('What is a deadlock? State the four necessary conditions.', 7);
    expect(getState().data.written[id]).toMatchObject({ question: 'What is a deadlock? State the four necessary conditions.', maxMarks: 7, answer: '' });
    const long = practiseQuestion('Explain paging.', 14);
    expect(getState().data.written[long]!.maxMarks).toBe(15);
  });
});
