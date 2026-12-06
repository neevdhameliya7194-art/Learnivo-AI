import { ApiError } from '@/services/api';
import { forgetPhotos, markDoubtWrong, photoFor, rememberPhoto, saveDoubtAsNote, solveDoubt, tutorPrompt, type PreparedImage } from '@/services/doubt';
import { getState } from '@/stores/db';
import { freshStore, restart } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const photo: PreparedImage = { dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD', width: 1200, height: 900, bytes: 180_000 };
const solved = {
  legible: true,
  question: 'A 12 V battery drives 4 Ω and 2 Ω in series. (a) Find the current.',
  topic: 'Series circuits',
  steps: [
    { title: 'Total resistance', text: '$R = 6\\,\\Omega$' },
    { title: 'Current', text: '$I = 12/6 = 2$ A' },
  ],
  finalAnswer: '2 A',
  confidence: 'high' as const,
  unclear: [],
  checks: ['Voltages across the resistors add up to 12 V'],
};

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
  forgetPhotos();
});

describe('image doubts', () => {
  it('sends the photo once with the mode and note, and keeps only the text result', async () => {
    api.postJson.mockResolvedValue({ data: solved, meta: { provider: 'Groq' } });
    const d = await solveDoubt({ image: photo, mode: 'solve', note: '  only part (a)  ' });
    const [path, body] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/doubt');
    expect(body).toMatchObject({ image: photo.dataUrl, mode: 'solve', note: 'only part (a)' });
    expect(d).toMatchObject({ legible: true, finalAnswer: '2 A', provider: 'Groq', note: 'only part (a)' });
    expect(JSON.stringify(getState().data.doubts[d.id])).not.toContain('base64');
    await restart();
    expect(getState().data.doubts[d.id]!.steps).toHaveLength(2);
  });

  it('keeps recent photos in memory only, at most three', () => {
    for (const id of ['a', 'b', 'c', 'd']) rememberPhoto(id, photo);
    expect(photoFor('a')).toBeUndefined();
    expect(photoFor('d')).toBe(photo);
    forgetPhotos();
    expect(photoFor('d')).toBeUndefined();
  });

  it('gives honest messages offline or when no private-safe AI is set up, and saves nothing', async () => {
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'network_error', 0));
    await expect(solveDoubt({ image: photo, mode: 'hint' })).rejects.toThrow(/internet connection/);
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'no_private_provider', 503));
    await expect(solveDoubt({ image: photo, mode: 'hint' })).rejects.toThrow(/photo was not sent/);
    expect(Object.keys(getState().data.doubts)).toHaveLength(0);
  });

  it('saves an unreadable photo as such, without a study session', async () => {
    api.postJson.mockResolvedValue({ data: { ...solved, legible: false, question: '', steps: [], finalAnswer: '', confidence: 'low', unclear: ['Blurred'] }, meta: { provider: 'Groq' } });
    const d = await solveDoubt({ image: photo, mode: 'solve' });
    expect(d.legible).toBe(false);
    expect(Object.values(getState().data.sessions).filter((s) => s.kind === 'doubt')).toHaveLength(0);
  });

  it('saves to notes with an AI label, marks wrong answers, and builds a tutor follow-up', async () => {
    api.postJson.mockResolvedValue({ data: { ...solved, steps: solved.steps.slice(0, 1), finalAnswer: '' }, meta: { provider: 'Groq' } });
    const d = await solveDoubt({ image: photo, mode: 'hint' });
    const n = saveDoubtAsNote(d.id);
    expect(n.origin).toBe('ai');
    expect(n.body).toContain('## Hint');
    expect(n.body).toContain('AI solution by Groq, from a photo');
    markDoubtWrong(d.id);
    expect(getState().data.doubts[d.id]!.reportedWrong).toBe(true);
    expect(tutorPrompt(getState().data.doubts[d.id]!)).toMatch(/^I'm working on this question and got a hint/);
  });
});
