import { describe, expect, it } from 'vitest';
import { parseBpOutcomes, parseBranchPred, solveBranchPred, type BpKind } from '../src/bpred';

const run = (...a: Parameters<typeof parseBranchPred>) => {
  const p = parseBranchPred(...a);
  if (!p.values) throw new Error(p.error);
  return solveBranchPred(p.values);
};

describe('Branch prediction', () => {
  it('a loop of 4 run 3 times: the 1-bit predictor misses twice a loop, the 2-bit counter once', () => {
    const one = run('1bit', 0, 'TTTN*3', '2');
    expect(one.misses).toBe(6);
    expect(one.rows.map((x) => (x.correct ? '✓' : '✗')).join('')).toBe('✗✓✓✗✗✓✓✗✗✓✓✗');
    const two = run('2bit', 0, 'TTTN TTTN TTTN', '2');
    expect(two.rows.map((x) => x.after).join(' ')).toBe('01 10 11 10 11 11 11 10 11 11 11 10');
    expect(two.misses).toBe(5);
    expect(two.answer).toBe('2-bit counter: 7 of 12 predicted correctly (58.33 %), 5 mispredictions costing 10 stall cycles.');
    expect(two.rows[0]!.note).toBe('Predict not taken, actually taken: mispredicted. The counter goes 00 → 01 (weakly not taken).');
    expect(two.rows[2]!.note).toBe('Predict taken, actually taken: correct. The counter goes 10 → 11 (strongly taken).');
    expect(two.rows[5]!.note).toBe('Predict taken, actually taken: correct. The counter stays at 11 (strongly taken).');
    expect(one.rows[0]!.note).toBe('Predict not taken, actually taken: mispredicted. The bit flips to T.');
    expect(two.compare.map((c) => [c.kind, c.misses])).toEqual([
      ['2bit', 5],
      ['1bit', 6],
      ['taken', 3],
      ['nottaken', 9],
    ]);
  });

  it('a 2-bit counter in a strong state survives one odd outcome; alternating outcomes defeat it', () => {
    const r = run('2bit', 3, 'TTNTT', '0');
    expect(r.misses).toBe(1);
    expect(r.answer).toBe('2-bit counter: 4 of 5 predicted correctly (80 %), 1 misprediction costing 0 stall cycles.');
    const alt = run('2bit', 1, 'TNTNTNTN', '3');
    expect(alt.misses).toBe(8);
    expect(run('1bit', 0, 'TNTNTNTN', '3').misses).toBe(8);
    expect(run('taken', 0, 'TNTNTNTN', '3').accuracy).toBe(50);
  });

  it('matches a direct count on random outcomes, and the counter stays in 0..3', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 40);
      const bits = Array.from({ length: n }, () => (rnd() < 0.7 ? 'T' : 'N')).join('');
      const kind = (['2bit', '1bit', 'taken', 'nottaken'] as BpKind[])[t % 4]!;
      const start = Math.floor(rnd() * 4);
      const r = run(kind, start, bits, '4');
      // Independent re-count.
      let s = kind === '2bit' ? start : kind === '1bit' ? Math.min(start, 1) : 0;
      let miss = 0;
      for (const ch of bits) {
        const a = ch === 'T';
        const p = kind === '2bit' ? s > 1 : kind === '1bit' ? s === 1 : kind === 'taken';
        if (p !== a) miss++;
        if (kind === '2bit') s = a ? (s === 3 ? 3 : s + 1) : s === 0 ? 0 : s - 1;
        if (kind === '1bit') s = a ? 1 : 0;
      }
      expect(r.misses).toBe(miss);
      expect(r.hits + r.misses).toBe(n);
      expect(r.stalls).toBe(4 * miss);
      for (const row of r.rows) expect(row.stateAfter >= 0 && row.stateAfter <= 3).toBe(true);
      const taken = r.compare.find((c) => c.kind === 'taken')!;
      const never = r.compare.find((c) => c.kind === 'nottaken')!;
      expect(taken.hits + never.hits).toBe(n);
    }
  });

  it('reads 1 and 0, repeats and the × sign', () => {
    expect(parseBpOutcomes('1110 x2').values!.map(Number).join('')).toBe('11101110');
    expect(parseBpOutcomes('tn×3').values!.length).toBe(6);
    expect(parseBranchPred('1bit', 3, 'T', '1').values!.start).toBe(1);
    expect(parseBranchPred('taken', 2, 'T', '1').values!.start).toBe(0);
  });

  it('clear mistakes', () => {
    expect(parseBranchPred('2bit', 0, '  ', '2').error).toBe('Type the branch outcomes, T for taken and N for not taken, such as TTTN TTTN.');
    expect(parseBranchPred('2bit', 0, 'TTQ', '2').error).toBe('"TTQ" is not a list of outcomes. Use T and N, with *3 after a group to repeat it.');
    expect(parseBranchPred('2bit', 0, 'TN*0', '2').error).toBe('Repeat a group 1 to 20 times.');
    expect(parseBranchPred('2bit', 0, 'TN*21', '2').error).toBe('Repeat a group 1 to 20 times.');
    expect(parseBranchPred('2bit', 0, 'TTTTTTTT*9', '2').error).toBe('Use at most 64 outcomes.');
    expect(parseBranchPred('2bit', 0, 'TN', '2.5').error).toBe('The misprediction penalty is 0 to 20 cycles (a whole number).');
    expect(parseBranchPred('2bit', 0, 'TN', '').error).toBe('The misprediction penalty is 0 to 20 cycles (a whole number).');
    expect(parseBranchPred('2bit', 0, 'TN', '21').error).toBe('The misprediction penalty is 0 to 20 cycles (a whole number).');
  });
});
