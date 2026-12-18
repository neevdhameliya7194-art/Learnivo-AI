import { describe, expect, it } from 'vitest';
import { fmtFuzzy, fuzzyMu, parseFuzzy, solveFuzzy, type FuzzyInput } from '../src/fuzzy';

const run = (...a: Parameters<typeof parseFuzzy>) => {
  const p = parseFuzzy(...a);
  if (!p.values) throw new Error(p.error);
  return solveFuzzy(p.values);
};
const FAN = ['cold 0/0/15, warm 10/20/30, hot 25/40/40', 'slow 0/0/50, medium 20/50/80, fast 50/100/100', 'cold>slow, warm>medium, hot>fast'] as const;

/** Independent check: a fine midpoint-rule integral of the aggregated shape built straight from the definition. */
function numeric(input: FuzzyInput) {
  const strength = new Map<string, number>();
  for (const r of input.rules) {
    const s = fuzzyMu(input.inputs.find((i) => i.name === r.from)!, input.x);
    strength.set(r.to, Math.max(strength.get(r.to) ?? 0, s));
  }
  const lo = Math.min(...input.outputs.map((s) => s.pts[0]));
  const hi = Math.max(...input.outputs.map((s) => s.pts[3]));
  const n = 40000;
  const h = (hi - lo) / n;
  let area = 0;
  let mom = 0;
  for (let k = 0; k < n; k++) {
    const y = lo + (k + 0.5) * h;
    const m = Math.max(0, ...input.outputs.map((s) => Math.min(strength.get(s.name) ?? 0, fuzzyMu(s, y))));
    area += m * h;
    mom += m * y * h;
  }
  return { area, centroid: mom / area };
}

