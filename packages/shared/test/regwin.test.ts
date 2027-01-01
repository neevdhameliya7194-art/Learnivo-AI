import { describe, expect, it } from 'vitest';
import { parseRegWin, REGWIN_EXAMPLES, regwinSlot, solveRegWin } from '../src/regwin';

const run = (w: string, t: string) => {
  const p = parseRegWin(w, t);
  if (!p.values) throw new Error(p.error);
  return solveRegWin(p.values);
};

describe('Register windows', () => {
  it('four calls and back with four windows', () => {
    const r = run(REGWIN_EXAMPLES[0]!.windows, REGWIN_EXAMPLES[0]!.trace);
    expect(r.rows.map((x) => x.trap)).toEqual([null, null, null, 'spill', 'spill', null, null, 'fill', 'fill']);
    expect(r).toMatchObject({ registers: 72, spills: 2, fills: 2, moved: 64, plain: 128, deepest: 5 });
    expect(r.answer).toBe('2 spills and 2 fills: 64 registers go to or from memory, against 128 when every call saves 16.');
  });

  it('matches a separate model that keeps the live windows as a list, on 400 random programs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const windows = 3 + Math.floor(rnd() * 6);
      let depth = 1;
      const trace: string[] = [];
      while (trace.length < 40) {
        const x = depth === 1 || rnd() < 0.55 ? 'C' : 'R';
        depth += x === 'C' ? 1 : -1;
        trace.push(x);
      }
      // The model: procedures in registers and procedures in memory, as two stacks.
      const live = [1];
      const memory: number[] = [];
      let [spills, fills, d] = [0, 0, 1];
      const r = run(String(windows), trace.join(''));
      for (const [i, x] of trace.entries()) {
        if (x === 'C') {
          live.push(++d);
          if (live.length > windows - 1) {
            memory.push(live.shift()!);
            spills++;
          }
        } else {
          live.pop();
          d--;
          if (!live.length) {
            live.push(memory.pop()!);
            fills++;
          }
        }
        const row = r.rows[i + 1]!;
        expect([row.depth, row.oldest]).toEqual([d, live[0]]);
        // No two live procedures share a window.
        expect(new Set(live.map((k) => regwinSlot(k, windows))).size).toBe(live.length);
      }
      expect([r.spills, r.fills]).toEqual([spills, fills]);
    }
  });

  it('a program that never goes deeper than windows − 1 uses no memory', () => {
    for (let w = 3; w <= 8; w++) {
      expect(run(String(w), 'C'.repeat(w - 2) + 'R'.repeat(w - 2)).moved).toBe(0);
      expect(run(String(w), 'C'.repeat(w - 1) + 'R'.repeat(w - 1)).moved).toBe(32);
    }
  });

  it('clear mistakes', () => {
    expect(parseRegWin('2', 'C').error).toBe('Use 3 to 8 windows (a whole number).');
    expect(parseRegWin('4', ' ').error).toBe('Type the calls and returns, such as C C R R.');
    expect(parseRegWin('4', 'C'.repeat(41)).error).toBe('Use at most 40 calls and returns.');
    expect(parseRegWin('4', 'C X').error).toBe('“X” is not a step. Use C for a call and R for a return.');
    expect(parseRegWin('4', 'C R R').error).toBe('Step 3 returns from main. There is no call left to return from.');
  });
});
