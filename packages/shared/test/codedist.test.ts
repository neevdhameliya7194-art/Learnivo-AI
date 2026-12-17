import { describe, expect, it } from 'vitest';
import { hammingDistance, parseCodeDist, solveCodeDist } from '../src/codedist';

const run = (words: string, received = '') => {
  const p = parseCodeDist(words, received);
  expect(p.error).toBeUndefined();
  return solveCodeDist(p.values!);
};

const flip = (w: string, positions: number[]) => [...w].map((ch, i) => (positions.includes(i) ? (ch === '0' ? '1' : '0') : ch)).join('');

/** All subsets of {0 … n−1} with exactly k members. */
function subsets(n: number, k: number): number[][] {
  if (k === 0) return [[]];
  const out: number[][] = [];
  for (let first = 0; first <= n - k; first++) for (const rest of subsets(n - first - 1, k - 1)) out.push([first, ...rest.map((x) => x + first + 1)]);
  return out;
}

describe('Hamming distance and minimum distance', () => {
  it('a (5, 2) code with d_min = 3 corrects one error', () => {
    const r = run('00000 01011 10101 11110', '01001');
    expect(r.matrix).toEqual([
      [0, 3, 3, 4],
      [3, 0, 4, 3],
      [3, 4, 0, 3],
      [4, 3, 3, 0],
    ]);
    expect([r.dmin, r.detect, r.correct, r.sphere, r.packed, r.perfect]).toEqual([3, 2, 1, 6, 24, false]);
    expect(r.toReceived).toEqual([2, 1, 3, 4]);
    expect(r.nearest).toBe(1);
    expect(r.answer).toBe('d_min = 3: the code detects up to 2 and corrects up to 1 bit error. 01001 is not a codeword: error detected. The nearest codeword is 01011 (distance 1 ≤ t = 1), so it is corrected to 01011.');
    expect(r.lines).toEqual([
      '4 codewords of n = 5 bits; rate = log₂(4) ÷ 5 = 0.4',
      '6 pairs; the closest pairs are 00000 and 01011, 00000 and 10101, 01011 and 11110, 10101 and 11110 at distance 3',
      'd_min = 3: detects up to d_min − 1 = 2 bit errors',
      'Corrects up to t = ⌊(d_min − 1) ÷ 2⌋ = 1 bit error',
      'Hamming bound: 4 × (C(5,0) + C(5,1)) = 4 × 6 = 24 ≤ 2^5 = 32',
      'Distances from 01001: 00000 → 2, 01011 → 1, 10101 → 3, 11110 → 4',
    ]);
    expect(r.pairs[0]).toEqual({ a: 0, b: 1, xor: '01011', distance: 3 });
  });

  it('the (7, 4) Hamming code is perfect', () => {
    const words: string[] = [];
    for (let m = 0; m < 16; m++) {
      const [d1, d2, d3, d4] = [(m >> 3) & 1, (m >> 2) & 1, (m >> 1) & 1, m & 1];
      const p1 = d1 ^ d2 ^ d4;
      const p2 = d1 ^ d3 ^ d4;
      const p3 = d2 ^ d3 ^ d4;
      words.push(`${p1}${p2}${d1}${p3}${d2}${d3}${d4}`);
    }
    const p = parseCodeDist(words.join(' '), '');
    // 16 words is more than the limit of 12, so check the solver directly.
    expect(p.error).toBe('Use at most 12 codewords.');
    const r = solveCodeDist({ words, received: '' });
    expect([r.dmin, r.correct, r.packed, r.perfect]).toEqual([3, 1, 128, true]);
    expect(r.lines[4]).toBe('Hamming bound: 16 × (C(7,0) + C(7,1)) = 16 × 8 = 128 ≤ 2^7 = 128: equal, a perfect code');
  });

  it('repetition codes, ties, a codeword received, and a far word', () => {
    expect(run('000 111', '010').answer).toBe('d_min = 3: the code detects up to 2 and corrects up to 1 bit error. 010 is not a codeword: error detected. The nearest codeword is 000 (distance 1 ≤ t = 1), so it is corrected to 000.');
    const tie = run('0000 1111', '0011');
    expect(tie.nearest).toBeNull();
    expect(tie.verdict).toBe('0011 is not a codeword, so an error is detected; 0000 and 1111 are equally near (distance 2), so it cannot be corrected.');
    expect(run('0000 1111', '1111').verdict).toBe('1111 is codeword 1111: no error seen.');
    expect(run('000000 000111 111000', '100011').verdict).toBe('100011 is not a codeword: error detected. The nearest codeword is 000111 at distance 2, more than t = 1, so decoding to it may be wrong.');
    const even = run('00 01 10 11');
    expect([even.dmin, even.detect, even.correct, even.perfect]).toEqual([1, 0, 0, true]);
    expect(even.lines[4]).toBe('Hamming bound with t = 0: 4 ≤ 2^2 = 4 (every word is a codeword)');
  });

  it('brute force: every error of up to t bits decodes back, and fewer than d_min bit flips never make another codeword', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let trial = 0; trial < 120; trial++) {
      const n = 3 + Math.floor(rnd() * 6);
      const M = 2 + Math.floor(rnd() * 5);
      const set = new Set<string>();
      while (set.size < Math.min(M, 2 ** n)) set.add(Array.from({ length: n }, () => (rnd() < 0.5 ? '0' : '1')).join(''));
      const words = [...set];
      const r = solveCodeDist({ words, received: '' });
      // d_min against a direct search.
      let direct = Infinity;
      for (const a of words) for (const b of words) if (a !== b) direct = Math.min(direct, hammingDistance(a, b));
      expect(r.dmin).toBe(direct);
      for (const w of words) {
        for (let k = 1; k <= n; k++) {
          for (const pos of subsets(n, k)) {
            const got = flip(w, pos);
            if (k <= r.detect) expect(words.includes(got)).toBe(false);
            if (k <= r.correct) {
              const d = solveCodeDist({ words, received: got });
              expect(d.nearest).toBe(words.indexOf(w));
            }
          }
        }
      }
      // d_min flips can turn the closest pair into each other, so detection stops at d_min − 1.
      const p = r.pairs.find((x) => x.distance === r.dmin)!;
      const turned = flip(words[p.a]!, [...p.xor].flatMap((ch, i) => (ch === '1' ? [i] : [])));
      expect(turned).toBe(words[p.b]);
      expect(r.packed).toBeLessThanOrEqual(2 ** n);
    }
  });

  it('every error message', () => {
    expect(parseCodeDist('0101', '').error).toBe('Enter at least 2 codewords, such as 00000, 01011, 10101, 11110.');
    expect(parseCodeDist(Array.from({ length: 13 }, (_, i) => i.toString(2).padStart(4, '0')).join(' '), '').error).toBe('Use at most 12 codewords.');
    expect(parseCodeDist('0102 0000', '').error).toBe('"0102" is not a binary word: use only 0 and 1.');
    expect(parseCodeDist('00000000000000000 11111111111111111', '').error).toBe('Keep codewords to 16 bits or fewer.');
    expect(parseCodeDist('000 0000', '').error).toBe('Every codeword must have the same length: 000 has 3 bits but 0000 has 4.');
    expect(parseCodeDist('000 111 000', '').error).toBe('000 is listed twice. Codewords must be different.');
    expect(parseCodeDist('000 111', '0a1').error).toBe('The received word must use only 0 and 1 (or leave it empty).');
    expect(parseCodeDist('000 111', '0101').error).toBe('The received word must have 3 bits, like the codewords.');
  });
});
