import { describe, expect, it } from 'vitest';
import { fmtCnn, parseCnn, solveCnn, type CnnPool } from '../src/cnnconv';

const I = '1 2 3 0 1\n0 1 2 3 1\n1 0 1 2 2\n2 1 0 1 0\n0 2 1 0 1';
const V = '1 0 -1\n1 0 -1\n1 0 -1';
const run = (i: string, k: string, s = '1', p = '0', relu = false, pool: CnnPool = 'none', ch = '1', f = '1') => {
  const r = parseCnn(i, k, s, p, relu, pool, ch, f);
  if (!r.values) throw new Error(r.error);
  return solveCnn(r.values);
};

/** Convolution read straight from the unpadded input, treating out-of-range cells as 0. */
function direct(a: number[][], k: number[][], s: number, p: number): number[][] {
  const out: number[][] = [];
  for (let top = -p; top + k.length <= a.length + p; top += s) {
    const row: number[] = [];
    for (let left = -p; left + k[0]!.length <= a[0]!.length + p; left += s) {
      let sum = 0;
      for (let i = 0; i < k.length; i++) for (let j = 0; j < k[0]!.length; j++) sum += (a[top + i]?.[left + j] ?? 0) * k[i]![j]!;
      row.push(sum);
    }
    out.push(row);
  }
  return out;
}

describe('CNN convolution and pooling', () => {
  it('textbook: 5 × 5 with a vertical edge kernel gives 3 × 3; 16 filters over 3 channels have 448 parameters', () => {
    const r = run(I, V, '1', '0', false, 'none', '3', '16');
    expect(r.map).toEqual([
      [-4, -2, 2],
      [0, -4, 0],
      [1, 0, -1],
    ]);
    expect(r.cells[0]!.products).toEqual([1, 0, -3, 0, 0, -2, 1, 0, -1]);
    expect(r.params).toBe(448);
    expect(r.answer).toBe('A 5 × 5 input with a 3 × 3 kernel, stride 1 and padding 0 gives a 3 × 3 feature map (⌊(5 + 0 − 3) / 1⌋ + 1 = 3). A layer of 16 such filters over 3 input channels has 448 trainable parameters.');
  });

  it('same padding keeps the size; ReLU then 2 × 2 max pooling', () => {
    const r = run(I, V, '1', '1', true, 'max', '1', '8');
    expect([r.outH, r.outW]).toEqual([5, 5]);
    expect(r.map.flat().every((v) => v >= 0)).toBe(true);
    expect(r.pooled).toEqual([
      [0, 3],
      [1, 0],
    ]);
    expect(r.answer).toBe('A 5 × 5 input with a 3 × 3 kernel, stride 1 and padding 1 gives a 5 × 5 feature map (⌊(5 + 2 − 3) / 1⌋ + 1 = 5); 2 × 2 max pooling makes it 2 × 2. A layer of 8 such filters over 1 input channel has 80 trainable parameters.');
  });

  it('stride 2, average pooling, non-square shapes and decimals', () => {
    expect(run('1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 15 16', '1 1\n1 1', '2', '0', false, 'none', '64', '128').map).toEqual([
      [14, 22],
      [46, 54],
    ]);
    expect(run('1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 15 16', '1 1\n1 1', '2', '0', false, 'none', '64', '128').params).toBe(32896);
    const avg = run(I, '0 1 0\n1 -4 1\n0 1 0', '2', '1', false, 'avg');
    expect(avg.pooled).toEqual([[-3]]);
    expect(avg.answer).toContain('2 × 2 average pooling makes it 1 × 1');
    const rect = run('1 2 3\n4 5 6', '0.5 −1', '1', '0');
    expect([rect.outH, rect.outW]).toEqual([2, 2]);
    expect(rect.map[0]).toEqual([-1.5, -2]);
    expect(rect.answer).toContain('gives a 2 × 2 feature map.');
    expect(fmtCnn(-1 / 3)).toBe('−0.3333');
  });

  it('random inputs match a direct convolution and the size formula', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ri = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
    for (let t = 0; t < 200; t++) {
      const h = ri(2, 8);
      const w = ri(2, 8);
      const p = ri(0, 2);
      const kh = ri(1, Math.min(5, h + 2 * p));
      const kw = ri(1, Math.min(5, w + 2 * p));
      const s = ri(1, 3);
      const a = Array.from({ length: h }, () => Array.from({ length: w }, () => ri(-5, 5)));
      const k = Array.from({ length: kh }, () => Array.from({ length: kw }, () => ri(-2, 2)));
      const r = solveCnn({ input: a, kernel: k, stride: s, pad: p, relu: false, pool: 'none', channels: 1, filters: 1 });
      expect(r.map).toEqual(direct(a, k, s, p));
      expect(r.outH).toBe(Math.floor((h + 2 * p - kh) / s) + 1);
      expect(r.cells.length).toBe(r.outH * r.outW);
      if (r.outH >= 2 && r.outW >= 2) {
        const m = solveCnn({ ...r.input, pool: 'max' });
        expect(m.pooled!.length).toBe(Math.floor(r.outH / 2));
        expect(m.pooled![0]![0]).toBe(Math.max(r.map[0]![0]!, r.map[0]![1]!, r.map[1]![0]!, r.map[1]![1]!));
      }
    }
  });

  it('every error message', () => {
    const e = (i: string, k: string, s = '1', p = '0', pool: CnnPool = 'none', ch = '1', f = '1') => parseCnn(i, k, s, p, false, pool, ch, f).error;
    expect(e(' ; ', V)).toBe('Enter the input, one row per line or rows separated by ;.');
    expect(e(I, '')).toBe('Enter the kernel, one row per line or rows separated by ;.');
    expect(e('1\n'.repeat(9), V)).toBe('The input has at most 8 rows.');
    expect(e('1 2 3 4 5 6 7 8 9', '1')).toBe('The input has at most 8 columns.');
    expect(e('1 x', '1')).toBe('“x” in the input is not a number.');
    expect(e('1 2\n3', '1')).toBe('Every row of the input needs 2 numbers; one has 1.');
    expect(e(I, '1 1 1 1 1 1')).toBe('The kernel has at most 5 columns.');
    expect(e(I, V, '0')).toBe('The stride is a whole number from 1 to 3.');
    expect(e(I, V, '1', '3')).toBe('The padding is a whole number from 0 to 2.');
    expect(e(I, V, '1', '0', 'none', '0')).toBe('Input channels is a whole number from 1 to 1024.');
    expect(e(I, V, '1', '0', 'none', '1', '2000')).toBe('The number of filters is a whole number from 1 to 1024.');
    expect(e('1 2\n3 4', V)).toBe('The 3 × 3 kernel does not fit in the 2 × 2 padded input.');
    expect(e('1 2 3\n4 5 6\n7 8 9', V, '1', '0', 'max')).toBe('The feature map is 1 × 1, too small for 2 × 2 pooling.');
  });
});
