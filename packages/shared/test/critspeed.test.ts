import { describe, expect, it } from 'vitest';
import { CRITSPEED_EXAMPLES, fmtCritSpeed, parseCritSpeed, shaftInfluence, solveCritSpeed, type CritSpeedFields } from '../src/critspeed';

const base = CRITSPEED_EXAMPLES[1]!.fields;
const run = (f: Partial<CritSpeedFields>) => {
  const p = parseCritSpeed({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCritSpeed(p.values);
};

describe('Critical speed of a shaft', () => {
  it('one disc in the middle: sag WL³/48EI and ω = √(g/y)', () => {
    const r = run(CRITSPEED_EXAMPLES[0]!.fields);
    const EI = (200e9 * Math.PI * 0.025 ** 4) / 64;
    const y = (20 * 9.81) / (48 * EI);
    expect(r.sag[0]).toBeCloseTo(y * 1000, 9);
    for (const n of [r.exact, r.rayleigh, r.dunkerley]) expect(n).toBeCloseTo((30 / Math.PI) * Math.sqrt(9.81 / y), 6);
    expect(r.answer).toMatch(/With one disc all methods agree\.$/);
  });

  it('sag from adding up the bending moment twice', () => {
    const [L, a, EI, n] = [2, 0.7, 5000, 4000];
    const h = L / n;
    // y'' = −M/EI with y(0) = 0; the slope at the start is chosen so that y(L) = 0.
    const curve = (slope: number) => {
      let [y, s] = [0, slope];
      const out = [0];
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * h;
        const M = ((L - a) / L) * x - Math.max(0, x - a);
        y += h * (s - (M / EI) * (h / 2));
        s -= (M / EI) * h;
        out.push(y);
      }
      return out;
    };
    const free = curve(0);
    const good = curve(-free[n]! / L);
    for (const x of [0.2, 0.7, 1, 1.9]) expect(shaftInfluence(x, a, L, EI) * 1e6).toBeCloseTo(good[Math.round(x / h)]! * 1e6, 2);
  });

  it('random shafts: two discs against the quadratic, and Dunkerley ≤ exact ≤ Rayleigh', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const span = 0.5 + 3 * rnd();
      const n = 1 + Math.floor(rnd() * 4);
      const discs = Array.from({ length: n }, () => ({ mass: 1 + 90 * rnd(), at: span * (0.03 + 0.94 * rnd()) })).sort((p, q) => p.at - q.at);
      const r = solveCritSpeed({ diameter: 20 + 60 * rnd(), span, modulus: 200, speed: 1000, discs });
      expect(r.dunkerley).toBeLessThanOrEqual(r.exact * (1 + 1e-9));
      expect(r.exact).toBeLessThanOrEqual(r.rayleigh * (1 + 1e-9));
      expect(r.withShaft).toBeLessThan(Math.min(r.dunkerley, r.bare));
      if (n !== 2) continue;
      const [p, q] = discs as [(typeof discs)[0], (typeof discs)[0]];
      const [a, b, c] = [shaftInfluence(p.at, p.at, span, r.stiffness) * p.mass, shaftInfluence(q.at, q.at, span, r.stiffness) * q.mass, shaftInfluence(p.at, q.at, span, r.stiffness) ** 2 * p.mass * q.mass];
      const big = (a + b + Math.sqrt((a - b) ** 2 + 4 * c)) / 2;
      expect(r.exact / ((30 / Math.PI) / Math.sqrt(big))).toBeCloseTo(1, 9);
    }
  });

  it('the bare shaft and the speeds to keep out of', () => {
    const r = run({});
    const d = 0.04;
    expect(r.bare).toBeCloseTo((30 / Math.PI) * (Math.PI / 1.2) ** 2 * Math.sqrt((200e9 * d * d) / (16 * 7850)), 6);
    expect(run({ speed: '100' }).verdict).toBe('below');
    expect(run({ speed: fmtCritSpeed(r.exact) }).verdict).toBe('close');
    expect(run({ speed: '9000' }).verdict).toBe('above');
  });

  it('clear mistakes', () => {
    const err = (f: Partial<CritSpeedFields>) => parseCritSpeed({ ...base, ...f }).error;
    expect(err({ diameter: '0' })).toBe('The diameter is 1 to 1000 mm.');
    expect(err({ span: '30' })).toBe('The length between the bearings is 0.05 to 20 m.');
    expect(err({ modulus: '' })).toBe('Young’s modulus is 1 to 1000 GPa (steel: about 200).');
    expect(err({ speed: '-5' })).toBe('The running speed is 0 to 200000 rpm.');
    expect(err({ discs: '' })).toBe('Type 1 to 4 discs as kg@m, such as 30@0.3 50@0.8.');
    expect(err({ discs: '30' })).toBe('"30" is not a disc. Write its mass in kg, @ and its place in m, such as 30@0.3.');
    expect(err({ discs: '0@0.3' })).toBe('Each disc has 0.1 to 10000 kg.');
    expect(err({ discs: '30@1.2' })).toBe('The disc at 1.2 m is not between the bearings (0 to 1.2 m).');
    expect(err({ discs: '30@0.3 20@0.30' })).toBe('Two discs sit at 0.30 m. Add their masses into one.');
  });
});
