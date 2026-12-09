import { EMBED_LIMITS, encodeVector, quantize } from '@learnivo/shared';
import { ApiError } from '@/services/api';
import { deleteDocument, importText, meaningKey } from '@/services/documents';
import { MeaningError, prepareMeaning, refreshMeaning, removeMeaning, resetMeaning, searchDocumentSmart, useMeaning } from '@/services/meaning';
import { storage } from '@/storage/backend';
import { freshStore } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const pad = (topic: string) => ` ${Array.from({ length: 9 }, (_, i) => `Point ${i + 1} about ${topic} is in the lecture slides and the lab manual.`).join(' ')}`;
const TEXT = ['A deadlock is where processes wait forever, each holding a resource another needs.' + pad('deadlock'), 'Paging divides physical memory into fixed-size frames.' + pad('paging')].join('\n\n');

/** Stand-in model: one direction per topic. */
function vec(text: string): string {
  const v = new Array<number>(EMBED_LIMITS.dims).fill(0);
  v[/deadlock|stuck/i.test(text) ? 0 : /paging|equal blocks/i.test(text) ? 1 : 200] = 1;
  return encodeVector(quantize(v)!);
}
const answer = () => api.postJson.mockImplementation(async (_path: string, body: { texts: string[] }) => ({ model: 'bge-small-en-v1.5', dims: 384, vectors: body.texts.map(vec), remainingToday: 10 }));

beforeEach(async () => {
  await freshStore();
  resetMeaning();
  api.postJson.mockReset();
});

describe('search by meaning', () => {
  it('is plain keyword search, with nothing sent, until a document is prepared', async () => {
    const doc = importText('OS sheet', TEXT);
    const r = await searchDocumentSmart(doc.id, 'programs stuck', 5);
    expect(r).toEqual({ hits: [], meaning: false });
    expect(api.postJson).not.toHaveBeenCalled();
    expect(await refreshMeaning(doc.id)).toMatchObject({ ready: 0, total: 2, busy: false });
  });

  it('prepares each passage once, keeps the vectors on the device and finds by meaning', async () => {
    answer();
    const doc = importText('OS sheet', TEXT);
    expect(await prepareMeaning(doc.id)).toMatchObject({ ready: 2, total: 2, busy: false });
    expect(api.postJson).toHaveBeenCalledTimes(1);
    const [path, body] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/documents/embed');
    expect(body).toMatchObject({ kind: 'passage' });
    expect((body as { texts: string[] }).texts).toHaveLength(2);
    expect(JSON.parse((await storage.getMeta(meaningKey(doc.id)))!).model).toBe('bge-small-en-v1.5');

    const r = await searchDocumentSmart(doc.id, 'programs stuck', 5);
    expect(r.meaning).toBe(true);
    expect(r.hits[0]!.chunk.text).toContain('A deadlock is');
    expect(r.hits[0]!.matchedTerms).toEqual([]);
    expect(api.postJson.mock.calls[1]![1]).toMatchObject({ kind: 'query', texts: ['programs stuck'] });

    // The same question again is answered from memory; preparing again sends nothing.
    await searchDocumentSmart(doc.id, 'programs stuck', 5);
    await prepareMeaning(doc.id);
    expect(api.postJson).toHaveBeenCalledTimes(2);

    // After a restart of the service the stored vectors are read back.
    resetMeaning();
    expect(await refreshMeaning(doc.id)).toMatchObject({ ready: 2, total: 2 });
  });

  it('falls back to keywords when the question cannot be embedded', async () => {
    answer();
    const doc = importText('OS sheet', TEXT);
    await prepareMeaning(doc.id);
    api.postJson.mockRejectedValue(new ApiError('limit', 'embed_limit', 429));
    expect(await searchDocumentSmart(doc.id, 'equal blocks', 5)).toEqual({ hits: [], meaning: false });
    const kw = await searchDocumentSmart(doc.id, 'paging frames', 5);
    expect(kw.meaning).toBe(false);
    expect(kw.hits[0]!.matchedTerms.length).toBeGreaterThan(0);
  });

  it('keeps what was prepared when the server stops part-way, and can resume', async () => {
    const big = Array.from({ length: 40 }, (_, i) => `Paragraph ${i} on paging.` + pad(`paging ${i}`)).join('\n\n');
    const doc = importText('Long sheet', big);
    const total = (await refreshMeaning(doc.id)).total;
    expect(total).toBeGreaterThan(EMBED_LIMITS.batch);
    api.postJson.mockImplementationOnce(async (_p: string, body: { texts: string[] }) => ({ model: 'bge-small-en-v1.5', dims: 384, vectors: body.texts.map(vec), remainingToday: 1 })).mockRejectedValueOnce(new ApiError('Allowance used', 'embed_limit', 429));
    await expect(prepareMeaning(doc.id)).rejects.toThrow('Allowance used');
    expect(useMeaning.getState()[doc.id]).toMatchObject({ ready: EMBED_LIMITS.batch, total, busy: false });
    answer();
    expect(await prepareMeaning(doc.id)).toMatchObject({ ready: total, total });
  });

  it('refuses an answer it does not understand', async () => {
    const doc = importText('OS sheet', TEXT);
    api.postJson.mockResolvedValue({ model: 'something-else', dims: 384, vectors: ['x', 'y'], remainingToday: 1 });
    await expect(prepareMeaning(doc.id)).rejects.toBeInstanceOf(MeaningError);
    expect((await refreshMeaning(doc.id)).ready).toBe(0);
  });

  it('turning it off, or deleting the document, removes the vectors', async () => {
    answer();
    const doc = importText('OS sheet', TEXT);
    await prepareMeaning(doc.id);
    await removeMeaning(doc.id);
    expect(await storage.getMeta(meaningKey(doc.id))).toBe('');
    expect((await searchDocumentSmart(doc.id, 'programs stuck', 5)).meaning).toBe(false);

    await prepareMeaning(doc.id);
    expect((await storage.getMeta(meaningKey(doc.id)))!.length).toBeGreaterThan(10);
    deleteDocument(doc.id);
    await Promise.resolve();
    expect(await storage.getMeta(meaningKey(doc.id))).toBe('');
  });
});
