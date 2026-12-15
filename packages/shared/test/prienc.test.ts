import { describe, expect, it } from 'vitest';
import { PRIENC_EXAMPLES, evalPriEncEquation, parsePriorityEncoder, solvePriorityEncoder } from '../src/prienc';

const run = (bits: string, priority = 'high') => {
  const p = parsePriorityEncoder(bits, priority);
  if (!p.values) throw new Error(p.error);
  return solvePriorityEncoder(p.values);
};

describe('Priority encoder', () => {
  it('8-to-3, highest input wins', () => {
    const r = run(PRIENC_EXAMPLES[0].bits);
    expect(r.winner).toBe(5);
    expect(r.ignored).toEqual([3, 2]);
    expect(r.code).toBe('101');
    expect(r.valid).toBe(1);
    expect(r.answer).toBe('D5 has the highest priority among the inputs that are 1, so Y2 Y1 Y0 = 101 and V = 1.');
    expect(r.equations).toEqual([
      'Y2 = D7 + D6 + D5 + D4',
      'Y1 = D7 + D6 + D5′D4′D3 + D5′D4′D2',
      'Y0 = D7 + D6′D5 + D6′D4′D3 + D6′D4′D2′D1',
      'V = D7 + D6 + D5 + D4 + D3 + D2 + D1 + D0',
    ]);
    expect(r.table[r.row]).toEqual({ pattern: '001XXXXX', code: '101', valid: 1 });
  });

  it('4-to-2 textbook equations, lowest wins, and nothing on', () => {
    const r = run('0110');
    expect(r.equations).toEqual(['Y1 = D3 + D2', 'Y0 = D3 + D2′D1', 'V = D3 + D2 + D1 + D0']);
    expect(r.code).toBe('10');
    const low = run('00101100', 'low');
    expect(low.winner).toBe(2);
    expect(low.code).toBe('010');
    expect(low.table[low.row]!.pattern).toBe('XXXXX100');
    const none = run('0000');
    expect(none.valid).toBe(0);
    expect(none.row).toBe(0);
    expect(none.answer).toBe('No input is 1, so V = 0 and Y1 Y0 = 00 carries no meaning.');
    expect(run('1010 0000').winner).toBe(7);
  });

  it('for every input of 4 and 8 bits, both priorities: equations and the compact table agree with a direct scan', () => {
    for (const n of [4, 8])
      for (const priority of ['high', 'low'])
        for (let v = 0; v < 1 << n; v++) {
          const text = v.toString(2).padStart(n, '0');
          const r = run(text, priority);
          const bits = r.input.bits;
          // Direct: scan from the winning end.
          const on = bits.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
          const want = on.length ? (priority === 'high' ? Math.max(...on) : Math.min(...on)) : null;
          expect(r.winner).toBe(want);
          const k = r.k;
          for (let j = 0; j < k; j++) {
            const y = evalPriEncEquation(r.equations[k - 1 - j]!, bits);
            if (want !== null) expect(y).toBe((want >> j) & 1);
            else expect(y).toBe(0);
          }
          expect(evalPriEncEquation(r.equations[k]!, bits)).toBe(r.valid);
          // Exactly one compact row matches this input, and it is the reported one.
          const matches = r.table.map((t, i) => ([...t.pattern].every((ch, pos) => ch === 'X' || ch === text[pos]) ? i : -1)).filter((i) => i >= 0);
          expect(matches).toEqual([r.row]);
        }
  });

  it('clear mistakes', () => {
    expect(parsePriorityEncoder('011', 'high').error).toBe('Type the inputs as 4 or 8 bits, highest input first, such as 0110 or 00101100.');
    expect(parsePriorityEncoder('01a0', 'high').error).toBe('Use only 0 and 1 for the inputs.');
    expect(parsePriorityEncoder('0110', 'middle').error).toBe('Choose whether the highest or the lowest input wins.');
  });
});
