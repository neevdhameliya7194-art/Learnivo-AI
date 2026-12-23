import { describe, expect, it } from 'vitest';
import { parseFault, solveFault, type FaultPart } from '../src/faultlevel';

const run = (parts: string, base = '100') => {
  const p = parseFault({ base, parts });
  if (!p.values) throw new Error(p.error);
  return solveFault(p.values);
};

/** The same fault in ohms: every reactance is moved to the voltage at the fault. */
function byOhms(parts: FaultPart[]): number {
  let kv = 0;
  let x = 0;
  for (const p of parts) {
    if (p.kind === 'gen') {
      kv = p.kv;
      x = ((p.pct / 100) * kv ** 2) / p.mva / p.count;
    } else if (p.kind === 'grid') {
      kv = p.kv;
      x = kv ** 2 / p.level / p.count;
    } else if (p.kind === 'tr') {
      x = x * (p.kv2 / p.kv1) ** 2 + ((p.pct / 100) * p.kv2 ** 2) / p.mva / p.count;
      kv = p.kv2;
    } else x += p.ohm / p.count;
  }
  return kv / Math.sqrt(3) / x;
}

describe('Fault level by the per-unit method', () => {
  it('a worked example: generator, transformer and line', () => {
    const r = run('gen 100 11 20\ntr 100 11/132 10\nline 17.424');
    expect(r.buses.map((b) => Number(b.x.toFixed(6)))).toEqual([0.2, 0.1, 0.1]);
    expect(r.buses[0]!.mva).toBeCloseTo(500, 9);
    expect(r.buses[0]!.ka).toBeCloseTo(500 / (Math.sqrt(3) * 11), 9);
    expect(r.buses[2]!.mva).toBeCloseTo(250, 9);
    expect(r.answer).toBe('Three-phase fault at the end, 132 kV: 1.093 kA, a fault level of 250 MVA (X = 0.4 pu).');
  });

  it('changes ratings to the base and halves equal parts side by side', () => {
    const r = run('gen 25 11 15 x2\ntr 50 11/33 8', '50');
    expect(r.buses[0]!.x).toBeCloseTo(0.15, 12);
    expect(r.lines[0]).toBe('Generator: 0.15 × 50 ÷ 25 = 0.3 pu, and 2 side by side give 0.15 pu.');
    expect(r.buses[1]!.total).toBeCloseTo(0.23, 12);
  });

  it('a grid behaves like its fault level', () => {
    expect(run('grid 2000 132').buses[0]!.mva).toBeCloseTo(2000, 9);
  });

  it('agrees with ohms, and the base makes no difference (500 random systems)', () => {
    let seed = 8;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pickN = (xs: number[]) => xs[Math.floor(rnd() * xs.length)]!;
    for (let t = 0; t < 500; t++) {
      let kv = pickN([6.6, 11, 33, 132]);
      const rows = [rnd() < 0.5 ? `gen ${pickN([10, 25, 60])} ${kv} ${pickN([12, 15, 22])} x${1 + Math.floor(rnd() * 3)}` : `grid ${pickN([500, 1500])} ${kv}`];
      for (let i = 0; i < Math.floor(rnd() * 6); i++) {
        if (rnd() < 0.5) {
          const to = pickN([0.4, 11, 33, 220]);
          rows.push(`tr ${pickN([5, 20, 50])} ${kv}/${to} ${pickN([5, 8, 12.5])} x${1 + Math.floor(rnd() * 2)}`);
          kv = to;
        } else rows.push(`line ${pickN([0.5, 3, 20])} x${1 + Math.floor(rnd() * 2)}`);
      }
      const a = run(rows.join('\n'), '100');
      const b = run(rows.join('\n'), '37');
      expect(a.buses.at(-1)!.ka / byOhms(a.input.parts)).toBeCloseTo(1, 10);
      expect(b.buses.at(-1)!.ka / a.buses.at(-1)!.ka).toBeCloseTo(1, 10);
      // Farther from the source the fault level only falls.
      a.buses.forEach((x, i) => i && expect(x.mva).toBeLessThan(a.buses[i - 1]!.mva));
    }
  });

  it('clear mistakes', () => {
    const e = (parts: string, base = '100') => parseFault({ base, parts }).error;
    expect(e('gen 100 11 20', '0')).toBe('The base must be 0.1 to 10000 MVA.');
    expect(e('')).toBe('Type the parts, one on each line. Begin with gen or grid.');
    expect(e('line 5')).toBe('The first part must be gen or grid, because it feeds the fault.');
    expect(e('gen 100 11 20\ngen 100 11 20')).toBe('Line 2: only the first part can be gen or grid. Then come tr and line.');
    expect(e('gen 100 11')).toBe('Line 1: write gen, MVA, kV and percent reactance, such as gen 100 11 20.');
    expect(e('grid 100')).toBe('Line 1: write grid, fault level in MVA and kV, such as grid 2000 132.');
    expect(e('gen 100 11 20\ntr 50 11 10')).toBe('Line 2: write tr, MVA, both kV and percent reactance, such as tr 50 11/132 10.');
    expect(e('gen 100 11 20\ntr 50 33/132 10')).toBe('Line 2: the transformer starts at 33 kV, but the part before it ends at 11 kV.');
    expect(e('gen 100 11 20\nline')).toBe('Line 2: write line and its reactance in ohms, such as line 20.');
    expect(e('gen 100 11 20\ncable 3')).toBe('Line 2: "cable" is not known. Use gen, grid, tr or line.');
    expect(e('gen 100 11 20 x11')).toBe('Line 1: use x1 to x10 for equal parts side by side.');
    expect(e(['gen 100 11 20', ...Array(8).fill('line 1')].join('\n'))).toBe('Use at most 8 parts.');
  });
});
