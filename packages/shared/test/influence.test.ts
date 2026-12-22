import { describe, expect, it } from 'vitest';
import { influenceMoment, influenceOrdinate, parseInfluence, solveInfluence, type InfluenceInput } from '../src/influence';

const run = (span: string, section: string, loads: string) => {
  const p = parseInfluence({ span, section, loads });
  if (!p.values) throw new Error(p.error);
  return solveInfluence(p.values);
};

/** Shear and moment at a section from equilibrium: reaction first, then cut the beam. */
const statics = (i: InfluenceInput, lead: number, a: number) => {
  const on = i.loads.map((l) => ({ p: l.p, x: lead - l.back })).filter((l) => l.x >= 0 && l.x <= i.span);
  const ra = on.reduce((s, l) => s + l.p * (i.span - l.x), 0) / i.span;
  const left = on.filter((l) => l.x < a);
  return { ra, v: ra - left.reduce((s, l) => s + l.p, 0), m: ra * a - left.reduce((s, l) => s + l.p * (a - l.x), 0) };
};

describe('Influence lines', () => {
  it('a single load: ab/L at the section, WL/4 at midspan', () => {
    const r = run('10', '4', '100');
    expect(r.peak).toBeCloseTo(2.4, 10);
    expect(r.moment).toMatchObject({ lead: 4 });
    expect(r.moment.value).toBeCloseTo(240, 9);
    expect(r.shear.value).toBeCloseTo(60, 9);
    expect(r.shearNeg.value).toBeCloseTo(-40, 9);
    expect(r.reaction.value).toBeCloseTo(100, 9);
    expect(r.absolute).toMatchObject({ x: 5, load: 0 });
    expect(r.absolute.value).toBeCloseTo(250, 9);
  });

  it('the textbook pair: two equal loads W a distance d apart give W(L − d/2)²/(2L)', () => {
    const r = run('12', '6', '80, 80 @ 3');
    expect(r.absolute.value).toBeCloseTo((80 * (12 - 1.5) ** 2) / 24, 9);
    expect([r.absolute.x, 12 - r.absolute.x].sort((a, b) => a - b)[0]).toBeCloseTo(6 - 0.75, 9);
    expect(r.moment.value).toBeCloseTo(80 * 3 + 80 * 1.5, 9);
  });

  it('a short span carries only one of two far-apart loads at a time', () => {
    const r = run('4', '2', '50, 50 @ 6');
    expect(r.moment.value).toBeCloseTo(50, 9);
    expect(r.absolute.value).toBeCloseTo(50, 9);
    expect(r.moment.at.filter(Boolean)).toHaveLength(1);
  });

  it('agrees with statics and a fine sweep for random trains', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const span = 5 + rnd() * 20;
      const section = span * (0.1 + 0.8 * rnd());
      let back = 0;
      const loads = Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => ({ p: 10 + rnd() * 90, back: i ? (back += 0.5 + rnd() * 5) : 0 }));
      const input = { span, section, loads };
      const r = solveInfluence(input);
      for (const [pos, k] of [[r.moment, 'm'], [r.shear, 'v'], [r.reaction, 'ra']] as const) {
        // A hair to the right puts the load standing on the section just past it.
        const st = statics(input, pos.lead + (k === 'v' ? 1e-7 : k === 'ra' ? 1e-9 : 0), section);
        if (k !== 'ra') expect(pos.value).toBeCloseTo(st[k], 3);
      }
      const top = { m: 0, v: 0, neg: 0, ra: 0, abs: 0 };
      for (let n = 0; n <= 600; n++) {
        const lead = (n / 600) * (span + back);
        const st = statics(input, lead, section);
        top.m = Math.max(top.m, st.m);
        top.v = Math.max(top.v, st.v);
        top.neg = Math.min(top.neg, st.v);
        top.ra = Math.max(top.ra, st.ra);
        for (const l of loads) if (lead - l.back > 0 && lead - l.back < span) top.abs = Math.max(top.abs, statics(input, lead, lead - l.back).m);
      }
      const near = (value: number, swept: number, slack: number) => {
        expect(value).toBeGreaterThanOrEqual(swept - 1e-6);
        expect(value - swept).toBeLessThan(slack);
      };
      near(r.moment.value, top.m, r.moment.value * 0.05 + 1);
      near(r.absolute.value, top.abs, r.absolute.value * 0.02 + 1);
      near(r.shear.value, top.v, 15);
      near(-r.shearNeg.value, -top.neg, 15);
      near(r.reaction.value, top.ra, 15);
      expect(r.absolute.value).toBeGreaterThanOrEqual(r.moment.value - 1e-6);
      expect(influenceMoment(input, r.absolute.lead, r.absolute.x)).toBeCloseTo(statics(input, r.absolute.lead, r.absolute.x).m, 6);
    }
  });

  it('ordinates: the shear line jumps by one at the section', () => {
    expect(influenceOrdinate('shear', 10, 4, 4, 'left')).toBeCloseTo(-0.4, 12);
    expect(influenceOrdinate('shear', 10, 4, 4, 'right')).toBeCloseTo(0.6, 12);
    expect(influenceOrdinate('moment', 10, 4, 7)).toBeCloseTo(1.2, 12);
    expect(influenceOrdinate('reaction', 10, 4, 0)).toBe(1);
    expect(influenceOrdinate('moment', 10, 4, 11)).toBe(0);
  });

  it('explains mistakes', () => {
    const e = (span: string, section: string, loads: string) => parseInfluence({ span, section, loads }).error;
    expect(e('0', '1', '5')).toBe('The span must be above 0 and at most 200 m.');
    expect(e('10', '10', '5')).toBe('The section must be between the supports, more than 0 and less than 10 m from A.');
    expect(e('10', '5', '')).toBe('Type the loads from the front, like 40, 60 @ 3, 60 @ 5.');
    expect(e('10', '5', '1,2@1,3@2,4@3,5@4,6@5,7@6')).toBe('Use at most 6 loads.');
    expect(e('10', '5', '40, x @ 3')).toBe('"x @ 3" is not a load. Write the kN, then @ and the metres behind the first load, like 60 @ 3.');
    expect(e('10', '5', '40 @ 2')).toBe('The first load leads the train, so it needs no distance.');
    expect(e('10', '5', '40, 60')).toBe('Say how far 60 is behind the first load, like 60 @ 3.');
    expect(e('10', '5', '40, 60 @ 3, 60 @ 2')).toBe('List the loads from the front to the back, each further behind than the one before.');
  });
});
