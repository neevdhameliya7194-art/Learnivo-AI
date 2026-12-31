import { describe, expect, it } from 'vitest';
import { MCCABE_EXAMPLES, mccabeTrade, mccabeVapour, parseMccabe, solveMccabe, type MccabeFields } from '../src/mccabe';

const base = MCCABE_EXAMPLES[0]!.fields;
const run = (t: Partial<MccabeFields>) => {
  const p = parseMccabe({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveMccabe(p.values);
};

describe('McCabe–Thiele', () => {
  it('benzene and toluene, boiling feed', () => {
    const r = run({});
    expect(r.pinch.x).toBeCloseTo(0.5, 12);
    expect(r.pinch.y).toBeCloseTo(2.5 / 3.5, 12);
    expect(r.minReflux).toBeCloseTo(1.1, 10);
    expect(r.minStages).toBeCloseTo((2 * Math.log(19)) / Math.log(2.5), 12);
    expect(r.topShare).toBeCloseTo(0.5, 12);
    expect(r.answer).toBe(`${r.stages.length} ideal stages, counting the reboiler, with the feed on stage ${r.feedStage}. The smallest possible reflux ratio is 1.1.`);
  });

  it('agrees with flows balanced stage by stage from the bottom of the column', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let done = 0;
    for (let k = 0; k < 600; k++) {
      const t = { alpha: String(1.5 + 4 * rnd()), feed: String(0.3 + 0.4 * rnd()), top: String(0.8 + 0.19 * rnd()), bottom: String(0.01 + 0.19 * rnd()), q: String(1.3 * rnd()), reflux: String(0.5 + 6 * rnd()) };
      const p = parseMccabe(t);
      if (!p.values) continue;
      done++;
      const r = solveMccabe(p.values);
      const v = p.values;
      // Flows for 1 mole of feed.
      const D = r.topShare;
      const B = 1 - D;
      expect(D * v.top + B * v.bottom).toBeCloseTo(v.feed, 10);
      const L = v.reflux * D;
      const V = L + D;
      const Ls = L + v.q;
      const Vs = V - (1 - v.q);
      for (const s of r.stages.slice(0, -1)) {
        // Light part balanced over the top (above the feed) or over the bottom (below it).
        const balance = s.part === 'top' ? (L * s.x + D * v.top) / V : (Ls * s.x - B * v.bottom) / Vs;
        expect(s.below).toBeCloseTo(balance, 8);
        expect(mccabeVapour(v.alpha, s.x)).toBeCloseTo(s.y, 10);
        expect(s.below).toBeLessThan(s.y);
      }
      expect(r.stages.at(-1)!.x).toBeLessThanOrEqual(v.bottom + 1e-9);
      expect(r.exact).toBeLessThanOrEqual(r.stages.length + 1e-9);
      expect(r.exact).toBeGreaterThan(r.minStages - 1);
      expect(r.stages.length).toBeGreaterThanOrEqual(Math.ceil(r.minStages - 1e-6));
    }
    expect(done).toBeGreaterThan(250);
  });

  it('reaches the fewest stages at a very large reflux, and never ends at the smallest one', () => {
    const wide = run({ reflux: '100' });
    expect(wide.stages.length).toBe(Math.ceil(wide.minStages));
    expect(parseMccabe({ ...base, reflux: '1.1001' }).error).toMatch(/^This needs more than 40 stages/);
    const t = mccabeTrade(run({}).input);
    expect(t.map((x) => x.reflux / 1.1)).toEqual([1.05, 1.2, 1.5, 2, 4].map((x) => expect.closeTo(x, 9)));
    for (let i = 1; i < t.length; i++) expect(t[i]!.stages!).toBeLessThanOrEqual(t[i - 1]!.stages!);
  });

  it('all examples work', () => {
    for (const e of MCCABE_EXAMPLES) expect(run(e.fields).stages.length).toBeGreaterThan(3);
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<MccabeFields>) => parseMccabe({ ...base, ...t }).error;
    expect(bad({ alpha: '1' })).toBe('The relative volatility is from 1.1 to 20.');
    expect(bad({ top: '1' })).toBe('The top product is a mole fraction up to 0.999.');
    expect(bad({ bottom: '0' })).toBe('The bottom product is a mole fraction of 0.001 or more.');
    expect(bad({ feed: '0.96' })).toBe('The feed must lie between the bottom and the top product.');
    expect(bad({ q: '2' })).toBe('The feed quality q is from 0 (vapour) to 1.5 (cold liquid).');
    expect(bad({ reflux: '' })).toBe('The reflux ratio is above 0 and at most 100.');
    expect(bad({ reflux: '1' })).toBe('The reflux ratio must be more than the smallest possible one, 1.1.');
    expect(bad({ q: '0', feed: '0.5', bottom: '0.45', reflux: '3' })).toBe('With this feed the two operating lines do not meet between the products. Change q or the products.');
  });
});
