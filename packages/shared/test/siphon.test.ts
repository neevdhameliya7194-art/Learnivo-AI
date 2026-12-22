import { describe, expect, it } from 'vitest';
import { parseSiphon, solveSiphon } from '../src/siphon';

const base = { crest: '2', drop: '3', d: '50', kUp: '0', kDown: '0', rho: '1000', atm: '101.3', vapour: '2.34' };
const run = (f: Partial<typeof base>) => {
  const p = parseSiphon({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSiphon(p.values);
};
const error = (f: Partial<typeof base>) => parseSiphon({ ...base, ...f }).error;

describe('Siphon', () => {
  it('no losses: Torricelli speed, and the crest pressure falls by ρg(crest + drop)', () => {
    const r = run({});
    expect(r.v).toBeCloseTo(Math.sqrt(2 * 9.81 * 3), 12);
    expect(r.q).toBeCloseTo((Math.PI / 4) * 0.0025 * r.v, 14);
    expect(r.pCrest).toBeCloseTo(101300 - 9810 * 5, 6);
    expect(r.works).toBe(true);
  });

  it('losses slow the flow and raise the crest pressure when they come after the crest', () => {
    const [a, up, down] = [run({}), run({ kUp: '3' }), run({ kDown: '3' })];
    expect(up.v).toBeCloseTo(a.v / 2, 12);
    expect(down.v).toBeCloseTo(a.v / 2, 12);
    expect(up.pCrest).toBeCloseTo(a.pCrest, 6);
    expect(down.pCrest).toBeGreaterThan(a.pCrest);
  });

  it('energy balances and both limits put the crest exactly at the vapour pressure, for random siphons', () => {
    let seed = 13;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    let limits = 0;
    for (let t = 0; t < 500; t++) {
      const input = { crest: rnd(0, 9), drop: rnd(0.2, 9), d: rnd(0.01, 0.5), kUp: rnd(0, 6), kDown: rnd(0, 6), rho: rnd(700, 1300), atm: rnd(60000, 105000), vapour: rnd(0, 8000) };
      const r = solveSiphon(input);
      const g = 9.81;
      // Crest to outlet: head at the crest equals head at the outlet plus the loss between them.
      const crest = r.pCrest / (input.rho * g) + input.crest + r.v ** 2 / (2 * g);
      const outlet = input.atm / (input.rho * g) - input.drop + ((1 + input.kDown) * r.v ** 2) / (2 * g);
      expect(crest).toBeCloseTo(outlet, 9);
      expect(r.works).toBe(input.crest < r.maxCrest);
      if (r.maxCrest > 0) {
        expect(solveSiphon({ ...input, crest: r.maxCrest }).pCrest).toBeCloseTo(input.vapour, 5);
        limits++;
      }
      if (r.maxDrop > 0) expect(solveSiphon({ ...input, drop: r.maxDrop }).pCrest).toBeCloseTo(input.vapour, 5);
      expect(r.works).toBe(input.drop < r.maxDrop);
    }
    expect(limits).toBeGreaterThan(100);
  });

  it('says why a siphon fails', () => {
    const high = run({ crest: '11' });
    expect(high.works).toBe(false);
    expect(high.answer).toBe('This siphon does not work. The crest would need −36.04 kPa absolute, and the liquid boils at 2.34 kPa.');
    expect(high.lines[3]).toContain('A liquid cannot have a negative absolute pressure');
    expect(high.lines[5]).toBe('With this crest, no outlet works. Even at rest the liquid can rise only 10.09 m.');
    expect(run({ drop: '20', crest: '0' }).lines[4]).toContain('no crest above the surface works');
    expect(run({ crest: '7', atm: '100', vapour: '2.34' }).lines[3]).toContain('That is not above the vapour pressure of 2.34 kPa.');
  });

  it('mistakes', () => {
    expect(error({ crest: '-1' })).toBe('The crest must be 0 to 100 m above the surface.');
    expect(error({ drop: '0' })).toBe('The outlet must be below the surface, by up to 100 m. Otherwise nothing flows.');
    expect(error({ d: '' })).toBe('The pipe diameter must be 1 to 2000 mm.');
    expect(error({ kDown: '-2' })).toBe('Each loss coefficient must be 0 to 500. Use 0 for no losses.');
    expect(error({ rho: '1' })).toBe('The density must be 100 to 20000 kg/m³.');
    expect(error({ atm: '500' })).toBe('The atmospheric pressure must be 1 to 200 kPa.');
    expect(error({ vapour: '102' })).toBe('The vapour pressure must be 0 or more, and below the atmospheric pressure.');
  });
});
