import { describe, expect, it } from 'vitest';
import { BIO_BANK } from '../src/compBankBio';
import { COMP_CHAPTERS } from '../src/competitive';
import { isValidQuestion } from '../src/quiz';

const bioChapters = COMP_CHAPTERS.filter((c) => c.id.startsWith('bio-'));

describe('NEET Biology question bank', () => {
  it('has unique ids of the form <chapter>-NN', () => {
    const ids = BIO_BANK.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of BIO_BANK) expect(q.id).toMatch(new RegExp(`^${q.chapter}-\\d{2}$`));
  });

  it('covers all 12 biology chapters with at least 8 questions each', () => {
    expect(bioChapters).toHaveLength(12);
    for (const c of bioChapters) expect(BIO_BANK.filter((q) => q.chapter === c.id).length).toBeGreaterThanOrEqual(8);
  });

  it('uses only chapter ids that exist in COMP_CHAPTERS', () => {
    const known = new Set(COMP_CHAPTERS.map((c) => c.id));
    for (const q of BIO_BANK) expect(known.has(q.chapter)).toBe(true);
  });

  it('has four distinct non-empty options, a valid key and an explanation', () => {
    for (const q of BIO_BANK) {
      expect(q.options).toHaveLength(4);
      expect(q.options.every((o) => o.trim().length > 0)).toBe(true);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size).toBe(4);
      expect(Number.isInteger(q.answerIndex)).toBe(true);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThanOrEqual(3);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(isValidQuestion(q)).toBe(true);
      expect(q.source).toBe('pattern');
    }
  });

  it('contains no links, Markdown links or HTML', () => {
    for (const q of BIO_BANK) {
      const text = [q.prompt, q.explanation, ...q.options].join(' ');
      expect(text).not.toMatch(/http/i);
      expect(text).not.toMatch(/<[a-z/]/i);
      expect(text).not.toMatch(/\]\(/);
    }
  });

  it('spreads the correct option across all four positions', () => {
    const counts = [0, 1, 2, 3].map((i) => BIO_BANK.filter((q) => q.answerIndex === i).length);
    for (const c of counts) expect(c).toBeGreaterThanOrEqual(BIO_BANK.length / 8);
  });
});
