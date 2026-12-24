import { describe, expect, it } from 'vitest';
import { parseBleu, solveBleu } from '../src/bleu';

const run = (c: string, r: string, n: number) => {
  const p = parseBleu(c, r, n);
  if (!p.values) throw new Error(p.error);
  return solveBleu(p.values);
};

describe('BLEU', () => {
  it('the clipping example of Papineni and others: seven times "the"', () => {
    const r = run('the the the the the the the', 'The cat is on the mat. | There is a cat on the mat.', 1);
    expect(r.levels[0]!.precision).toBeCloseTo(2 / 7, 12);
    expect(r.levels[0]!.note).toBe('p1 = 2/7 = 0.2857. Clipped: “the” appears 7 times but counts 2.');
    expect(r.refLen).toBe(7);
    expect(r.answer).toBe('BLEU-1 = 0.2857 (brevity penalty 1, mean precision 0.2857).');
  });

  it('the paper’s candidate 1: 17/18 single words and 10/17 pairs', () => {
    const refs = 'It is a guide to action that ensures that the military will forever heed Party commands | It is the guiding principle which guarantees the military forces always being under the command of the Party | It is the practical guide for the army always to heed the directions of the party';
    const r = run('It is a guide to action which ensures that the military always obeys the commands of the party', refs, 2);
    expect(r.levels.map((l) => [l.matched, l.total])).toEqual([[17, 18], [10, 17]]);
  });

  it('a short translation pays the brevity penalty', () => {
    const r = run('the cat', 'the cat is on the mat', 2);
    expect(r.geoMean).toBeCloseTo(1, 12);
    expect(r.score).toBeCloseTo(Math.exp(-2), 12);
    expect(r.steps[3]).toBe('Brevity penalty: 2 words against a reference of 6, so BP = e^(1 − 6/2) = 0.1353.');
  });

  it('a perfect match scores 1 and a missing sequence scores 0', () => {
    expect(run('a b c d e', 'a b c d e', 4).score).toBeCloseTo(1, 12);
    const r = run('mat the on', 'on the mat', 2);
    expect(r.score).toBe(0);
    expect(r.answer).toBe('BLEU-2 = 0, because no 2-word sequence matches a reference.');
  });

  it('a tie in length goes to the shorter reference', () => {
    expect(run('a b c d', 'a b c d e | a b c', 1).refLen).toBe(3);
  });

  it('matches crossing off words one at a time, 300 random cases', () => {
    let seed = 5;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    const sent = (min: number) => Array.from({ length: min + rnd(8) }, () => 'abcd'[rnd(4)]!);
    for (let k = 0; k < 300; k++) {
      const cand = sent(4);
      const refs = Array.from({ length: 1 + rnd(3) }, () => sent(1));
      const r = solveBleu({ cand, refs, n: 4 });
      for (const l of r.levels) {
        const cut = (ws: string[]) => ws.map((_, i) => ws.slice(i, i + l.n).join(' ')).filter((_, i) => i + l.n <= ws.length);
        let matched = 0;
        for (const g of new Set(cut(cand))) {
          let best = 0;
          for (const ref of refs) {
            const left = cut(ref);
            let hit = 0;
            for (const h of cut(cand)) {
              if (h !== g) continue;
              const at = left.indexOf(g);
              if (at >= 0) {
                left.splice(at, 1);
                hit++;
              }
            }
            best = Math.max(best, hit);
          }
          matched += best;
        }
        expect(l.matched).toBe(matched);
      }
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(1 + 1e-12);
    }
  });

  it('clear mistakes', () => {
    const e = (c: string, r: string, n: number) => parseBleu(c, r, n).error;
    expect(e(' . ', 'a', 1)).toBe('Type the machine’s translation.');
    expect(e('a '.repeat(21), 'a', 1)).toBe('Use at most 20 words in the translation.');
    expect(e('a', 'a |', 1)).toBe('Type at least one reference; put | between two references.');
    expect(e('a', 'a|a|a|a', 1)).toBe('Use at most 3 references.');
    expect(e('a', 'a '.repeat(21), 1)).toBe('Use at most 20 words in each reference.');
    expect(e('a', 'a', 5)).toBe('The longest n-gram is 1, 2, 3 or 4 words.');
    expect(e('a b', 'a', 3)).toBe('The translation needs at least 3 words to have a 3-word sequence.');
  });
});
