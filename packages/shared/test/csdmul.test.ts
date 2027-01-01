import { describe, expect, it } from 'vitest';
import { parseCsd, solveCsd } from '../src/csdmul';

describe('canonical signed digit', () => {
  it('231 = 256 − 32 + 8 − 1', () => {
    const r = solveCsd({ constant: 231, x: 5 });
    expect(r.csd).toEqual([1, 0, 0, -1, 0, 1, 0, 0, -1]);
    expect(r.binary).toEqual([0, 1, 1, 1, 0, 0, 1, 1, 1]);
    expect(r.answer).toBe('231x = (x << 8) − (x << 5) + (x << 3) − x: 3 adders instead of 5. For x = 5 that is 1155.');
    expect(r.steps[0]!.note).toBe('231 leaves 3 when divided by 4: digit −1, and (231 + 1)/2 = 116.');
  });

  it('small constants', () => {
    expect(solveCsd({ constant: 1, x: 3 }).answer).toBe('1x = x: 0 adders, the same as plain binary. For x = 3 that is 3.');
    expect(solveCsd({ constant: 5, x: 0 }).answer).toBe('5x = (x << 2) + x: 1 adder, the same as plain binary. For x = 0 that is 0.');
    expect(solveCsd({ constant: 7, x: -2 }).answer).toBe('7x = (x << 3) − x: 1 adder instead of 2. For x = −2 that is −14.');
  });

  it('value, no neighbours and never more terms than binary, for 1 to 5000 and the largest', () => {
    for (const constant of [...Array.from({ length: 5000 }, (_, i) => i + 1), 65535]) {
      const r = solveCsd({ constant, x: 3 });
      expect(r.csd.reduce((a, d) => 2 * a + d, 0)).toBe(constant);
      expect(r.csd.some((d, i) => i > 0 && d !== 0 && r.csd[i - 1] !== 0)).toBe(false);
      expect(r.csdTerms.reduce((a, t) => a + t.value, 0)).toBe(3 * constant);
      expect(r.binaryTerms.reduce((a, t) => a + t.value, 0)).toBe(3 * constant);
      expect(r.csdAdders).toBeLessThanOrEqual(r.binaryAdders);
    }
  });

  it('no sum of signed powers of two is shorter, for 1 to 500 by search', () => {
    // Numbers reachable with k signed powers of two, breadth first.
    const dist = new Map<number, number>([[0, 0]]);
    let edge = [0];
    for (let k = 1; k <= 5; k++) {
      const next: number[] = [];
      for (const v of edge) for (let p = 1; p <= 2048; p *= 2) for (const w of [v + p, v - p]) if (Math.abs(w) <= 4096 && !dist.has(w)) (dist.set(w, k), next.push(w));
      edge = next;
    }
    for (let c = 1; c <= 500; c++) expect(solveCsd({ constant: c, x: 1 }).csdTerms.length).toBe(dist.get(c));
  });

  it('clear mistakes', () => {
    for (const c of ['0', '65536', '2.5', '']) expect(parseCsd(c, '1').error).toBe('The constant is a whole number from 1 to 65535.');
    for (const x of ['10000', 'a', '']) expect(parseCsd('7', x).error).toBe('x is a whole number from −9999 to 9999.');
    expect(parseCsd('7', '−4').values).toEqual({ constant: 7, x: -4 });
  });
});
