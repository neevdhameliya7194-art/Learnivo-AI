import { describe, expect, it } from 'vitest';
import { mobiusAt, parseMobius, showCx, solveMobius, type CircleShape, type MbCx, type MobiusFields } from '../src/mobius';

const base: MobiusFields = { mode: 'image', a: '0', b: '1', c: '1', d: '0', shape: 'circle', centre: '1', radius: '1', lx: '0', ly: '1', l0: '1', z: ['0', '1', 'inf'], w: ['0', '1', 'inf'] };
const run = (f: Partial<MobiusFields>) => {
  const p = parseMobius({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveMobius(p.values);
};
const error = (f: Partial<MobiusFields>) => parseMobius({ ...base, ...f }).error;
/** Below 0: on the coloured side. */
const side = (s: CircleShape, p: MbCx) => (s.kind === 'line' ? s.k - s.x * p.re - s.y * p.im : (Math.hypot(p.re - s.centre.re, p.im - s.centre.im) - s.radius) * (s.inside ? 1 : -1));

describe('Möbius transformation', () => {
  it('textbook images', () => {
    expect(run({}).answer).toBe('The circle |z − 1| = 1 becomes the line u = 0.5. The inside goes to the side u > 0.5.');
    expect(run({ shape: 'line' }).answer).toBe('The line y = 1 becomes the circle |w + 0.5i| = 0.5. The side y > 1 goes to the inside.');
    // The Cayley map takes the upper half-plane to the unit disc.
    const cayley = run({ a: '1', b: '-i', c: '1', d: 'i', shape: 'line', l0: '0' });
    expect(cayley.answer).toBe('The line y = 0 becomes the circle |w| = 1. The side y > 0 goes to the inside.');
    expect(cayley.formula).toBe('w = (z − i) / (z + i)');
    expect(run({ centre: '0', radius: '2' }).answer).toBe('The circle |z| = 2 becomes the circle |w| = 0.5. The inside goes to the outside.');
    expect(run({ a: '2', b: '1+i', c: '0', d: '1' }).answer).toBe('The circle |z − 1| = 1 becomes the circle |w − (3 + i)| = 2. The inside goes to the inside.');
  });

  it('textbook problems with three points', () => {
    expect(run({ mode: 'points', z: ['inf', 'i', '0'], w: ['0', 'i', 'inf'] }).formula).toBe('w = −1 / z');
    const r = run({ mode: 'points', z: ['1', 'i', '-1'], w: ['i', '0', '-i'] });
    // w = (1 + iz) / (1 − iz)
    for (const z of [{ re: 0.3, im: 0.2 }, { re: -2, im: 1 }]) {
      const iz = { re: -z.im, im: z.re };
      const den = (1 - iz.re) ** 2 + iz.im ** 2;
      const want = { re: ((1 + iz.re) * (1 - iz.re) - iz.im * iz.im) / den, im: (iz.im * (1 - iz.re) + iz.im * (1 + iz.re)) / den };
      const got = mobiusAt(r.input.m, z)!;
      expect(got.re).toBeCloseTo(want.re, 10);
      expect(got.im).toBeCloseTo(want.im, 10);
    }
    expect(r.answer).toContain('The circle |z| = 1 becomes the line u = 0. The inside goes to the side u > 0.');
    expect(run({ mode: 'points' }).lines.at(-1)).toBe('Every point stays where it is.');
    expect(run({ mode: 'points', z: ['0', '1', '2'], w: ['1', '3', '5'] }).formula).toBe('w = 2z + 1');
  });

  it('random maps: points of the curve land on the image, both sides stay together, fixed points stay', () => {
    let seed = 9;
    const k = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    const cx = () => `${k(9) - 4}${k(2) ? '+' : '-'}${k(5)}i`;
    let done = 0;
    for (let t = 0; t < 600; t++) {
      const points = t % 3 === 0;
      const some = () => [cx(), cx(), k(3) ? cx() : 'inf'].sort(() => k(3) - 1) as [string, string, string];
      const p = parseMobius({ ...base, mode: points ? 'points' : 'image', a: cx(), b: cx(), c: k(4) ? cx() : '0', d: cx(), shape: k(2) ? 'circle' : 'line', centre: cx(), radius: String(1 + k(4)), lx: String(k(5) - 2), ly: String(k(5) - 2), l0: String(k(7) - 3), z: some(), w: some() });
      if (!p.values) continue;
      done++;
      const r = solveMobius(p.values);
      const s = r.from;
      for (let j = 0; j < 12; j++) {
        const on: MbCx = s.kind === 'circle' ? { re: s.centre.re + s.radius * Math.cos(j + 0.1), im: s.centre.im + s.radius * Math.sin(j + 0.1) } : { re: (s.x * s.k) / (s.x ** 2 + s.y ** 2) - s.y * (j - 5.3), im: (s.y * s.k) / (s.x ** 2 + s.y ** 2) + s.x * (j - 5.3) };
        const w = mobiusAt(p.values.m, on);
        if (w && Math.hypot(w.re, w.im) < 200) expect(Math.abs(side(r.to, w))).toBeLessThan(1e-5);
        const off: MbCx = { re: k(100) / 7 - 7, im: k(100) / 7 - 7 };
        const v = mobiusAt(p.values.m, off);
        if (v && Math.abs(side(s, off)) > 1e-3 && Math.abs(side(r.to, v)) > 1e-6) expect(side(r.to, v) < 0).toBe(side(s, off) < 0);
      }
      if (r.fixed !== 'all') for (const q of r.fixed) {
        const w = mobiusAt(p.values.m, q);
        if (q === null) expect(w).toBeNull();
        else expect(Math.hypot(w!.re - q.re, w!.im - q.im)).toBeLessThan(1e-5 * Math.max(1, Math.hypot(q.re, q.im)));
      }
      if (points) p.values.z.forEach((z, i) => {
        const [got, want] = [mobiusAt(p.values!.m, z), p.values!.w[i]!];
        if (want === null) expect(got === null || Math.hypot(got.re, got.im) > 1e8).toBe(true);
        else expect(Math.hypot(got!.re - want.re, got!.im - want.im)).toBeLessThan(1e-7);
      });
    }
    expect(done).toBeGreaterThan(450);
  });

  it('writes complex numbers', () => {
    expect([showCx({ re: 0, im: -1 }), showCx({ re: 1.5, im: 2 }), showCx({ re: -1, im: -1 }), showCx(null), showCx({ re: 0, im: 0 })]).toEqual(['−i', '1.5 + 2i', '−1 − i', '∞', '0']);
  });

  it('explains every mistake', () => {
    expect(error({ a: '1+' })).toBe('a is not a readable number. Write it like 2, −1.5, i or 1 − 2i.');
    expect(error({ a: '12j' })).toContain('a is not a readable number.');
    expect(error({ b: '2000' })).toBe('b is too large. Use numbers up to 1000.');
    expect(error({ c: '0' })).toBe('c and d are both 0, so this divides by zero.');
    expect(error({ a: '1', b: '2', c: '2', d: '4' })).toBe('a · d − b · c is 0, so every point goes to the same place. Change one of the numbers.');
    expect(error({ centre: 'x' })).toContain('The centre is not a readable number.');
    expect(error({ centre: '5000' })).toBe('The centre is too far away. Use numbers up to 1000.');
    expect(error({ radius: '0' })).toBe('The radius must be 0.01 to 1000.');
    expect(error({ shape: 'line', lx: 'i' })).toBe('The three numbers of the line must be real numbers up to 1000, such as 1, 0 and 2.');
    expect(error({ shape: 'line', ly: '0' })).toBe('The line needs a number in front of x or y.');
    expect(error({ mode: 'points', z: ['0', '1', 'one'] })).toBe('z3 is not a readable number. Write it like 2, i or 1 − 2i, or inf for infinity.');
    expect(error({ mode: 'points', z: ['0', '1', '5000'] })).toBe('z3 is too large. Use numbers up to 1000.');
    expect(error({ mode: 'points', w: ['i', '1', '0+1i'] })).toBe('The three w points must be different.');
  });
});
