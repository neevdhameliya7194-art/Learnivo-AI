import { ApiError } from '@/services/api';
import { saveScannedDocument } from '@/services/documents';
import { readPage, readPagePatiently, saveScan, type PagePhoto } from '@/services/pageScan';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };

const photo: PagePhoto = { key: 'k1', uri: 'file:///p1.jpg', image: { dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD', width: 1200, height: 1600, bytes: 200_000 } };

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
});

describe('scan pages into a document', () => {
  it('sends one photo with its page number and cleans the text', async () => {
    api.postJson.mockResolvedValue({ data: { legible: true, text: '```markdown\n# Deadlocks\n\n\n\nFour conditions\n```', unclear: ['last line'], handwritten: true } });
    const p = await readPage(photo, 4);
    const [path, body] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/page-scan');
    expect(body).toMatchObject({ image: photo.image.dataUrl, page: 4 });
    expect(p).toEqual({ page: 4, status: 'read', text: '# Deadlocks\n\nFour conditions', unclear: ['last line'], handwritten: true });
  });

  it('marks an unreadable photo without inventing text, and explains offline and no-provider errors', async () => {
    api.postJson.mockResolvedValueOnce({ data: { legible: false, text: 'made up', unclear: ['Too dark'] } });
    expect(await readPage(photo, 1)).toMatchObject({ status: 'unreadable', text: '', reason: 'Too dark' });
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'network_error', 0));
    await expect(readPage(photo, 1)).rejects.toThrow(/needs an internet connection/);
    api.postJson.mockRejectedValueOnce(new ApiError('x', 'no_private_provider', 503));
    await expect(readPage(photo, 1)).rejects.toThrow(/approved for private photos/);
  });

  it('saves pages with their numbers as a document marked as read from photos, with searchable chunks', () => {
    const doc = saveScan('  OS notes  ', [
      { page: 1, status: 'read', text: 'Deadlock needs mutual exclusion, hold and wait, no preemption and circular wait.', unclear: [], handwritten: false },
      { page: 2, status: 'unreadable', text: '', unclear: [], handwritten: false, reason: 'blurred' },
      { page: 3, status: 'read', text: "Banker's algorithm avoids deadlock.", unclear: [], handwritten: true },
    ]);
    expect(doc).toMatchObject({ title: 'OS notes', kind: 'photos', pageCount: 3, scanned: false });
    const chunks = live(getState().data.chunks).filter((c) => c.documentId === doc.id);
    expect(chunks.map((c) => c.page)).toEqual([1, 3]);
  });

  it('refuses to save when no page was read', () => {
    expect(() => saveScannedDocument('x', [{ page: 1, text: '  ' }])).toThrow(/No text was read/);
    expect(live(getState().data.documents)).toHaveLength(0);
  });
});

describe('busy free AI service', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('waits as long as asked and tries the same page again, but does not wait out the daily allowance', async () => {

    api.postJson.mockRejectedValueOnce(new ApiError('busy', 'providers_busy', 429, 20)).mockResolvedValueOnce({ data: { legible: true, text: 'Page text here', unclear: [] } });
    const waits: (number | null)[] = [];
    const done = readPagePatiently(photo, 2, undefined, (s) => waits.push(s));
    await jest.advanceTimersByTimeAsync(20_000);
    await expect(done).resolves.toMatchObject({ status: 'read', page: 2 });
    expect(api.postJson).toHaveBeenCalledTimes(2);
    expect(waits[0]).toBe(20);
    expect(waits.at(-1)).toBeNull();

    api.postJson.mockRejectedValueOnce(new ApiError('Daily limit reached', 'quota_exceeded', 429, 3600));
    await expect(readPagePatiently(photo, 3, undefined, () => {})).rejects.toThrow('Daily limit reached');
  });

  it('stops waiting when the student taps Stop', async () => {

    api.postJson.mockRejectedValue(new ApiError('busy', 'providers_busy', 429, 60));
    const ctrl = new AbortController();
    const done = readPagePatiently(photo, 1, ctrl.signal, () => {});
    await jest.advanceTimersByTimeAsync(5_000);
    ctrl.abort();
    await expect(done).rejects.toMatchObject({ code: 'cancelled' });
    expect(api.postJson).toHaveBeenCalledTimes(1);
  });
});
