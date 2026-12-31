import { describe, expect, it } from 'vitest';
import { BURSTILV_EXAMPLES, parseBurstIlv, solveBurstIlv, type BurstIlvFields } from '../src/burstilv';

const base = BURSTILV_EXAMPLES[0]!.fields;
const run = (f: Partial<BurstIlvFields>) => {
  const p = parseBurstIlv({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveBurstIlv(p.values);
};

describe('Block interleaving', () => {
  it('Hamming (7,4) in 4 rows survives a burst of 4', () => {
    const r = run({});
    expect(r.plain.errors).toEqual([0, 4, 0, 0]);
    expect(r.mixed.errors).toEqual([1, 1, 1, 1]);
    expect([r.plain.safe, r.mixed.safe, r.total]).toEqual([1, 4, 28]);
    expect(r.mixed.order[1]).toEqual([2, 6, 10, 14, 18, 22, 26]);
    expect(r.answer).toBe('Sent row by row, a burst of 4 puts up to 4 errors in one codeword: 1 of 4 codewords is lost. Interleaved, it is at most 1: every codeword is repaired.');
  });

  it('a burst that is too long, and one row', () => {
    const r = run(BURSTILV_EXAMPLES[1]!.fields);
    expect(r.mixed.errors).toEqual([1, 2, 2, 1]);
    expect(r.answer).toContain('Interleaved, it is at most 2: 2 of 4 codewords are lost.');
    const one = run(BURSTILV_EXAMPLES[3]!.fields);
    expect(one.plain).toEqual(one.mixed);
    expect(one.answer).toContain('1 of 1 codeword is lost');
  });

  it('every block: walk the channel symbol by symbol, and the safe length is exact', () => {
    for (let rows = 1; rows <= 8; rows++)
      for (const [length, repairs] of [[3, 1], [7, 1], [7, 3], [12, 2]] as const) {
        const total = rows * length;
        // The channel as a list of codeword numbers in sending order.
        const plain = Array.from({ length: total }, (_, k) => Math.floor(k / length));
        const mixed = Array.from({ length: total }, (_, k) => k % rows);
        const longest = { plain: total, mixed: total };
        for (let burst = 1; burst <= total; burst++)
          for (let start = 1; start + burst - 1 <= total; start++) {
            const r = solveBurstIlv({ rows, length, repairs, start, burst });
            for (const [name, list] of [['plain', plain], ['mixed', mixed]] as const) {
              const hit = Array.from({ length: rows }, () => 0);
              for (const w of list.slice(start - 1, start - 1 + burst)) hit[w]!++;
              expect(r[name].errors).toEqual(hit);
              if (r[name].lost) longest[name] = Math.min(longest[name], burst - 1);
            }
          }
        const r = solveBurstIlv({ rows, length, repairs, start: 1, burst: 1 });
        expect([r.plain.safe, r.mixed.safe]).toEqual([longest.plain, longest.mixed]);
        expect(r.mixed.order.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: total }, (_, k) => k + 1));
      }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<BurstIlvFields>) => parseBurstIlv({ ...base, ...f }).error;
    expect(err({ rows: '9' })).toBe('Use 1 to 8 codewords in a block.');
    expect(err({ length: '2' })).toBe('A codeword has 3 to 12 symbols here.');
    expect(err({ repairs: '4' })).toBe('The code repairs 1 to 3 errors: fewer than half of its 7 symbols.');
    expect(err({ start: '29' })).toBe('The burst starts at symbol 1 to 28.');
    expect(err({ burst: '20' })).toBe('The burst has 1 to 19 symbols, so that it ends inside the block.');
  });
});
