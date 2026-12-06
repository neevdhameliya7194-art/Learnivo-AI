import { ApiError } from '@/services/api';
import { generateArtifacts } from '@/services/generate';
import { importText, searchDocument } from '@/services/documents';
import { offlineAnswer } from '@/services/tutor';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, generate: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { generate: jest.Mock };

const SOURCE = `Page 1
Deadlock: a situation where each process waits for a resource held by another.
Mutual exclusion: at least one resource is held in a non-shareable mode.
Hold and wait: a process holds resources while waiting for others.
Page 2
No preemption: resources cannot be forcibly taken away.
Circular wait: a closed chain of processes each waiting on the next.
Banker's algorithm: avoids deadlock by checking for a safe state before granting requests.`;

beforeEach(async () => {
  await freshStore();
  api.generate.mockReset();
});

describe('study pack generation', () => {
  it('falls back to clearly labelled offline extraction when AI is unavailable', async () => {
    api.generate.mockRejectedValue(new ApiError('Can’t reach the Learnivo server.', 'network_error', 0));
    const results = await generateArtifacts({ topic: 'Deadlocks', sourceText: SOURCE, kinds: ['notes', 'flashcards', 'quiz'], count: 5 });
    expect(results.map((r) => r.status)).toEqual(['offline', 'offline', 'offline']);
    const note = live(getState().data.notes)[0]!;
    expect(note.origin).toBe('offline');
    expect(note.body).toMatch(/not AI/i);
    expect(live(getState().data.decks)[0]!.origin).toBe('offline');
    expect(live(getState().data.cards).length).toBeGreaterThanOrEqual(4);
  });

  it('reports a clear failure for topic-only requests without AI instead of faking content', async () => {
    api.generate.mockRejectedValue(new ApiError('AI is not configured', 'ai_not_configured', 503));
    const results = await generateArtifacts({ topic: 'Paging', kinds: ['notes'] });
    expect(results[0]!.status).toBe('failed');
    expect(live(getState().data.notes)).toHaveLength(0);
  });

  it('stores validated AI output with its provider', async () => {
    api.generate.mockResolvedValue({ kind: 'flashcards', data: { cards: [{ front: 'Paging', back: 'Fixed-size blocks' }, { front: 'Segmentation', back: 'Variable-size logical units' }] }, meta: { provider: 'groq', model: 'm' } });
    const results = await generateArtifacts({ topic: 'Memory', kinds: ['flashcards'] });
    expect(results[0]).toMatchObject({ status: 'ai' });
    expect(live(getState().data.decks)[0]!.origin).toBe('ai');
  });

  it('keeps going when one artifact fails validation', async () => {
    api.generate.mockRejectedValueOnce(new ApiError('The AI returned an invalid quiz', 'invalid_ai_output', 502)).mockResolvedValueOnce({ kind: 'flashcards', data: { cards: [{ front: 'A', back: 'B' }] }, meta: { provider: 'groq', model: 'm' } });
    const results = await generateArtifacts({ topic: 'X', kinds: ['quiz', 'flashcards'] });
    expect(results.map((r) => r.status)).toEqual(['failed', 'ai']);
  });
});

describe('documents and offline answers', () => {
  it('indexes pasted text with page numbers and cites the right page', () => {
    const doc = importText('OS notes', SOURCE);
    expect(doc.pageCount).toBe(2);
    const hits = searchDocument(doc.id, 'circular wait chain');
    expect(hits[0]!.chunk.page).toBe(2);
    const ans = offlineAnswer('What is circular wait?', doc.id, 'offline');
    expect(ans.content).toMatch(/not an AI answer/i);
    expect(ans.citations[0]!.page).toBe(2);
  });

  it('says when the document has no evidence instead of inventing an answer', () => {
    const doc = importText('OS notes', SOURCE);
    const ans = offlineAnswer('Explain the TCP three-way handshake', doc.id, 'offline');
    expect(ans.citations).toHaveLength(0);
    expect(ans.content).toMatch(/couldn’t find|could not find|not find|no passage/i);
  });

  it('rejects importing the same text twice', () => {
    importText('OS notes', SOURCE);
    expect(() => importText('Copy', SOURCE)).toThrow(/already in your library/);
  });
});
