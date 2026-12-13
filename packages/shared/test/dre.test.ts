import { describe, expect, it } from 'vitest';
import { drePercent, parseDre, solveDre } from '../src/dre';

const run = (steps: string, field: string, kloc: string) => {
  const r = parseDre(steps, field, kloc);
  if (!r.values) throw new Error(r.error);
  return solveDre(r.values);
};

const FIVE = 'Requirements review 12\nDesign review 18\nCode inspection 30\nUnit test 25\nSystem test 15';

describe('Defect removal efficiency', () => {
  it('five steps, 10 defects after release, 20 KLOC', () => {
    const r = run(FIVE, '10', '20');
    expect(r.before).toBe(100);
    expect(r.total).toBe(110);
    expect(r.dre).toBeCloseTo(100 / 110, 12);
    expect(r.rows.map((x) => x.next)).toEqual([18, 30, 25, 15, 10]);
    expect(r.rows.map((x) => x.dre)).toEqual([12 / 30, 18 / 48, 30 / 55, 25 / 40, 15 / 25]);
    expect(r.weakest).toBe(1);
    expect(r.density).toBe(5.5);
    expect(r.deliveredDensity).toBe(0.5);
    expect(r.answer).toBe('DRE = 90.91%: 100 of 110 defects removed before release, 10 escaped to users (0.5 per KLOC).');
    expect(r.steps[0]).toBe('Defects found before release: E = 12 + 18 + 30 + 25 + 15 = 100. Found after release: D = 10.');
    expect(r.steps[1]).toBe('Overall DRE = E / (E + D) = 100 / (100 + 10) = 0.9091 = 90.91%.');
    expect(r.steps[2]).toBe('Requirements review: DRE = 12 / (12 + 18 found in Design review) = 40%.');
    expect(r.steps[6]).toBe('System test: DRE = 15 / (15 + 10 found after release) = 60%.');
    expect(r.steps[7]).toBe('Defect density = 110 / 20 KLOC = 5.5 per KLOC; delivered to users 10 / 20 = 0.5 per KLOC.');
    expect(r.steps[8]).toBe('Weakest filter: Design review (37.5%). Improving it catches defects earlier, where they are cheaper to fix.');
  });

  it('textbook check: 2 steps, E = 90 before release and 10 after gives 90%', () => {
    const r = run('Review 40; Testing 50', '10', '5');
    expect(r.dre).toBe(0.9);
    expect(drePercent(r.dre!)).toBe('90%');
    expect(r.rows[0]!.dre).toBeCloseTo(40 / 90, 12);
    expect(r.rows[1]!.dre).toBeCloseTo(50 / 60, 12);
    expect(r.weakest).toBe(0);
  });

  it('zero defects: undefined DRE handled, a step with nothing next is skipped', () => {
    const none = run('Review 0\nTest 0', '0', '1');
    expect(none.dre).toBeNull();
    expect(none.weakest).toBeNull();
    expect(none.rows.every((x) => x.dre === null)).toBe(true);
    expect(none.answer).toBe('No defects found before or after release: DRE is undefined. Defect density 0 per KLOC.');
    expect(none.steps).toHaveLength(5);
    expect(none.steps[2]).toBe('Review: nothing was found in it or in Test, so its DRE is undefined.');
    const perfect = run('Review 5\nTest 0', '0', '2');
    expect(perfect.dre).toBe(1);
    expect(perfect.rows[1]!.dre).toBeNull();
    expect(perfect.weakest).toBe(0);
    expect(perfect.answer).toBe('DRE = 100%: 5 of 5 defects removed before release, 0 escaped to users (0 per KLOC).');
  });

  it('random inputs: bounds, the overall formula and the weakest step agree with a direct count', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const steps = Array.from({ length: n }, (_, i) => ({ name: `S${i}`, found: Math.floor(rnd() * 60) }));
      const field = Math.floor(rnd() * 30);
      const r = solveDre({ steps, field, kloc: 1 + rnd() * 50 });
      const sum = steps.reduce((a, b) => a + b.found, 0);
      if (sum + field === 0) expect(r.dre).toBeNull();
      else expect(r.dre).toBeCloseTo(sum / (sum + field), 12);
      let best = Infinity;
      let at: number | null = null;
      for (let i = 0; i < n; i++) {
        const e = steps[i]!.found;
        const nx = i + 1 < n ? steps[i + 1]!.found : field;
        const d = e + nx === 0 ? null : e / (e + nx);
        expect(r.rows[i]!.dre).toBe(d);
        if (d !== null) {
          expect(d).toBeGreaterThanOrEqual(0);
          expect(d).toBeLessThanOrEqual(1);
          if (d < best) {
            best = d;
            at = i;
          }
        }
      }
      expect(r.weakest).toBe(at);
      // More escapes after release can only lower the overall DRE.
      const worse = solveDre({ steps, field: field + 5, kloc: 1 });
      if (r.dre !== null) expect(worse.dre!).toBeLessThan(r.dre + 1e-12);
    }
  });

  it('parses names with spaces and separators', () => {
    expect(parseDre('Design review: 18\nUnit test = 25', '3', '1.5').values).toEqual({
      steps: [
        { name: 'Design review', found: 18 },
        { name: 'Unit test', found: 25 },
      ],
      field: 3,
      kloc: 1.5,
    });
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseDre('Only 5', '1', '1').error).toBe('Give 2 to 8 review or test steps, one per line, like "Design review 18".');
    expect(parseDre(Array.from({ length: 9 }, (_, i) => `S${i} 1`).join('\n'), '1', '1').error).toBe('Give 2 to 8 review or test steps, one per line, like "Design review 18".');
    expect(parseDre('12\nTest 4', '1', '1').error).toBe('"12" needs a step name and then the number of defects found, like "Unit test 25".');
    expect(parseDre('A very long step name that goes on 4\nTest 4', '1', '1').error).toBe('The step name "A very long step name that goes on" is too long: use at most 24 characters.');
    expect(parseDre('Review x\nTest 4', '1', '1').error).toBe('The defects found in "Review" must be a whole number from 0 to 100,000.');
    expect(parseDre('Review 2.5\nTest 4', '1', '1').error).toBe('The defects found in "Review" must be a whole number from 0 to 100,000.');
    expect(parseDre('Test 3\ntest 4', '1', '1').error).toBe('The step "test" appears twice: give each step a different name.');
    expect(parseDre('Review 3\nTest 4', '-1', '1').error).toBe('The defects found after release must be a whole number from 0 to 100,000.');
    expect(parseDre('Review 3\nTest 4', '', '1').error).toBe('The defects found after release must be a whole number from 0 to 100,000.');
    expect(parseDre('Review 3\nTest 4', '1', '0').error).toBe('The size must be more than 0 and at most 100,000 KLOC.');
    expect(parseDre('Review 3\nTest 4', '1', '').error).toBe('The size must be more than 0 and at most 100,000 KLOC.');
  });
});
