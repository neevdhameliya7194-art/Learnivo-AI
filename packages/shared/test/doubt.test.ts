import { describe, expect, it } from 'vitest';
import { acceptDoubt, AiDoubtSchema, base64Bytes, base64Head, checkImageDataUrl, doubtMarkdown, DoubtRequestSchema, sniffImage } from '../src';

const { btoa } = globalThis as unknown as { btoa: (s: string) => string };
const b64 = (bytes: number[]) => btoa(String.fromCharCode(...bytes));
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...Array(60).fill(1)];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, ...Array(60).fill(2)];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, ...Array(60).fill(3)];

describe('image checks', () => {
  it('decodes base64 heads and sizes like Buffer does', () => {
    const data = [0, 1, 2, 250, 251, 252, 253, 254, 255, 7, 8];
    expect(base64Head(b64(data), 11)).toEqual(data);
    for (const n of [30, 31, 32]) expect(base64Bytes(b64(Array(n).fill(9)))).toBe(n);
    expect(base64Head('@@@@')).toEqual([]);
  });

  it('recognises JPEG, PNG and WebP by their signature', () => {
    expect(sniffImage(JPEG)).toBe('image/jpeg');
    expect(sniffImage(PNG)).toBe('image/png');
    expect(sniffImage(WEBP)).toBe('image/webp');
    expect(sniffImage([0x25, 0x50, 0x44, 0x46])).toBeNull(); // %PDF
  });

  it('accepts real images and refuses mislabelled, unsupported, tiny or huge ones', () => {
    expect(checkImageDataUrl(`data:image/png;base64,${b64(PNG)}`)).toEqual({ ok: true, mime: 'image/png', bytes: PNG.length });
    expect(checkImageDataUrl(`data:image/jpeg;base64,${b64(JPEG)}`).ok).toBe(true);
    expect(checkImageDataUrl(`data:image/webp;base64,${b64(WEBP)}`).ok).toBe(true);
    expect(checkImageDataUrl(`data:image/jpeg;base64,${b64(PNG)}`)).toEqual({ ok: false, reason: 'type' });
    expect(checkImageDataUrl(`data:image/svg+xml;base64,${b64(PNG)}`)).toEqual({ ok: false, reason: 'format' });
    expect(checkImageDataUrl(`data:image/png;base64,${b64(PNG.slice(0, 20))}`)).toEqual({ ok: false, reason: 'empty' });
    expect(checkImageDataUrl(`data:image/png;base64,${b64(PNG)}`, 40)).toEqual({ ok: false, reason: 'size' });
    expect(checkImageDataUrl(`https://example.com/x.png`)).toEqual({ ok: false, reason: 'format' });
    expect(checkImageDataUrl(`data:image/png;base64,${b64(PNG)}\n<script>`)).toEqual({ ok: false, reason: 'format' });
  });

  it('bounds requests', () => {
    expect(DoubtRequestSchema.safeParse({ requestId: 'req-123456', image: `data:image/png;base64,${b64(PNG)}`, mode: 'solve' }).success).toBe(true);
    expect(DoubtRequestSchema.safeParse({ requestId: 'req-123456', image: `data:image/png;base64,${b64(PNG)}`, mode: 'answer-key' }).success).toBe(false);
    expect(DoubtRequestSchema.safeParse({ requestId: 'req-123456', image: `data:image/png;base64,${b64(PNG)}`, mode: 'hint', note: 'x'.repeat(501) }).success).toBe(false);
    // A follow-up sends the question text instead of the photo; exactly one of the two.
    expect(DoubtRequestSchema.safeParse({ requestId: 'req-123456', question: 'Find the current in a 6 ohm circuit at 12 V.', mode: 'solve' }).success).toBe(true);
    expect(DoubtRequestSchema.safeParse({ requestId: 'req-123456', mode: 'solve' }).success).toBe(false);
    expect(DoubtRequestSchema.safeParse({ requestId: 'req-123456', question: 'Find I.', image: `data:image/png;base64,${b64(PNG)}`, mode: 'solve' }).success).toBe(false);
  });
});

describe('AI replies', () => {
  const solved = AiDoubtSchema.parse({
    legible: true,
    question: 'Find the time complexity of binary search on $n$ items.',
    topic: 'Binary search',
    steps: [
      { title: 'Halving', text: 'Each comparison halves the range.' },
      { text: 'After $k$ steps the range is $n/2^k$; stop when it is 1.' },
    ],
    finalAnswer: '$O(\\log n)$',
    confidence: 'high',
  });

  it('fills defaults and accepts a full solution', () => {
    expect(solved.unclear).toEqual([]);
    expect(solved.steps[1]!.title).toBe('');
    expect(acceptDoubt(solved, 'solve')).toBe(true);
  });

  it('in hint mode refuses replies that give away the answer or the whole solution', () => {
    expect(acceptDoubt(solved, 'hint')).toBe(false);
    expect(acceptDoubt({ ...solved, finalAnswer: '' }, 'hint')).toBe(true);
    expect(acceptDoubt({ ...solved, finalAnswer: '', steps: [...solved.steps, { title: '', text: 'More' }] }, 'hint')).toBe(false);
  });

  it('refuses a solution for an unreadable photo, or a reply with no question or steps', () => {
    expect(acceptDoubt({ ...solved, legible: false }, 'solve')).toBe(false);
    expect(acceptDoubt({ ...solved, legible: false, steps: [], finalAnswer: '', unclear: ['Bottom half is blurred'] }, 'solve')).toBe(true);
    expect(acceptDoubt({ ...solved, question: '' }, 'solve')).toBe(false);
    expect(acceptDoubt({ ...solved, steps: [] }, 'solve')).toBe(false);
  });

  it('saves as Markdown with the question it read and an AI label', () => {
    const md = doubtMarkdown({ ...solved, mode: 'solve', provider: 'Groq' });
    expect(md).toContain('# Binary search');
    expect(md).toContain('## Question (as read from the photo)');
    expect(md).toContain('**Step 2**');
    expect(md).toContain('## Answer');
    expect(md).toContain('_AI solution by Groq, from a photo: check each step._');
  });
});
