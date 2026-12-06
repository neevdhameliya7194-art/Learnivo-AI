import { describe, expect, it } from 'vitest';
import { cleanSegments, formatTimestamp, paragraphs, sniffAudio, timestampedText, transcriptParts, type TranscriptSegment } from '../src';

const bytes = (s: string, pad = 16) => [...s].map((c) => c.charCodeAt(0)).concat(Array(pad).fill(0));

describe('audio formats', () => {
  it('recognises containers by signature', () => {
    expect(sniffAudio([0x1a, 0x45, 0xdf, 0xa3, 1, 2])).toBe('webm');
    expect(sniffAudio(bytes('OggS'))).toBe('ogg');
    expect(sniffAudio([0, 0, 0, 0x20, ...bytes('ftypM4A ')])).toBe('m4a');
    expect(sniffAudio(bytes('ID3'))).toBe('mp3');
    expect(sniffAudio([0xff, 0xfb, 0x90, 0x00])).toBe('mp3');
    expect(sniffAudio([...bytes('RIFF', 0), 1, 2, 3, 4, ...bytes('WAVE')])).toBe('wav');
    expect(sniffAudio(bytes('fLaC'))).toBe('flac');
  });

  it('refuses everything else', () => {
    expect(sniffAudio(bytes('%PDF-1.7'))).toBeNull();
    expect(sniffAudio([0x89, 0x50, 0x4e, 0x47])).toBeNull();
    expect(sniffAudio(bytes('<html>'))).toBeNull();
    expect(sniffAudio([])).toBeNull();
  });
});

describe('transcripts', () => {
  const segs: TranscriptSegment[] = [
    { start: 0, end: 4.2, text: 'Today we study deadlocks.' },
    { start: 4.2, end: 20, text: 'A deadlock needs four conditions.' },
    { start: 50, end: 61, text: 'First, mutual exclusion.' },
    { start: 61, end: 70, text: 'Second, hold and wait.' },
    { start: 3700, end: 3725, text: 'That is all for today.' },
  ];

  it('cleans Whisper segments', () => {
    expect(cleanSegments([{ start: 0, end: 1.234, text: '  Hello\n there ' }, { start: 2, end: 1, text: 'bad' }, { start: 3, end: 4, text: ' ' }, { start: 'x', end: 2, text: 'nan' }, { start: 5, end: 6, text: 'Next' }, { start: 4, end: 7, text: 'out of order' }])).toEqual([
      { start: 0, end: 1.2, text: 'Hello there' },
      { start: 5, end: 6, text: 'Next' },
    ]);
    expect(cleanSegments(null)).toEqual([]);
  });

  it('formats timestamps', () => {
    expect(formatTimestamp(0)).toBe('0:00');
    expect(formatTimestamp(75.9)).toBe('1:15');
    expect(formatTimestamp(3725)).toBe('1:02:05');
  });

  it('groups segments into paragraphs and marks their start times', () => {
    const p = paragraphs(segs);
    expect(p.map((x) => x.start)).toEqual([0, 50, 3700]);
    expect(p[0]!.text).toBe('Today we study deadlocks. A deadlock needs four conditions.');
    expect(p[1]!.end).toBe(70);
    expect(segs[0]!.text).toBe('Today we study deadlocks.'); // input untouched
    expect(timestampedText(segs).split('\n\n')[2]).toBe('[1:01:40] That is all for today.');
  });

  it('splits long lectures into parts that each fit a notes request, keeping time ranges', () => {
    const long = Array.from({ length: 200 }, (_, i) => ({ start: i * 60, end: i * 60 + 55, text: `Sentence ${i} about paging. `.repeat(8).trim() }));
    const parts = transcriptParts(long, 5_000);
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.every((p) => p.text.length <= 5_000)).toBe(true);
    expect(parts[0]!.start).toBe(0);
    expect(parts[1]!.start).toBeGreaterThan(parts[0]!.end - 1);
    expect(parts.map((p) => p.text).join('\n\n').match(/\[\d+:\d{2}(?::\d{2})?\]/g)).toHaveLength(200);
    // One huge paragraph is cut at sentence ends.
    const huge = transcriptParts([{ start: 0, end: 10, text: 'Word word word. '.repeat(600) }], 2_000);
    expect(huge.length).toBeGreaterThan(3);
    expect(huge.every((p) => p.text.length <= 2_000 && p.text.endsWith('.'))).toBe(true);
  });
});
