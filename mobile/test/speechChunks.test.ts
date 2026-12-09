import { speechChunks } from '@/services/speech';

describe('speechChunks', () => {
  it('keeps short text in one piece', () => {
    expect(speechChunks('A deadlock is a cycle of waiting. Break one condition.')).toEqual(['A deadlock is a cycle of waiting. Break one condition.']);
  });

  it('splits long text at sentence ends, never over the limit, losing no words', () => {
    const sentence = 'Paging divides memory into equal frames and pages. ';
    const text = sentence.repeat(100).trim();
    const parts = speechChunks(text, 300);
    expect(parts.length).toBeGreaterThan(10);
    for (const p of parts) {
      expect(p.length).toBeLessThanOrEqual(300);
      expect(p.endsWith('.')).toBe(true);
    }
    expect(parts.join(' ')).toBe(text);
  });

  it('cuts a single very long sentence at spaces', () => {
    const text = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' ');
    const parts = speechChunks(text, 200);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(200);
    expect(parts.join(' ')).toBe(text);
  });

  it('returns nothing for empty text', () => {
    expect(speechChunks('   ')).toEqual([]);
  });
});