describe('fuzzy inference', () => {
  it('fuzzifies the fan example and clips the output sets', () => {
    const r = run('27', ...FAN);
    expect(r.mu.map((m) => m.mu)).toEqual([0, 0.3, expect.closeTo(2 / 15, 12)]);
    expect(r.clip.map((c) => c.h)).toEqual([0, 0.3, expect.closeTo(2 / 15, 12)]);
    expect(r.answer).toBe('At x = 27 the input is warm 0.3 and hot 0.1333. The rules clip medium at 0.3 and fast at 0.1333. Centroid output = 56.27; mean of maximum = 50.');
  });

  it('gives the centroid of a full triangle, (a + b + c)/3, when one rule fires at 1', () => {
    const r = run('20', ...FAN);
    expect(r.centroid).toBeCloseTo(50, 10);
    expect(r.area).toBeCloseTo(30, 10);
    const s = run('0', 'a 0/0/10, b 5/10/10', 'p 0/30/45, q 40/50/50', 'a>p, b>q');
    expect(s.centroid).toBeCloseTo((0 + 30 + 45) / 3, 10);
    expect(s.mom).toBeCloseTo(30, 10);
  });

  it('clipped symmetric trapezoid: area h(2w − h·s) and centre in the middle', () => {
    // medium 20/50/80 clipped at 0.5: trapezoid from 20 to 80 with top 35..65, area = (60 + 30)/2 · 0.5 = 22.5
    const r = run('15', 'lo 0/0/10, mid 10/20/30, hi 20/30/30', 'm 20/50/80', 'mid>m');
    expect(r.area).toBeCloseTo(22.5, 10);
    expect(r.centroid).toBeCloseTo(50, 10);
    expect(r.mom).toBeCloseTo(50, 10);
  });

  it('matches a brute-force integral on every example and on random rule bases', () => {
    const cases: FuzzyInput[] = [
      parseFuzzy('27', ...FAN).values!,
      parseFuzzy('7', 'poor 0/0/5, good 0/5/10, excellent 5/10/10', 'cheap 0/5/10, average 10/15/20, generous 20/25/30', 'poor>cheap, good>average, excellent>generous').values!,
      parseFuzzy('25', 'near 0/0/10/30, medium 20/40/60, far 50/70/100/100', 'none 0/0/20, gentle 20/40/60, hard 60/80/100/100', 'near>hard, medium>gentle, far>none').values!,
    ];
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let t = 0; t < 30; t++) {
      const mk = (pfx: string, k: number) =>
        Array.from({ length: k }, (_, i) => {
          const a = Math.floor(rnd() * 60) + 1;
          const b = a + Math.floor(rnd() * 15) + 1;
          const c = b + Math.floor(rnd() * 10);
          const d = c + Math.floor(rnd() * 15) + 1;
          return `${pfx}${i} ${a}/${b}/${c}/${d}`;
        }).join(', ');
      const ins = mk('i', 3);
      const outs = mk('o', 3);
      const p = parseFuzzy(String(Math.floor(rnd() * 50) + 10), `edge 0/0/1, ${ins}, end 99/100/100`, outs, 'i0>o0, i1>o1, i2>o2, i0>o2');
      if (!p.values) throw new Error(p.error);
      cases.push(p.values);
    }
    let checked = 0;
    for (const c of cases) {
      const r = solveFuzzy(c);
      const n = numeric(c);
      if (r.centroid === null) {
        expect(n.area).toBeCloseTo(0, 6);
        continue;
      }
      checked++;
      expect(r.area).toBeCloseTo(n.area, 4);
      expect(r.centroid).toBeCloseTo(n.centroid, 3);
    }
    expect(checked).toBeGreaterThan(15);
  }, 20000);

  it('takes the stronger of two rules to the same output set', () => {
    const r = run('12', 'cold 0/0/15, warm 10/20/30', 'slow 0/0/50, fast 50/100/100', 'cold>slow, warm>slow');
    expect(r.clip[0]!.h).toBeCloseTo(0.2, 12);
    expect(r.clip[1]!.h).toBe(0);
    expect(r.fired.map((f) => f.strength)).toEqual([0.2, expect.closeTo(0.2, 12)]);
  });

  it('reports a gap in the rule base instead of inventing an output', () => {
    const r = run('15', 'cold 0/0/10, hot 20/40/40', 'slow 0/0/50, fast 50/100/100', 'cold>slow, hot>fast');
    expect(r.centroid).toBeNull();
    expect(r.answer).toBe('At x = 15 no rule fires (x is in no input set), so there is no output: the rule base has a gap here.');
    const s = run('35', 'cold 0/0/10, hot 20/40/40', 'slow 0/0/50, fast 50/100/100', 'cold>slow');
    expect(s.answer).toBe('At x = 35 no rule fires (hot 0.75 has no rule), so there is no output: the rule base has a gap here.');
  });

  it('accepts arrows, minus signs and shoulders at the ends', () => {
    const r = run('−5', 'neg −10/−10/0, pos 0/10/10', 'down −1/−1/0, up 0/1/1', 'neg→down, pos -> up');
    expect(r.mu[0]!.mu).toBeCloseTo(0.5, 12);
    expect(r.centroid! < 0).toBe(true);
    expect(fmtFuzzy(-0.25)).toBe('−0.25');
    expect(fmtFuzzy(-0)).toBe('0');
  });

  it('explains every mistake', () => {
    const e = (...a: Parameters<typeof parseFuzzy>) => parseFuzzy(...a).error;
    expect(e('abc', ...FAN)).toBe('The crisp input x is a number, such as 27.');
    expect(e('50', ...FAN)).toBe('x must lie in the input range 0 to 40.');
    expect(e('5', '', FAN[1], FAN[2])).toBe('Type the input sets as name a/b/c (triangle) or name a/b/c/d (trapezoid), separated by commas.');
    expect(e('5', 'a 1/2/3, b 1/2/3, c 1/2/3, d 1/2/3, e 1/2/3, f 1/2/3, g 1/2/3, h 1/2/3', FAN[1], FAN[2])).toBe('Use at most 7 input sets.');
    expect(e('5', '10/20/30', FAN[1], FAN[2])).toBe('"10/20/30" is not name a/b/c, such as warm 10/25/40.');
    expect(e('5', 'warm 10/20', FAN[1], FAN[2])).toBe('"warm 10/20" needs three or four numbers split by /, such as warm 10/25/40.');
    expect(e('5', 'warm 10/x/30', FAN[1], FAN[2])).toBe('"warm 10/x/30" needs three or four numbers split by /, such as warm 10/25/40.');
    expect(e('5', 'warm 0/5/2000000', FAN[1], FAN[2])).toBe('Keep the numbers between −1000000 and 1000000.');
    expect(e('5', 'warm 0/30/20', FAN[1], FAN[2])).toBe('The corners of warm must not go backwards (a ≤ b ≤ c).');
    expect(e('5', 'warm 0/30/20/40', FAN[1], FAN[2])).toBe('The corners of warm must not go backwards (a ≤ b ≤ c ≤ d).');
    expect(e('5', 'warm 5/5/5', FAN[1], FAN[2])).toBe('warm has zero width; make its first and last corners different.');
    expect(e('5', 'warm 0/5/10, Warm 5/10/15', FAN[1], FAN[2])).toBe('The input set name Warm is used twice.');
    expect(e('5', 'a 0/5/10, b 5/5/15', FAN[1], FAN[2])).toBe('b starts with a vertical side (a = b) inside the input range; only a set at the left end (0) may do that.');
    expect(e('5', 'a 0/5/5, b 5/10/15', FAN[1], FAN[2])).toBe('a ends with a vertical side inside the input range; only a set at the right end (15) may do that.');
    expect(e('5', FAN[0], 'slow 0/0/50, fast 50/50/100', FAN[2])).toBe('fast starts with a vertical side (a = b) inside the output range; only a set at the left end (0) may do that.');
    expect(e('5', FAN[0], FAN[1], '')).toBe('Type each rule as input>output, such as cold>slow, warm>medium.');
    expect(e('5', FAN[0], FAN[1], Array.from({ length: 13 }, () => 'cold>slow').join(', '))).toBe('Use at most 12 rules.');
    expect(e('5', FAN[0], FAN[1], 'cold slow')).toBe('"cold slow" is not a rule; write input>output, such as cold>slow.');
    expect(e('5', FAN[0], FAN[1], 'icy>slow')).toBe('The rule icy>slow uses icy, which is not an input set.');
    expect(e('5', FAN[0], FAN[1], 'cold>zoom')).toBe('The rule cold>zoom uses zoom, which is not an output set.');
    expect(e('5', FAN[0], FAN[1], 'cold>slow, Cold>Slow')).toBe('The rule cold>slow is written twice.');
  });
});
