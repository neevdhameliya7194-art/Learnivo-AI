import { describe, expect, it } from 'vitest';
import { CONCEPT_BANK } from '../src/compBankConcepts';
import { COMP_CHAPTERS } from '../src/competitive';
import { isValidQuestion } from '../src/quiz';

describe('JEE/NEET concept bank', () => {
  it('has unique ids that follow <chapterId>-cNN', () => {
    const ids = CONCEPT_BANK.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of CONCEPT_BANK) expect(q.id).toMatch(new RegExp(`^${q.chapter}-c\\d{2}$`));
  });

  it('only uses chapter ids that exist in COMP_CHAPTERS', () => {
    const known = new Set(COMP_CHAPTERS.map((c) => c.id));
    for (const q of CONCEPT_BANK) expect(known.has(q.chapter), q.id).toBe(true);
  });

  it('covers every chemistry chapter (>= 6) and every physics chapter (>= 4)', () => {
    const count = (id: string) => CONCEPT_BANK.filter((q) => q.chapter === id).length;
    const chem = COMP_CHAPTERS.filter((c) => c.id.startsWith('chem-'));
    const phy = COMP_CHAPTERS.filter((c) => c.id.startsWith('phy-'));
    expect(chem.length).toBe(15);
    expect(phy.length).toBe(16);
    for (const c of chem) expect(count(c.id), c.id).toBeGreaterThanOrEqual(6);
    for (const c of phy) expect(count(c.id), c.id).toBeGreaterThanOrEqual(4);
  });

  it('every question has four distinct non-empty options, a valid key and an explanation', () => {
    for (const q of CONCEPT_BANK) {
      expect(q.options, q.id).toHaveLength(4);
      for (const o of q.options) expect(o.trim().length, q.id).toBeGreaterThan(0);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.id).toBe(4);
      expect(Number.isInteger(q.answerIndex), q.id).toBe(true);
      expect(q.answerIndex, q.id).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex, q.id).toBeLessThanOrEqual(3);
      expect(q.explanation.trim().length, q.id).toBeGreaterThan(10);
      expect(q.prompt.trim().length, q.id).toBeGreaterThan(10);
      expect(isValidQuestion(q), q.id).toBe(true);
      expect(q.source).toBe('pattern');
    }
  });

  it('contains no links, markup or "all/none of the above" options', () => {
    for (const q of CONCEPT_BANK) {
      const text = [q.prompt, q.explanation, ...q.options].join(' ');
      expect(text, q.id).not.toMatch(/http/i);
      expect(text, q.id).not.toMatch(/<[a-z/]|\*\*|`/i);
      for (const o of q.options) expect(o, q.id).not.toMatch(/(all|none) of (the|these) above/i);
    }
  });

  it('spreads the correct option across all four positions', () => {
    for (const i of [0, 1, 2, 3]) {
      const n = CONCEPT_BANK.filter((q) => q.answerIndex === i).length;
      expect(n).toBeGreaterThan(CONCEPT_BANK.length / 8);
    }
  });
});
