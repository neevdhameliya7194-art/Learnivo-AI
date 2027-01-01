import { describe, expect, it } from 'vitest';
import { MILLMAN_LIMITS, millmanLabel, millmanShow, parseMillman, solveMillman } from '../src/millman';
import { practiceSet } from '../src/labPractice';

const run = (text: string) => {
  const p = parseMillman(text);
  if (!p.values) throw new Error(p.error);
  return solveMillman(p.values);
};

describe('Parallel sources: Millman’s theorem', () => {
  it('12 V/2 Ω and 6 V/3 Ω across 6 Ω share 8 V', () => {
    const r = run('12/2, 6/3, 0/6');
    expect(r.sumShortCurrent).toBeCloseTo(8, 9);
    expect(r.sumConductance).toBeCloseTo(1, 9);
    expect(r.voltage).toBe(8);
    expect(r.equivalentResistance).toBe(1);
    expect(r.branches.map((b) => b.current)).toEqual([2, -0.666666667, -1.333333333]);
    expect(r.branches.map((b) => b.role)).toEqual(['feeds 2 A into the bus', 'takes 0.6667 A from the bus (it is being charged)', 'takes 1.333 A from the bus']);
    expect(r.emfPower).toBeCloseTo(20, 6);
    expect(r.heat).toBeCloseTo(20, 6);
    expect(r.answer).toBe('The common voltage is V = ΣE/R ÷ ΣG = 8 A ÷ 1 S = 8 V. Branch 1 (12 V, 2 Ω) feeds 2 A into the bus; branch 2 (6 V, 3 Ω) takes 0.6667 A from the bus (it is being charged); branch 3 (6 Ω) takes 1.333 A from the bus. Seen from the bus, the whole set equals one 8 V source behind 1 Ω.');
    expect(r.steps).toEqual([
      'Conductances G = 1/R: 0.5, 0.3333, 0.1667 S; ΣG = 1 S.',
      'Short-circuit currents E/R: 6, 2, 0 A; ΣE/R = 8 A.',
      'Millman: V = ΣE/R ÷ ΣG = 8 ÷ 1 = 8 V.',
      'Equivalent resistance = 1/ΣG = 1 Ω, so the bus behaves as 8 V behind 1 Ω.',
      'Branch currents I = (E − V)/R: 2, −0.6667, −1.333 A; they add up to 0 (KCL).',
      'Power check: the EMFs deliver 20 W in total and the resistances turn 20 W into heat.',
    ]);
    expect(r.branches[1]!.line).toBe('Branch 2 (6 V, 3 Ω): I = (6 − 8)/3 = −0.6667 A, so it takes 0.6667 A from the bus (it is being charged); EMF power −4 W, heat 1.333 W.');
    expect(r.branches[2]!.line).toBe('Branch 3 (6 Ω): I = (0 − 8)/6 = −1.333 A, so it takes 1.333 A from the bus; heat 10.67 W.');
  });

  it('equal batteries share the load equally', () => {
    const r = run('12/1, 12/1, 0/5');
    expect(r.voltage).toBeCloseTo(120 / 11, 8);
    expect(r.branches[0]!.current).toBe(r.branches[1]!.current);
    expect(r.branches[0]!.current * 2).toBeCloseTo(-r.branches[2]!.current, 8);
  });

  it('a branch whose EMF equals the bus voltage carries no current, and a reversed source still delivers power', () => {
    const r = run('10/5, -5/10, 0/10, 20/4');
    expect(r.voltage).toBe(10);
    expect(r.branches[0]!.current).toBe(0);
    expect(r.branches[0]!.role).toBe('carries no current');
    expect(r.branches[1]!.current).toBe(-1.5);
    expect(r.branches[1]!.emfPower).toBe(7.5);
    expect(r.branches[1]!.role).toBe('takes 1.5 A from the bus');
    expect(r.branches[1]!.line).toBe('Branch 2 (−5 V, 10 Ω): I = (−5 − 10)/10 = −1.5 A, so it takes 1.5 A from the bus; EMF power 7.5 W, heat 22.5 W.');
  });

  it('a negative bus voltage is bracketed in the working', () => {
    const r = run('−12/4; 0/4');
    expect(r.voltage).toBe(-6);
    expect(r.branches[0]!.line).toBe('Branch 1 (−12 V, 4 Ω): I = (−12 − (−6))/4 = −1.5 A, so it takes 1.5 A from the bus; EMF power 18 W, heat 9 W.');
    expect(r.answer).toContain('equals one −6 V source behind 2 Ω.');
  });

  it('one source and one resistor is the voltage divider', () => {
    const r = run('9/3, 0/6');
    expect(r.voltage).toBe(6);
    expect(r.branches.map((b) => b.current)).toEqual([1, -1]);
  });

  it('agrees with superposition, KCL and the power balance on random circuits', () => {
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const branches = Array.from({ length: n }, (_, i) => ({ emf: i === 0 ? 5 + Math.floor(rnd() * 40) : rnd() < 0.3 ? 0 : Math.floor(rnd() * 80) - 40, resistance: 1 + Math.floor(rnd() * 50) / 2 }));
      const r = solveMillman({ branches });
      // Superposition: each source alone sees its own resistance in series with all the others in parallel.
      let v = 0;
      branches.forEach((b, i) => {
        if (b.emf === 0) return;
        const others = branches.filter((_, j) => j !== i);
        const rp = 1 / others.reduce((s, o) => s + 1 / o.resistance, 0);
        v += (b.emf * rp) / (rp + b.resistance);
      });
      expect(r.voltage).toBeCloseTo(v, 6);
      expect(r.branches.reduce((s, b) => s + b.current, 0)).toBeCloseTo(0, 6);
      expect(r.emfPower).toBeCloseTo(r.heat, 4);
      expect(r.equivalentResistance).toBeLessThanOrEqual(Math.min(...branches.map((b) => b.resistance)));
      for (const b of r.branches) expect(b.emf - b.current * b.resistance).toBeCloseTo(r.voltage, 6);
    }
  });

  it('labels and number display', () => {
    expect(millmanLabel({ emf: 0, resistance: 6 })).toBe('6 Ω');
    expect(millmanLabel({ emf: -5, resistance: 0.5 })).toBe('−5 V, 0.5 Ω');
    expect(millmanShow(-2 / 3)).toBe('−0.6667');
    expect(millmanShow(0.1 + 0.2)).toBe('0.3');
    expect(millmanShow(-0)).toBe('0');
  });

  it('accepts commas, semicolons, new lines and a proper minus sign', () => {
    expect(parseMillman('12/2; −6/3\n0 / 6').values).toEqual({ branches: [{ emf: 12, resistance: 2 }, { emf: -6, resistance: 3 }, { emf: 0, resistance: 6 }] });
    expect(parseMillman(Array.from({ length: MILLMAN_LIMITS.maxBranches }, () => '5/1').join(',')).values!.branches).toHaveLength(6);
  });

  it('explains every mistake', () => {
    const count = 'Type 2 to 6 branches as EMF/resistance separated by commas, such as 12/2, 6/3, 0/6. Use 0 for the EMF of a plain resistor.';
    const res = 'Every branch needs a resistance above 0 and up to 10000 Ω. An ideal source with no resistance would fix the bus voltage on its own.';
    expect(parseMillman('').error).toBe(count);
    expect(parseMillman('12/2').error).toBe(count);
    expect(parseMillman('1/1,1/1,1/1,1/1,1/1,1/1,1/1').error).toBe(count);
    expect(parseMillman('12/2, x/3').error).toBe('"x/3" is not a branch. Write each branch as EMF/resistance, such as 12/2 or −6/3.');
    expect(parseMillman('12/2, 6').error).toBe('"6" is not a branch. Write each branch as EMF/resistance, such as 12/2 or −6/3.');
    expect(parseMillman('12/2/3, 6/1').error).toBe('"12/2/3" is not a branch. Write each branch as EMF/resistance, such as 12/2 or −6/3.');
    expect(parseMillman('900/2, 6/3').error).toBe('Keep every EMF between −500 and 500 V.');
    expect(parseMillman('12/0, 6/3').error).toBe(res);
    expect(parseMillman('12/2, 6/-3').error).toBe(res);
    expect(parseMillman('12/2, 6/20000').error).toBe(res);
    expect(parseMillman('0/2, 0/3').error).toBe('At least one branch needs an EMF, or nothing drives the circuit.');
  });

  it('practice questions are answerable and match the solver', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const q of practiceSet(seed, 5, ['millman'])) {
        expect(q.kind).toBe('number');
        if (q.kind !== 'number' || q.value === undefined || q.tolerance === undefined) throw new Error('not a numeric question');
        expect(Number.isFinite(q.value)).toBe(true);
        expect(Math.abs(Number(q.answer) - q.value)).toBeLessThanOrEqual(q.tolerance);
        const m = q.prompt[0]!.match(/across a (\d+) Ω load\. The first has an EMF of (\d+) V and (\d+) Ω internal resistance; the second has (\d+) V and (\d+) Ω\./)!;
        const [rl, e1, r1, e2, r2] = m.slice(1).map(Number) as [number, number, number, number, number];
        const v = (e1 / r1 + e2 / r2) / (1 / r1 + 1 / r2 + 1 / rl);
        const expected = q.ask.startsWith('Voltage') ? v : q.ask.startsWith('Current the first') ? (e1 - v) / r1 : q.ask.startsWith('Current through') ? v / rl : 1 / (1 / r1 + 1 / r2 + 1 / rl);
        expect(q.value).toBeCloseTo(expected, 6);
      }
    }
  });
});
