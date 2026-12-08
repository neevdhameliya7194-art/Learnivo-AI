import { describe, expect, it } from 'vitest';
import { parseMachine, parseMix, showSeconds, solvePerf } from '../src/cpuperf';

const mix = 'ALU 50 1\nLoad 20 2\nStore 10 2\nBranch 20 3';

describe('CPU performance equation', () => {
  it('a four-class mix on a 2 GHz machine', () => {
    const classes = parseMix(mix).classes!;
    const r = solvePerf({ classes, ghz: 2, millions: 1000 });
    expect(r.cpi).toBeCloseTo(1.7, 12);
    expect(r.cycleNs).toBe(0.5);
    expect(r.time).toBeCloseTo(0.85, 12);
    expect(r.mips).toBeCloseTo(1176.47, 2);
    expect(r.cpiLine).toBe('Average CPI = Σ (share × CPI) = 0.5 × 1 + 0.2 × 2 + 0.1 × 2 + 0.2 × 3 = 1.7');
    expect(r.cycleLine).toBe('Clock cycle time = 1/clock rate = 1/(2 GHz) = 0.5 ns');
    expect(r.timeLine).toBe('CPU time = instructions × CPI × cycle time = 1000 × 10⁶ × 1.7 × 0.5 ns = 850 ms');
    expect(r.mipsLine).toBe('MIPS rating = clock rate/(CPI × 10⁶) = 2000 MHz/1.7 = 1176.5 MIPS');
    expect(r.shares.map((s) => Number(s.share.toFixed(2)))).toEqual([29.41, 23.53, 11.76, 35.29]);
    expect(r.biggestLine).toBe('Branch instructions are only 20% of the mix but take 35.294% of the time, the largest share, so speeding them up helps most.');
  });

  it('other mixes', () => {
    const one = solvePerf({ classes: parseMix('All 100 2.5').classes!, ghz: 4, millions: 2000 });
    expect(one.cpi).toBe(2.5);
    expect(one.time).toBeCloseTo(1.25, 12);
    expect(one.cpiLine).toBe('Average CPI = 2.5 (there is only one class)');
    expect(one.biggestLine).toBe('All the time goes to All instructions.');
    const two = solvePerf({ classes: parseMix('Arithmetic, 60%, 2; Memory, 40%, 1').classes!, ghz: 1, millions: 5 });
    expect(two.cpi).toBeCloseTo(1.6, 12);
    expect(two.timeLine).toContain('= 8 ms');
    expect(two.biggestLine).toBe('Arithmetic instructions take the largest share of the time, 75%, so speeding them up helps most.');
  });

  it('times are shown in a sensible unit', () => {
    expect(showSeconds(12.5)).toBe('12.5 s');
    expect(showSeconds(0.85)).toBe('850 ms');
    expect(showSeconds(0.00002)).toBe('20 µs');
    expect(showSeconds(5e-10)).toBe('0.5 ns');
  });

  it('reading mistakes', () => {
    expect(parseMix('').error).toContain('Type one instruction class per line');
    expect(parseMix('ALU 50').error).toBe('"ALU 50" is not a class. Write its name, its share in percent and its CPI, like Load 20 2.');
    expect(parseMix('ALU 50 1\nLoad 40 2').error).toBe('The shares add up to 90%, not 100%.');
    expect(parseMix('ALU 50 1\nalu 50 2').error).toBe('The class alu is listed twice.');
    expect(parseMix('ALU 100 0').error).toBe('ALU: the CPI must be more than 0 and at most 1000.');
    expect(parseMix('ALU 0 1\nLoad 100 2').error).toBe('ALU: the share must be more than 0 and at most 100 percent.');
    expect(parseMix('Floating point 25 4\nOther 75 1.33').classes).toEqual([
      { name: 'Floating point', percent: 25, cpi: 4 },
      { name: 'Other', percent: 75, cpi: 1.33 },
    ]);
    expect(parseMachine('2', '1,000')).toEqual({ ghz: 2, millions: 1000 });
    expect(parseMachine('0', '1000').error).toContain('clock rate in GHz');
    expect(parseMachine('fast', '1000').error).toContain('clock rate in GHz');
    expect(parseMachine('2', '').error).toContain('number of instructions in millions');
    expect(parseMachine('500', '1000').error).toBe('Use a clock rate of at most 100 GHz.');
  });

  it('random mixes: the CPI lies between the smallest and largest class CPI, shares add to 100%, and time scales as expected', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const k = 1 + Math.floor(rnd() * 6);
      const weights = Array.from({ length: k }, () => 1 + Math.floor(rnd() * 20));
      const total = weights.reduce((a, b) => a + b, 0);
      const classes = weights.map((w, i) => ({ name: `C${i}`, percent: (w / total) * 100, cpi: 1 + Math.floor(rnd() * 80) / 10 }));
      const ghz = 0.5 + rnd() * 4;
      const millions = 1 + rnd() * 5000;
      const r = solvePerf({ classes, ghz, millions });
      expect(r.cpi).toBeGreaterThanOrEqual(Math.min(...classes.map((c) => c.cpi)) - 1e-9);
      expect(r.cpi).toBeLessThanOrEqual(Math.max(...classes.map((c) => c.cpi)) + 1e-9);
      expect(r.shares.reduce((a, s) => a + s.share, 0)).toBeCloseTo(100, 8);
      // CPU time = instructions / (MIPS × 10⁶).
      expect(r.time).toBeCloseTo((millions * 1e6) / (r.mips * 1e6), 9);
      expect(solvePerf({ classes, ghz: ghz * 2, millions }).time).toBeCloseTo(r.time / 2, 9);
      expect(solvePerf({ classes, ghz, millions: millions * 3 }).time).toBeCloseTo(r.time * 3, 9);
    }
  });
});
