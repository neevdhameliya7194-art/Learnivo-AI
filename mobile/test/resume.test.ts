import { ApiError } from '@/services/api';
import { acceptRewrite, createResume, deleteResume, getResume, reviewIsStale, reviewResume, updateResume } from '@/services/resume';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const TEXT = `Asha Verma
asha.verma@example.com | +91 98765 43210 | github.com/ashav

EDUCATION
B.Tech Computer Science, ABC Institute of Technology, 2023 - 2027, CGPA 8.7

SKILLS
Java, Python, SQL

PROJECTS
- Responsible for the backend of a timetable app used in college
- Worked on various modules like login and reports for the project team
- Built a REST API with 14 endpoints and wrote 60 unit tests with Jest
`;

const review = {
  data: {
    scores: ['impact', 'clarity', 'relevance', 'structure'].map((id) => ({ id, score: 3, comment: 'Reasonable.' })),
    rewrites: [
      { before: 'Responsible for the backend of a timetable app used in college', after: 'Built the backend of a timetable app used by [X] students', why: 'Says what you did.' },
      { before: 'Worked on various modules like login and reports for the project team', after: 'Implemented login and reports, cutting load time by 45%', why: 'Adds a result.' },
      { before: 'Managed a team of 12 at a startup', after: 'Led a team', why: 'Shorter.' },
    ],
    topFixes: ['Start each point with what you built'],
    strengths: ['A real project with tests'],
    summary: 'A fair base; make each point say what you built.',
  },
  meta: { provider: 'Groq' },
};

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
});

describe('resume review', () => {
  it('saves a resume, refusing text that is too short', () => {
    expect(() => createResume({ text: 'My resume' })).toThrow(/at least 300 characters/);
    const rec = createResume({ text: `${TEXT}\r\n\r\n\r\n`, role: '  SDE intern ' });
    expect(rec).toMatchObject({ title: 'Resume for SDE intern', role: 'SDE intern', review: null });
    expect(rec.text.endsWith('unit tests with Jest')).toBe(true);
    expect(createResume({ text: TEXT }).title).toBe('My resume');
  });

  it('sends the text without contact details, keeps only honest rewrites and logs a session', async () => {
    const rec = createResume({ text: TEXT, role: 'SDE intern' });
    updateResume(rec.id, { job: 'Java, SQL and AWS' });
    api.postJson.mockResolvedValueOnce(review);
    const done = await reviewResume(rec.id);
    const [path, body, , timeout] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/resume');
    expect(timeout).toBe(90_000);
    expect(body).toMatchObject({ role: 'SDE intern', job: 'Java, SQL and AWS' });
    expect(body.text).toContain('[name]\n[email] | [phone] | [GitHub link]');
    expect(body.text).not.toMatch(/asha|98765/i);
    // The invented 45% and the line that is not in the resume are dropped.
    expect(done.review!.rewrites.map((r) => r.after)).toEqual(['Built the backend of a timetable app used by [X] students']);
    expect(done.review!.provider).toBe('Groq');
    expect(reviewIsStale(done)).toBe(false);
    expect(live(getState().data.sessions).filter((s) => s.kind === 'placement')).toHaveLength(1);
  });

  it('uses a rewrite in the text, keeping the bullet, and marks the review as older than the text', async () => {
    const rec = createResume({ text: TEXT });
    api.postJson.mockResolvedValueOnce(review);
    await reviewResume(rec.id);
    expect(acceptRewrite(rec.id, 0)).toBe(true);
    const after = getResume(rec.id)!;
    expect(after.text).toContain('\n- Built the backend of a timetable app used by [X] students\n');
    expect(after.text).not.toContain('Responsible for');
    expect(after.review!.applied).toEqual([0]);
    expect(reviewIsStale(after)).toBe(true);
    // The old line is gone, so it cannot be applied twice; an unknown index does nothing.
    expect(acceptRewrite(rec.id, 0)).toBe(false);
    expect(acceptRewrite(rec.id, 9)).toBe(false);
  });

  it('explains offline and no-provider failures, and deletes', async () => {
    const rec = createResume({ text: TEXT });
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'network_error', 0));
    await expect(reviewResume(rec.id)).rejects.toThrow(/needs an internet connection\. The checklist above works offline/);
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'no_private_provider', 503));
    await expect(reviewResume(rec.id)).rejects.toThrow(/nothing was sent/);
    expect(getResume(rec.id)!.review).toBeNull();
    deleteResume(rec.id);
    expect(getResume(rec.id)).toBeUndefined();
  });
});
