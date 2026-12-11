import { describe, expect, it } from 'vitest';
import { parseSeqDet, solveSeqDet } from '../src/seqdet';

const run = (...a: Parameters<typeof parseSeqDet>) => {
  const p = parseSeqDet(...a);
  if (!p.values) throw new Error(p.error);
  return solveSeqDet(p.values);
};

/** Direct scan: where the pattern ends, resetting after each match when not overlapping. */
function scan(pattern: string, input: string, overlap: boolean): number[] {
  const out: number[] = [];
  let start = 0;
  for (let t = pattern.length; t <= input.length; t++) {
    if (t - pattern.length >= start && input.slice(t - pattern.length, t) === pattern) {
      out.push(t);
      if (!overlap) start = t;
    }
  }
  return out;
}

describe('Moore and Mealy sequence detectors', () => {
  it('textbook 1011 overlapping detector', () => {
    const r = run('1011', '1011011', true);
    expect(r.border).toBe(1);
    expect(r.mealy).toEqual([
      [[0, 0], [1, 0]],
      [[2, 0], [1, 0]],
      [[0, 0], [3, 0]],
      [[2, 0], [1, 1]],
    ]);
    expect(r.moore.map((m) => [...m.next, m.out])).toEqual([
      [0, 1, 0],
      [2, 1, 0],
      [0, 3, 0],
      [2, 4, 0],
      [2, 1, 1],
    ]);
    expect(r.matches).toEqual([4, 7]);
    expect(r.answer).toBe('Detecting 1011 (overlapping): Mealy needs 4 states and Moore 5; the input has 2 matches, ending at clocks 4, 7.');
  });

  it('non-overlapping restarts after a match', () => {
    const r = run('1011', '1011011', false);
    expect(r.mealy[3]![1]).toEqual([0, 1]);
    expect(r.matches).toEqual([4]);
    expect(run('11', '1111', false).matches).toEqual([2, 4]);
    expect(run('11', '1111', true).matches).toEqual([2, 3, 4]);
  });

  it('matches a direct scan, and Moore output equals Mealy output, on random patterns and inputs', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const bits = (k: number) => Array.from({ length: k }, () => (rnd() < 0.5 ? '0' : '1')).join('');
    for (let t = 0; t < 400; t++) {
      const pattern = bits(2 + Math.floor(rnd() * 5));
      const input = bits(1 + Math.floor(rnd() * 40));
      const overlap = rnd() < 0.5;
      const r = run(pattern, input, overlap);
      expect(r.matches).toEqual(scan(pattern, input, overlap));
      for (const row of r.rows) expect(row.mooreOut).toBe(row.mealyOut);
      // Every state is reachable-shaped: next states stay in range.
      for (const k of r.mealy) for (const [to] of k) expect(to).toBeLessThan(pattern.length);
    }
  });

  it('explains carry-over and the no-match case', () => {
    expect(run('110', '0000', true).lines[1]).toBe('Mealy: 3 states (S0–S2). The transition that completes 110 outputs 1 and goes to S0 (no prefix of the pattern is also a suffix, so nothing carries over).');
    expect(run('110', '0000', true).lines[3]).toBe('The pattern never ends inside this input, so both outputs stay 0.');
    expect(run('101', '101', false).lines[1]).toContain('goes to S0 (non-overlapping: start again)');
    expect(run('101', '101', true).lines[1]).toContain('goes to S1 (1 is both a prefix and a suffix of 101, so it can start the next match)');
    expect(run('101', '101', true).answer).toBe('Detecting 101 (overlapping): Mealy needs 3 states and Moore 4; the input has 1 match, ending at clock 3.');
  });

  it('clear mistakes', () => {
    expect(parseSeqDet('10a1', '1', true).error).toBe('Type the pattern in 0s and 1s, such as 1011.');
    expect(parseSeqDet('1', '1', true).error).toBe('Use a pattern of 2 to 6 bits.');
    expect(parseSeqDet('1010101', '1', true).error).toBe('Use a pattern of 2 to 6 bits.');
    expect(parseSeqDet('101', '', true).error).toBe('Type the input in 0s and 1s, such as 1011011.');
    expect(parseSeqDet('101', '1'.repeat(41), true).error).toBe('Keep the input to 40 bits or fewer.');
    expect(parseSeqDet(' 10 1 ', '1 0 1', true).values).toEqual({ pattern: '101', input: '101', overlap: true });
  });
});
