import { describe, expect, it } from 'vitest';
import { CIRCUIT_EXAMPLES, describe as describeNet, equivalent, parseCircuit, resistors, si, solveCircuit, type CircuitSolution, type Net } from '../src';

const net = (text: string): Net => {
  const r = parseCircuit(text);
  expect(r.error).toBeUndefined();
  return r.net!;
};
const solve = (text: string, volts: number) => solveCircuit(net(text), volts) as CircuitSolution;
const close = (a: number, b: number, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tol * Math.max(1, Math.abs(b)));

describe('parseCircuit', () => {
  it('reads series, parallel, brackets and k/M values, naming resistors in order', () => {
    const n = net('10 + (20 || 30)');
    expect(describeNet(n)).toBe('R1 + (R2 ∥ R3)');
    expect(resistors(n)).toEqual([
      { id: 'R1', ohms: 10 },
      { id: 'R2', ohms: 20 },
      { id: 'R3', ohms: 30 },
    ]);
    expect(resistors(net('4.7k + 2.2M ∥ 1M'))).toEqual([
      { id: 'R1', ohms: 4700 },
      { id: 'R2', ohms: 2_200_000 },
      { id: 'R3', ohms: 1_000_000 },
    ]);
    expect(describeNet(net('10Ω // 20 ohms'))).toBe('R1 ∥ R2');
  });

  it('parallel binds tighter than series, as in circuit notation', () => {
    close(equivalent(net('10 + 20 || 30')), 22);
    close(equivalent(net('(10 + 20) || 30')), 15);
  });

  it('merges nested groups of the same kind', () => {
    const n = net('(10 + 20) + 30');
    expect(n.kind === 'series' && n.parts.length).toBe(3);
  });

  it('explains what is wrong instead of guessing', () => {
    expect(parseCircuit('').error).toMatch(/Type a network/);
    expect(parseCircuit('10 + (20 || 30').error).toMatch(/not closed/);
    expect(parseCircuit('10 * 20').error).toMatch(/Use \+ for series/);
    expect(parseCircuit('10 + 0').error).toMatch(/above 0/);
    expect(parseCircuit('10 +').error).toMatch(/ends too early/);
    expect(parseCircuit(Array(13).fill('1').join(' + ')).error).toMatch(/Up to 12/);
  });
});

describe('solveCircuit', () => {
  it('solves the mixed example by hand-checkable steps', () => {
    const s = solve('10 + (20 || 30)', 12);
    close(s.totalOhms, 22);
    close(s.totalAmps, 12 / 22);
    const [r1, r2, r3] = s.results;
    close(r1!.amps, 12 / 22);
    close(r1!.volts, 120 / 22);
    close(r2!.volts, (12 / 22) * 12);
    close(r3!.volts, (12 / 22) * 12);
    close(r2!.amps + r3!.amps, 12 / 22); // KCL
    expect(s.frames[0]!.note).toContain('product over sum');
    expect(s.frames[0]!.note).toContain('= 12 Ω');
    expect(s.frames.some((f) => f.note.includes('I = V / R = 12 V / 22 Ω = 545 mA'))).toBe(true);
    expect(s.checks.join(' ')).toMatch(/Kirchhoff’s voltage law/);
    expect(s.checks.join(' ')).toMatch(/Kirchhoff’s current law/);
  });

  it('obeys Kirchhoff and energy conservation on every example', () => {
    for (const ex of CIRCUIT_EXAMPLES) {
      const s = solve(ex.text, ex.volts);
      const watts = s.results.reduce((t, r) => t + r.watts, 0);
      close(watts, ex.volts * s.totalAmps, 1e-9);
      for (const r of s.results) close(r.volts, r.amps * r.ohms, 1e-9); // Ohm's law per resistor
    }
    // Series: the same current everywhere, voltages add to the source.
    const ser = solve('100 + 220 + 330', 9);
    expect(new Set(ser.results.map((r) => r.amps.toFixed(12))).size).toBe(1);
    close(
      ser.results.reduce((t, r) => t + r.volts, 0),
      9,
    );
    // Parallel: the same voltage everywhere.
    const par = solve('20 || 30 || 60', 12);
    for (const r of par.results) close(r.volts, 12);
    close(par.totalOhms, 10);
  });

  it('a voltage divider gives V2 = V × R2 / (R1 + R2)', () => {
    const s = solve('4.7k + 10k', 5);
    close(s.results[1]!.volts, (5 * 10_000) / 14_700);
  });

  it('every frame says what it is about and builds up the known values', () => {
    const s = solve('100 + (220 || (100 + 330))', 24);
    for (const f of s.frames) {
      expect(f.note.length).toBeGreaterThan(20);
      expect(f.focus.length).toBeGreaterThan(0);
    }
    const last = s.frames.at(-1)!;
    expect(Object.keys(last.known).sort()).toEqual(['R1', 'R2', 'R3', 'R4']);
  });

  it('refuses a source voltage out of range', () => {
    expect(solveCircuit(net('10'), 0)).toEqual({ error: expect.stringMatching(/above 0/) });
    expect(solveCircuit(net('10'), 5000)).toEqual({ error: expect.stringMatching(/1000 V/) });
  });
});

describe('si', () => {
  it('formats with 3 significant figures and SI prefixes', () => {
    expect(si(0.000545, 'A')).toBe('545 µA');
    expect(si(4700, 'Ω')).toBe('4.7 kΩ');
    expect(si(12 / 22, 'A')).toBe('545 mA');
    expect(si(22, 'Ω')).toBe('22 Ω');
    expect(si(0.9999, 'V')).toBe('1 V');
    expect(si(2_200_000, 'Ω')).toBe('2.2 MΩ');
  });
});
