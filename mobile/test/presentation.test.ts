import { strFromU8, unzipSync } from 'fflate';
import { ApiError } from '@/services/api';
import { cleanDeck, exportPresentation, generatePresentation, insertSlide, moveSlide, newBlankPresentation, presentationFromNote, removeSlide, toDeck } from '@/services/presentation';
import { getState } from '@/stores/db';
import { freshStore, restart } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn() };
});
jest.mock('@/utils/exportFile', () => {
  const actual = jest.requireActual('@/utils/exportFile');
  return { ...actual, exportBinaryFile: jest.fn(async () => undefined), exportTextFile: jest.fn(async () => undefined) };
});
const api = jest.requireMock('@/services/api') as { postJson: jest.Mock };
const files = jest.requireMock('@/utils/exportFile') as { exportBinaryFile: jest.Mock };

const NOTE = ['# Deadlocks', '', '## Four conditions', '- Mutual exclusion', '- Hold and wait', '- No preemption', '- Circular wait', '', '## Prevention', 'Order resources to break circular wait.'].join('\n');
const aiDeck = {
  title: 'Deadlocks',
  subtitle: 'OS unit 3',
  slides: [
    { title: 'What is a deadlock?', bullets: ['Processes wait on each other forever'], notes: 'Define it.' },
    { title: 'Conditions', bullets: ['Mutual exclusion', 'Hold and wait'], notes: '' },
    { title: 'Summary', bullets: ['Break one condition'], notes: '' },
  ],
};

beforeEach(async () => {
  await freshStore();
  api.postJson.mockReset();
  files.exportBinaryFile.mockClear();
});

describe('presentations', () => {
  it('makes a deck from a note on the device, with no AI, and it survives a restart', async () => {
    const note = getState().create('notes', { title: 'Deadlocks', body: NOTE, origin: 'manual' });
    const p = presentationFromNote(note.id);
    expect(api.postJson).not.toHaveBeenCalled();
    expect(p.origin).toBe('offline');
    expect(p.slides.map((s) => s.title)).toEqual(['Four conditions', 'Prevention']);
    await restart();
    expect(getState().data.presentations[p.id]!.slides[0]!.bullets).toHaveLength(4);
  });

  it('refuses a note with nothing to put on slides', () => {
    const note = getState().create('notes', { title: 'Empty', body: '# Only a heading', origin: 'manual' });
    expect(() => presentationFromNote(note.id)).toThrow(/nothing|no headings/i);
  });

  it('asks the AI with the chosen note as source and labels the result', async () => {
    const note = getState().create('notes', { title: 'Deadlocks', body: NOTE, origin: 'manual' });
    api.postJson.mockResolvedValue({ data: aiDeck, meta: { provider: 'Groq' } });
    const p = await generatePresentation({ topic: 'Deadlocks', slideCount: 30, minutes: 10, noteId: note.id });
    const [path, body] = api.postJson.mock.calls[0]!;
    expect(path).toBe('/api/ai/presentation');
    expect(body).toMatchObject({ topic: 'Deadlocks', slideCount: 15, minutes: 10, sourceText: NOTE });
    expect(p.origin).toBe('ai');
    expect(p.provider).toBe('Groq');
    expect(p.slides).toHaveLength(3);
    expect(p.sourceNoteId).toBe(note.id);
  });

  it('explains that AI drafting needs internet when offline', async () => {
    api.postJson.mockRejectedValue(new ApiError('offline', 'network_error', 0));
    await expect(generatePresentation({ topic: 'Deadlocks', slideCount: 8 })).rejects.toThrow(/internet connection/);
    expect(Object.keys(getState().data.presentations)).toHaveLength(0);
  });

  it('moves, inserts and removes slides without losing any', () => {
    const p = newBlankPresentation('Talk');
    let slides = insertSlide(p.slides, 0);
    slides = insertSlide(slides, 1);
    expect(slides).toHaveLength(3);
    const ids = slides.map((s) => s.id);
    expect(moveSlide(slides, 2, 1)).toBe(slides); // already last
    expect(moveSlide(slides, 0, 1).map((s) => s.id)).toEqual([ids[1], ids[0], ids[2]]);
    expect(removeSlide(removeSlide(removeSlide(slides, 0), 0), 0)).toHaveLength(1); // never below one slide
  });

  it('exports a real .pptx without empty points, and awards XP once a day', async () => {
    const p = newBlankPresentation('Deadlocks');
    getState().update('presentations', p.id, { slides: [{ id: 'a', title: 'Conditions', bullets: ['Mutual exclusion', '', '  '], notes: 'Say all four.' }] });
    expect(cleanDeck(toDeck(getState().data.presentations[p.id]!)).slides[0]!.bullets).toEqual(['Mutual exclusion']);
    const first = await exportPresentation(p.id);
    expect(first.fileName).toBe('Deadlocks.pptx');
    expect(first.xp).toBeGreaterThan(0);
    const [name, bytes, mime] = files.exportBinaryFile.mock.calls[0]!;
    expect(name).toBe('Deadlocks.pptx');
    expect(mime).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation');
    const zip = unzipSync(bytes as Uint8Array);
    expect(strFromU8(zip['ppt/slides/slide2.xml']!)).toContain('<a:t>Mutual exclusion</a:t>');
    expect(strFromU8(zip['ppt/slides/slide2.xml']!).match(/<a:p>/g)!.length).toBeLessThan(6);
    expect((await exportPresentation(p.id)).xp).toBe(0);
  });
});
