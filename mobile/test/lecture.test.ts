import { ApiError } from '@/services/api';
import { createLecture, lectureParts, makeFromLecture, saveTranscriptAsNote } from '@/services/lecture';
import { spokenText, transcribeAudio } from '@/services/speech';
import { getState } from '@/stores/db';
import { freshStore, restart } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, postJson: jest.fn(), postBytes: jest.fn() };
});
jest.mock('@/services/generate', () => ({ generateArtifacts: jest.fn() }));
const api = jest.requireMock('@/services/api') as { postBytes: jest.Mock };
const gen = jest.requireMock('@/services/generate') as { generateArtifacts: jest.Mock };

const audio = new Uint8Array(4096);
const transcript = {
  text: 'Today we study deadlocks. A deadlock needs four conditions.',
  durationSec: 24.2,
  language: 'English',
  segments: [
    { start: 0, end: 2.8, text: 'Today we study deadlocks.' },
    { start: 3.7, end: 11.8, text: 'A deadlock needs four conditions.' },
  ],
  remainingSeconds: 1775,
};

beforeEach(async () => {
  await freshStore();
  api.postBytes.mockReset();
  gen.generateArtifacts.mockReset();
});

describe('speech to text', () => {
  it('sends raw audio with the purpose and a request id, and refuses oversized clips locally', async () => {
    api.postBytes.mockResolvedValue(transcript);
    await transcribeAudio(audio, 'voice');
    const [path, body, type] = api.postBytes.mock.calls[0]!;
    expect(path).toMatch(/^\/api\/ai\/transcribe\?purpose=voice&requestId=[0-9a-f-]{36}&language=en$/);
    expect(body).toBe(audio);
    expect(type).toBe('application/octet-stream');
    await expect(transcribeAudio(new Uint8Array(3 * 1024 * 1024 + 1), 'voice')).rejects.toThrow(/under a minute/);
    expect(api.postBytes).toHaveBeenCalledTimes(1);
  });

  it('explains that speech to text needs internet', async () => {
    api.postBytes.mockRejectedValue(new ApiError('x', 'network_error', 0));
    await expect(transcribeAudio(audio, 'voice')).rejects.toThrow(/needs an internet connection/);
  });

  it('reads answers aloud without code blocks or Markdown symbols', () => {
    expect(spokenText('**Big-O** of `n` is $O(n)$.\n\n```python\nprint(1)\n```\nDone.')).toBe('Big-O of n is O(n). (code shown on screen) Done.');
  });
});

describe('lectures', () => {
  it('needs permission, then saves only the text transcript (survives restart)', async () => {
    await expect(createLecture({ bytes: audio, title: 'OS', source: 'file', consent: false })).rejects.toThrow(/permission/);
    expect(api.postBytes).not.toHaveBeenCalled();
    api.postBytes.mockResolvedValue(transcript);
    const l = await createLecture({ bytes: audio, title: ' OS — Deadlocks ', source: 'file', fileName: 'os.m4a', consent: true });
    expect(api.postBytes.mock.calls[0]![0]).toMatch(/purpose=lecture/);
    expect(l).toMatchObject({ title: 'OS — Deadlocks', durationSec: 24.2, consent: true, provider: 'Groq Whisper', outputs: [] });
    expect(JSON.stringify(l)).not.toMatch(/blob:|file:\/\//);
    await restart();
    expect(getState().data.lectures[l.id]!.segments).toHaveLength(2);
  });

  it('refuses a recording with no speech', async () => {
    api.postBytes.mockResolvedValue({ ...transcript, text: '', segments: [] });
    await expect(createLecture({ bytes: audio, title: 'x', source: 'recording', consent: true })).rejects.toThrow(/No speech/);
  });

  it('makes study material from one part and remembers what was made', async () => {
    api.postBytes.mockResolvedValue(transcript);
    const l = await createLecture({ bytes: audio, title: 'Deadlocks', source: 'recording', consent: true });
    gen.generateArtifacts.mockResolvedValue([
      { kind: 'notes', status: 'ai', id: 'n1', message: 'ok' },
      { kind: 'quiz', status: 'failed', message: 'no' },
    ]);
    await makeFromLecture(l.id, 0, ['notes', 'quiz']);
    const input = gen.generateArtifacts.mock.calls[0]![0];
    expect(input).toMatchObject({ topic: 'Deadlocks', kinds: ['notes', 'quiz'] });
    expect(input.sourceText).toBe('[0:00] Today we study deadlocks. A deadlock needs four conditions.');
    expect(getState().data.lectures[l.id]!.outputs).toEqual([{ part: 0, kind: 'notes', id: 'n1', status: 'ai' }]);
    expect(lectureParts(getState().data.lectures[l.id]!)).toHaveLength(1);
  });

  it('saves the transcript as an editable note, labelled as speech to text', async () => {
    api.postBytes.mockResolvedValue(transcript);
    const l = await createLecture({ bytes: audio, title: 'Deadlocks', source: 'recording', consent: true });
    const n = saveTranscriptAsNote(l.id);
    expect(n.title).toBe('Deadlocks (transcript)');
    expect(n.body).toContain('speech to text by Groq Whisper; may contain mistakes');
    expect(n.body).toContain('[0:00] Today we study deadlocks.');
  });
});
