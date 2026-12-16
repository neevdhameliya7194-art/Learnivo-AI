import { describe, expect, it } from 'vitest';
import { MU0_MAGCIRCUIT, parseMagCircuit, solveMagCircuit, type MagMode } from '../src/magcircuit';

const run = (parts: string, turns: string, mode: MagMode, value: string) => {
  const p = parseMagCircuit(parts, turns, mode, value);
  expect(p.error).toBeUndefined();
  return solveMagCircuit(p.values!);
};

describe('magnetic circuits', () => {
  it('iron ring with a 1 mm gap: 0.5 mWb needs about 1114 A·t, mostly in the gap', () => {
    const r = run('iron 40 5 1000\ngap 0.1 5 1', '500', 'flux', '0.5');
    // S_iron = 0.4 ÷ (4π×10⁻⁷ × 1000 × 5×10⁻⁴) = 636 620; S_gap = 0.001 ÷ (4π×10⁻⁷ × 5×10⁻⁴) = 1 591 549.
    expect(r.parts[0]!.rel).toBeCloseTo(636619.8, 0);
    expect(r.parts[1]!.rel).toBeCloseTo(1591549.4, 0);
    expect(r.mmf).toBeCloseTo(1114.08, 1);
    expect(r.current).toBeCloseTo(2.22817, 4);
    expect(r.parts[1]!.share).toBeCloseTo(5 / 7, 6);
    expect(r.parts[0]!.b).toBeCloseTo(1, 9);
    expect(r.inductance).toBeCloseTo(0.112199, 5);
    expect(r.answer).toBe('MMF 1114 A·t: 2.228 A in 500 turns drives 0.5 mWb. The gap takes the largest share of the MMF, 71.43%.');
    expect(r.lines[2]).toBe('In series: ΣS = 2228000 A·t/Wb');
    expect(r.lines.at(-1)).toBe('Inductance L = N² ÷ ΣS = 500² ÷ 2228000 = 112.2 mH');
  });

  it('a toroid without a gap matches B = μ₀ μr N I ÷ l', () => {
    const r = run('core 50 4 800', '400', 'current', '0.5');
    const b = (MU0_MAGCIRCUIT * 800 * 400 * 0.5) / 0.5;
    expect(r.parts[0]!.b).toBeCloseTo(b, 9);
    expect(r.flux).toBeCloseTo(b * 4e-4, 12);
    expect(r.answer).toBe('Flux 0.1608 mWb from 200 A·t (400 turns × 0.5 A).');
  });

  it("Ampère's law and both directions agree on random circuits", () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 5);
      const text = Array.from({ length: n }, (_, i) => `p${i} ${(0.05 + rnd() * 80).toFixed(3)} ${(0.5 + rnd() * 20).toFixed(3)} ${1 + Math.floor(rnd() * 3000)}`).join('\n');
      const turns = String(1 + Math.floor(rnd() * 2000));
      const amps = (0.01 + rnd() * 10).toFixed(3);
      const a = run(text, turns, 'current', amps);
      // Σ H·l around the loop equals N I.
      const sumHl = a.parts.reduce((s, p) => s + p.h * (p.l / 100), 0);
      expect(sumHl / a.mmf).toBeCloseTo(1, 9);
      // The same flux in every part: B·A is constant.
      for (const p of a.parts) expect((p.b * p.a) / 1e4 / a.flux).toBeCloseTo(1, 9);
      // Going back from the flux gives the same current.
      const b = solveMagCircuit({ ...a.input, mode: 'flux', value: a.flux * 1000 });
      expect(b.current / Number(amps)).toBeCloseTo(1, 9);
      expect(a.parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1, 9);
      expect(a.inductance * Number(amps) / (Number(turns) * a.flux)).toBeCloseTo(1, 9);
    }
  });

  it('clear mistakes', () => {
    const err = (parts: string, turns = '100', mode: MagMode = 'flux', value = '1') => parseMagCircuit(parts, turns, mode, value).error;
    expect(err('')).toBe('Enter at least one part of the magnetic circuit.');
    expect(err(Array.from({ length: 9 }, (_, i) => `p${i} 1 1 1`).join('\n'))).toBe('Use at most 8 parts.');
    expect(err('iron 40 5')).toBe('Line 1: write a name, then the length (cm), the area (cm²) and μr.');
    expect(err('40 5 1000 2')).toBe('Line 1: start with a short name such as iron or gap.');
    expect(err('iron 40 5 1000\nIRON 1 1 1')).toBe('Line 2: the name "IRON" is used twice.');
    expect(err('iron 40 x 1000')).toBe('Line 1: "x" is not a number.');
    expect(err('iron 0 5 1000')).toBe('Line 1: keep the length between 0.001 and 10000 cm.');
    expect(err('iron 40 0 1000')).toBe('Line 1: keep the area between 0.001 and 10000 cm².');
    expect(err('gap 0.1 5 0.5')).toBe('Line 1: keep μr between 1 and 1000000 (1 for air).');
    expect(err('iron 40 5 1000', '2.5')).toBe('Enter the number of turns as a whole number from 1 to 100000.');
    expect(err('iron 40 5 1000', '100', 'flux', 'a')).toBe('Enter the flux (mWb) as a number.');
    expect(err('iron 40 5 1000', '100', 'flux', '0')).toBe('Keep the flux above 0 and at most 1000 mWb.');
    expect(err('iron 40 5 1000', '100', 'current', '')).toBe('Enter the coil current (A) as a number.');
    expect(err('iron 40 5 1000', '100', 'current', '2000')).toBe('Keep the current above 0 and at most 1000 A.');
    expect(err('iron, 40, 5, 1000', '100', 'current', '2')).toBeUndefined();
  });
});
