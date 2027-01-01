import { describe, expect, it } from 'vitest';
import { addEccPoints, eccInverse, multiplyEccPoint, parseEcc, solveEcc, type EccPoint } from '../src/ecc';

const run = (...a: Parameters<typeof parseEcc>) => {
  const q = parseEcc(...a);
  if (!q.values) throw new Error(q.error);
  return solveEcc(q.values);
};

describe('Elliptic curves over F_p', () => {
  it('adds and doubles on E23(1, 1) as in the textbook', () => {
    const P = { x: 3, y: 10 };
    expect(addEccPoints(P, { x: 9, y: 7 }, 1, 23)).toEqual({ point: { x: 17, y: 20 }, slope: 11 });
    expect(addEccPoints(P, P, 1, 23)).toEqual({ point: { x: 7, y: 12 }, slope: 6 });
    expect(addEccPoints(P, { x: 3, y: 13 }, 1, 23).point).toBeNull();
    expect(addEccPoints(null, P, 1, 23).point).toEqual(P);
    expect(run('23', '1', '1', '3, 10', '1', '1').count).toBe(28);
  });

  it('y² = x³ + 2x + 2 (mod 17) with G = (5, 1) has 19 points, all reached by G', () => {
    const r = run('17', '2', '2', '(5, 1)', '3', '10');
    expect([r.count, r.order]).toEqual([19, 19]);
    expect(r.pubA).toEqual({ x: 10, y: 6 });
    expect(r.pubB).toEqual({ x: 7, y: 11 });
    // 3 × 10 = 30 = 11 (mod 19), and 11G = (13, 10).
    expect(r.shared).toEqual({ x: 13, y: 10 });
  });

  it('the ECDH textbook exchange on E211(0, −4)', () => {
    const r = run('211', '0', '−4', '2 2', '121', '203');
    expect(r.order).toBe(241);
    expect(r.pubA).toEqual({ x: 115, y: 48 });
    expect(r.pubB).toEqual({ x: 130, y: 203 });
    expect(r.shared).toEqual({ x: 161, y: 69 });
    expect(r.steps.at(-1)!.multiple).toBe(121);
  });

  it('matches repeated addition, brute-force point counts and Hasse’s bound on random curves', () => {
    let seed = 11;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    let tried = 0;
    while (tried < 60) {
      const p = [5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43][rnd(12)]!;
      const [a, b, gx, gy] = [rnd(p), rnd(p), rnd(p), rnd(p)];
      const ka = 1 + rnd(60);
      const kb = 1 + rnd(60);
      const q = parseEcc(String(p), String(a), String(b), `${gx}, ${gy}`, String(ka), String(kb));
      if (!q.values) continue;
      tried++;
      const r = solveEcc(q.values);
      let slow: EccPoint = null;
      for (let i = 0; i < ka; i++) slow = addEccPoints(slow, { x: gx, y: gy }, a, p).point;
      expect(r.pubA).toEqual(slow);
      expect(r.steps.at(-1)!.point).toEqual(slow);
      expect(r.shared).toEqual(r.sharedB);
      expect(r.shared).toEqual(multiplyEccPoint(ka * kb, { x: gx, y: gy }, a, p));
      expect(r.count % r.order).toBe(0);
      expect(Math.abs(r.count - p - 1)).toBeLessThanOrEqual(2 * Math.sqrt(p));
      for (const s of r.steps) if (s.point) expect(r.points).toContainEqual(s.point);
    }
  });

  it('inverts every non-zero number and flags a secret at infinity', () => {
    for (let n = 1; n < 101; n++) expect((n * eccInverse(n, 101)) % 101).toBe(1);
    const r = run('17', '2', '2', '5, 1', '19', '4');
    expect(r.pubA).toBeNull();
    expect(r.answer).toBe('The shared point is O, so these keys give no usable secret: 19 × 4 is a multiple of the order 19.');
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseEcc>) => parseEcc(...a).error;
    expect(e('15', '2', '2', '5, 1', '3', '4')).toBe('p must be a prime from 5 to 251.');
    expect(e('17', 'x', '2', '5, 1', '3', '4')).toBe('a and b must be whole numbers, such as 2 or −4.');
    expect(e('17', '0', '0', '0, 0', '3', '4')).toBe('4a³ + 27b² is 0 mod 17, so this curve is singular and cannot be used. Change a or b.');
    expect(e('17', '2', '2', '5', '3', '4')).toBe('Type the base point G as two numbers, such as 5, 1.');
    expect(e('17', '2', '2', '20, 1', '3', '4')).toBe('The coordinates of G must be from 0 to 16.');
    expect(e('17', '2', '2', '5, 2', '3', '4')).toBe('(5, 2) is not on the curve: y² = 4 but x³ + ax + b = 1 (mod 17).');
    expect(e('17', '2', '2', '5, 1', '0', '4')).toBe('Alice’s private key must be a whole number from 1 to 9999.');
    expect(e('17', '2', '2', '5, 1', '3', 'k')).toBe('Bob’s private key must be a whole number from 1 to 9999.');
  });
});
