import { describe, expect, it } from 'vitest';
import { CANDELIM_EXAMPLES, CE_ANY, CE_NONE, ceCovers, ceGeneral, ceText, ceVote, parseCandElim, solveCandElim, type CandElimInput } from '../src/candelim';

const run = (text: string) => {
  const p = parseCandElim(text);
  if (!p.values) throw new Error(p.error);
  return solveCandElim(p.values);
};

/** Every hypothesis over the seen values, tested against every example. */
function brute(input: CandElimInput) {
  const k = input.attributes.length;
  const dom = input.attributes.map((_, i) => [...new Set(input.examples.map((e) => e.values[i]!)), CE_ANY]);
  let all: string[][] = [[]];
  for (const d of dom) all = all.flatMap((h) => d.map((v) => [...h, v]));
  all.push(Array<string>(k).fill(CE_NONE));
  return all.filter((h) => input.examples.every((e) => ceCovers(h, e.values) === e.positive));
}
const key = (hs: string[][]) => hs.map((h) => h.join('|')).sort();

describe('Candidate elimination', () => {
  it('Mitchell’s EnjoySport: S, G and six hypotheses', () => {
    const r = run(CANDELIM_EXAMPLES[0].text);
    expect(r.s.map(ceText)).toEqual(['⟨sunny, warm, ?, strong, ?, ?⟩']);
    expect(r.g.map(ceText)).toEqual(['⟨sunny, ?, ?, ?, ?, ?⟩', '⟨?, warm, ?, ?, ?, ?⟩']);
    expect(r.space).toHaveLength(6);
    expect(r.steps[3]!.g.map(ceText)).toEqual(['⟨sunny, ?, ?, ?, ?, ?⟩', '⟨?, warm, ?, ?, ?, ?⟩', '⟨?, ?, ?, ?, ?, same⟩']);
    expect(ceVote(r, ['sunny', 'warm', 'normal', 'strong', 'cool', 'change'])).toEqual({ yes: 6, no: 0 });
    expect(ceVote(r, ['sunny', 'warm', 'normal', 'light', 'warm', 'same'])).toEqual({ yes: 3, no: 3 });
    expect(r.answer).toBe('6 hypotheses still fit: S = ⟨sunny, warm, ?, strong, ?, ?⟩ and G = ⟨sunny, ?, ?, ?, ?, ?⟩, ⟨?, warm, ?, ?, ?, ?⟩.');
  });

  it('learns a rule exactly, and finds when no rule exists', () => {
    expect(run(CANDELIM_EXAMPLES[1].text).answer).toBe('The rule is learned exactly: ⟨small, ?, circle⟩.');
    const r = run(CANDELIM_EXAMPLES[2].text);
    expect(r).toMatchObject({ collapsed: true, s: [], g: [], space: [] });
    expect(r.answer).toBe('The version space is empty: no rule of this kind fits every example.');
    expect(run('A, B\nx, y, no').answer).toBe('Only the rule that always says no fits these examples.');
  });

  it('matches testing every hypothesis, with S and G as its borders, on random examples', () => {
    let seed = 21;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    let empty = 0;
    for (let t = 0; t < 400; t++) {
      const k = 2 + rnd(3);
      const rule = Array.from({ length: k }, () => (rnd(2) ? '?' : 'abc'[rnd(3)]!));
      const noisy = rnd(4) === 0;
      const examples = Array.from({ length: 1 + rnd(8) }, () => {
        const values = Array.from({ length: k }, () => 'abc'[rnd(3)]!);
        return { values, positive: noisy ? rnd(2) === 1 : ceCovers(rule, values) };
      });
      const input = { attributes: Array.from({ length: k }, (_, i) => `x${i}`), examples };
      const r = solveCandElim(input);
      const want = brute(input);
      expect(key(r.space)).toEqual(key(want));
      if (!want.length) empty++;
      expect(key(r.s)).toEqual(key(want.filter((h) => !want.some((q) => q !== h && ceGeneral(h, q)))));
      expect(key(r.g)).toEqual(key(want.filter((h) => !want.some((q) => q !== h && ceGeneral(q, h)))));
    }
    expect(empty).toBeGreaterThan(5);
  });

  it('explains each step', () => {
    const r = run(CANDELIM_EXAMPLES[0].text);
    expect(r.steps.map((x) => x.note)).toEqual([
      'S starts by accepting nothing and G by accepting everything.',
      'Example 1 is a yes, so S must accept it. S widens to ⟨sunny, warm, normal, strong, warm, same⟩.',
      'Example 2 is a yes, so S must accept it. S widens to ⟨sunny, warm, ?, strong, warm, same⟩.',
      'Example 3 is a no, so G must reject it. G narrows to ⟨sunny, ?, ?, ?, ?, ?⟩, ⟨?, warm, ?, ?, ?, ?⟩, ⟨?, ?, ?, ?, ?, same⟩.',
      'Example 4 is a yes, so S must accept it. S widens to ⟨sunny, warm, ?, strong, ?, ?⟩. ⟨?, ?, ?, ?, ?, same⟩ in G says no to it and is removed.',
    ]);
  });

  it('clear mistakes', () => {
    const err = (s: string) => parseCandElim(s).error;
    expect(err('A, B')).toBe('Put the attribute names on the first line and one example on each line after it.');
    expect(err('A\nx, yes')).toBe('Use 2 to 6 attributes, separated by commas.');
    expect(err('A, ?\nx, y, yes')).toBe('"?" is not an attribute name. Use up to 12 letters or digits.');
    expect(err('A, B\nx, yes')).toBe('Example 1 needs 2 values and then yes or no.');
    expect(err('A, B\nx, y, maybe')).toBe('Example 1 must end in yes or no.');
    expect(err('A, B\nx, ?, yes')).toBe('Example 1: "?" is not a value. Use up to 12 letters or digits.');
    expect(err(['A, B', ...Array<string>(13).fill('x, y, yes')].join('\n'))).toBe('Use at most 12 examples.');
  });
});
