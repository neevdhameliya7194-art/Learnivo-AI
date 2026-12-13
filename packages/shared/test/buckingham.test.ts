import { describe, expect, it } from 'vitest';
import { buckinghamDimText, buckinghamFrac, buckinghamFracValue, parseBuckingham, solveBuckingham } from '../src/buckingham';

const run = (vars: string, rep: string) => {
  const r = parseBuckingham(vars, rep);
  if (!r.values) throw new Error(r.error);
  return solveBuckingham(r.values);
};

const DRAG = 'F: M L T^-2\nρ: M L^-3\nV: L T^-1\nD: L\nμ: M L^-1 T^-1';
const PIPE = 'Δp: M L^-1 T^-2\nℓ: L\nμ: M L^-1 T^-1\nε: L\nD: L\nV: L T^-1\nρ: M L^-3';

describe('Buckingham π theorem', () => {
  it('drag on a sphere: F/(ρ V² D²) and μ/(ρ V D)', () => {
    const r = run(DRAG, 'ρ V D');
    expect(r.rank).toBe(3);
    expect(r.groups.map((g) => g.text)).toEqual(['F/(ρ V² D²)', 'μ/(ρ V D)']);
    expect(r.answer).toBe('2 π groups: π1 = F/(ρ V² D²), π2 = μ/(ρ V D).');
    expect(r.steps[0]).toBe('Dimensions: F [M L T⁻²], ρ [M L⁻³], V [L T⁻¹], D [L], μ [M L⁻¹ T⁻¹].');
    expect(r.steps[1]).toBe('5 variables, and the dimension matrix (M, L, T) has rank 3, so there are 5 − 3 = 2 π groups.');
    expect(r.steps[3]).toBe('π1 = F · ρ^−1 V^−2 D^−2: setting each power of M, L, T to zero gives ρ: −1, V: −2, D: −2, so π1 = F/(ρ V² D²).');
    expect(r.steps[5]).toBe('So F/(ρ V² D²) = φ(μ/(ρ V D)).');
  });

  it('pipe flow: four groups, chosen automatically', () => {
    const r = run(PIPE, '');
    expect(r.auto).toBe(true);
    expect(r.repeating).toEqual(['D', 'V', 'ρ']);
    expect(r.groups.map((g) => g.text)).toEqual(['Δp/(V² ρ)', 'ℓ/D', 'μ/(D V ρ)', 'ε/D']);
    expect(r.steps[2]).toBe('Repeating variables (chosen automatically): D, V, ρ. Together they hold every dimension used, and none can be made from the others.');
  });

  it('pendulum: a fractional power and a lone group', () => {
    const r = run('t: T\nm: M\nℓ: L\ng: L T^-2', 'm ℓ g');
    expect(r.groups).toHaveLength(1);
    expect(r.groups[0]!.text).toBe('(t g^(1/2))/ℓ^(1/2)');
    expect(r.groups[0]!.exps.map(buckinghamFrac)).toEqual(['0', '−1/2', '1/2']);
    expect(r.steps[3]).toBe('π1 = t · m^0 ℓ^(−1/2) g^(1/2): setting each power of M, L, T to zero gives m: 0, ℓ: −1/2, g: 1/2, so π1 = (t g^(1/2))/ℓ^(1/2).');
    expect(r.steps[r.steps.length - 1]).toBe('So (t g^(1/2))/ℓ^(1/2) is a constant.');
  });

  it('two dimensions only, temperature, and dimensionless variables', () => {
    const r = run('h: M T^-3 Θ^-1\nk: M L T^-3 Θ^-1\nD: L\nV: L T^-1\nρ: M L^-3\nμ: M L^-1 T^-1\nc: L^2 T^-2 Θ^-1', 'k D V ρ');
    expect(r.rank).toBe(4);
    // Nusselt, Reynolds and Péclet numbers (worked by hand: c k^−1 D V ρ).
    expect(r.groups.map((g) => g.text)).toEqual(['(h D)/k', 'μ/(D V ρ)', '(c D V ρ)/k']);
    const two = run('s: L\nv: L T^-1\nt: T\nα: 1', '');
    expect(two.rank).toBe(2);
    expect(two.groups.map((g) => g.text)).toEqual(['s/(v t)', 'α']);
    expect(buckinghamDimText([0, 0, 0, 0])).toBe('1');
    expect(buckinghamDimText([1, -1, -2, 0])).toBe('M L⁻¹ T⁻²');
  });

  it('random problems: every group is dimensionless and the count is n − rank', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const bank = ['M L T^-2', 'M L^-3', 'L T^-1', 'L', 'M L^-1 T^-1', 'T', 'M', 'L T^-2', 'L^2 T^-1', 'M L^-1 T^-2', 'T^-1', 'M T^-2', 'L^3 T^-1', 'M L^2 T^-3'];
    let checked = 0;
    for (let k = 0; k < 300; k++) {
      const n = 3 + Math.floor(rnd() * 5);
      const lines = Array.from({ length: n }, (_, i) => `v${i}: ${bank[Math.floor(rnd() * bank.length)]}`);
      const p = parseBuckingham(lines.join('\n'), '');
      if (!p.values) continue;
      const r = solveBuckingham(p.values);
      checked++;
      expect(r.groups).toHaveLength(n - r.rank);
      for (const g of r.groups) {
        const base = p.values.vars.find((v) => v.name === g.base)!;
        for (let d = 0; d < 4; d++) {
          let total = base.dims[d]!;
          r.repeating.forEach((nm, j) => {
            total += buckinghamFracValue(g.exps[j]!) * p.values!.vars.find((v) => v.name === nm)!.dims[d]!;
          });
          expect(Math.abs(total)).toBeLessThan(1e-12);
        }
      }
      expect(r.repeating).not.toContain(p.values.vars[0]!.name);
    }
    expect(checked).toBeGreaterThan(150);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseBuckingham('F: M L T^-2', '').error).toBe('List 2 to 10 variables, one per line, like "F: M L T^-2".');
    expect(parseBuckingham('F M L\nD: L', '').error).toBe('"F M L" needs a name, a colon and its dimensions, like "ρ: M L^-3".');
    expect(parseBuckingham('9F: M\nD: L', '').error).toBe('"9F" is not a usable name: start with a letter and use at most 8 letters or digits.');
    expect(parseBuckingham('F: M\nF: L', '').error).toBe('"F" is listed twice.');
    expect(parseBuckingham('F: M Q\nD: L', '').error).toBe('In "F": "Q" is not a dimension. Use M, L, T and Θ (or K) with powers, like M L^-1 T^-2.');
    expect(parseBuckingham('F: M^12\nD: L', '').error).toBe('In "F": powers must be between −9 and 9.');
    expect(parseBuckingham('F:\nD: L', '').error).toBe('"F" needs its dimensions after the colon (write 1 if it has none).');
    expect(parseBuckingham(DRAG, 'ρ V X').error).toBe('The repeating variable "X" is not in the list.');
    expect(parseBuckingham(DRAG, 'ρ V V').error).toBe('Each repeating variable should be named once.');
    expect(parseBuckingham('a: 1\nb: 1', '').error).toBe('Every variable is dimensionless, so there is nothing to analyse.');
    expect(parseBuckingham('m: M\nℓ: L\nt: T', '').error).toBe('The 3 variables are dimensionally independent (rank 3), so no dimensionless group can be formed. Add the variables the problem depends on.');
    expect(parseBuckingham('F: M L T^-2\nV: L T^-1\nD: L\nt: T', '').error).toBe('"F" (listed first, the dependent variable) has a dimension that the other variables cannot cancel, so it cannot be put in a dimensionless group. Add the variables it depends on.');
    expect(parseBuckingham(DRAG, 'ρ V').error).toBe('Choose exactly 3 repeating variables: the dimension matrix has rank 3.');
    expect(parseBuckingham(DRAG, 'F V D').error).toBe('"F" is the dependent variable (listed first): do not repeat it.');
    expect(parseBuckingham(DRAG, 'ρ μ V').error).toBe(undefined);
    expect(parseBuckingham('F: M L T^-2\nV: L T^-1\nD: L\nℓ: L\nρ: M L^-3', 'V D ℓ').error).toBe('V, D, ℓ are not dimensionally independent: one can be made from the others. Choose different repeating variables.');
    expect(parseBuckingham('F: M·L·T−2\nD: L\nρ: M L-3\nV: L T(-1)', '').values?.vars[0]!.dims).toEqual([1, 1, -2, 0]);
  });
});
