import { describe, expect, it } from 'vitest';
import { cdmaChipsText, cdmaDecide, parseCdma, solveCdma, walshCodes, type CdmaBit, type CdmaStation } from '../src/cdma';

const run = (t: string) => {
  const p = parseCdma(t);
  if (!p.values) throw new Error(p.error);
  return solveCdma(p.values);
};

describe('CDMA', () => {
  it('four 8-chip stations, worked by hand', () => {
    // A = −−−++−++, B = −−+−+++−, C = −+−+++−−, D = −+−−−−+−; A, B send 1, C sends 0, D is silent.
    const r = run('A ---++-++ 1\nB --+-+++- 1\nC -+-+++-- 0\nD -+----+- -');
    expect(r.slots[0]!.signal).toEqual([-1, -3, 1, -1, 1, -1, 3, 1]);
    expect(r.slots[0]!.decoded.map((d) => d.sum)).toEqual([8, 8, -8, 0]);
    expect(r.slots[0]!.decoded.map((d) => d.heard)).toEqual([1, 1, 0, null]);
    expect(r.answer).toBe('Every bit comes back correctly from the added-up signal.');
    expect(cdmaChipsText(r.slots[0]!.signal)).toBe('(−1 −3 +1 −1 +1 −1 +3 +1)');
  });

  it('Walsh codes are orthogonal, and any mix of bits comes back', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (const n of [2, 4, 8]) {
      const w = walshCodes(n);
      expect(w).toHaveLength(n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) expect(w[i]!.reduce((a, x, k) => a + x * w[j]![k]!, 0)).toBe(i === j ? n : 0);
      for (let t = 0; t < 60; t++) {
        const stations: CdmaStation[] = w.slice(0, 6).map((code, i) => ({ name: `S${i}`, code, bits: Array.from({ length: 4 }, () => [1, 0, null][Math.floor(rnd() * 3)] as CdmaBit) }));
        const r = solveCdma(stations);
        expect(r.wrong).toBe(0);
        expect(r.clashes).toEqual([]);
        r.slots.forEach((s, k) => s.decoded.forEach((d, i) => expect(d.value).toBeCloseTo({ 1: 1, 0: -1, null: 0 }[String(stations[i]!.bits[k])]!, 12)));
      }
    }
    expect(walshCodes(4)).toEqual([[1, 1, 1, 1], [1, -1, 1, -1], [1, 1, -1, -1], [1, -1, -1, 1]]);
  });

  it('codes that are not orthogonal leak: value = own bit + the others × their inner products', () => {
    const r = run('A ++++ 1\nB +++- 0\nC ++-- 0');
    expect(r.clashes).toEqual([{ a: 'A', b: 'B', product: 0.5 }, { a: 'B', b: 'C', product: 0.5 }]);
    // A: 1 − 0.5 = 0.5, which is not above the 0.5 threshold.
    expect(r.slots[0]!.decoded.map((d) => d.value)).toEqual([0.5, -1, -1.5]);
    expect(r.answer).toBe('1 of 3 readings is wrong.');
    expect(r.lines[0]).toBe('Not orthogonal: A·B = 0.5, B·C = 0.5. These stations leak into each other.');
    expect(run('A ++ 1\nB +- 0\nC -+ 0').answer).toBe('2 of 3 readings are wrong.');
  });

  it('one station and the decision rule', () => {
    const r = run('a +- 1');
    expect(r.answer).toBe('Every bit comes back correctly from the added-up signal.');
    expect(r.lines[0]).toBe('There is only one station, so nothing can interfere.');
    expect([1, 0.6, 0.5, 0, -0.5, -0.6].map(cdmaDecide)).toEqual([1, 1, null, null, null, 0]);
  });

  it('explains every mistake', () => {
    const err = (t: string) => parseCdma(t).error;
    expect(err('')).toBe('Type 1 to 6 stations, one on each line.');
    expect(err('A ++')).toBe('Line 1 needs a name, a chip code and the bits, such as "A ++-- 10".');
    expect(err('ABCD ++ 1')).toBe('Line 1: keep the name to 3 letters or fewer.');
    expect(err('A ++ 1\na +- 1')).toBe('Two stations are called A.');
    expect(err('A +1 1')).toBe('A: the chip code must be 2 to 8 plus and minus signs.');
    expect(err('A +++++++++ 1')).toContain('2 to 8');
    expect(err('A ++ 12')).toBe('A: type 1 to 4 bits, each 1, 0 or - for silent.');
    expect(err('A ++ 1\nB +++ 1')).toBe('B has 3 chips but A has 2. All codes must be the same length.');
    expect(err('A ++ 10\nB +- 1')).toBe('B has 1 bit but A has 2. Use - for a silent bit.');
    expect(err('A +− 1')).toBeUndefined();
  });
});
