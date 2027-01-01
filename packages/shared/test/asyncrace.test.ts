import { describe, expect, it } from 'vitest';
import { asyncExcited, parseAsync, solveAsync, solveAsyncCase, type AsyncTable } from '../src/asyncrace';

const table = (text: string) => {
  const p = parseAsync(text);
  if (!p.values) throw new Error(p.error);
  return p.values;
};

/** Runs the circuit with random delays: a variable flips when it has waited long enough. */
function simulate(t: AsyncTable, start: number, c: number, rnd: () => number) {
  let s = start;
  const due = new Map<number, number>();
  let now = 0;
  const seen = new Set([s]);
  for (let k = 0; k < 120; k++) {
    const ex = asyncExcited(t, s, c);
    if (!ex.length) return { end: s, seen };
    for (const i of [...due.keys()]) if (!ex.includes(i)) due.delete(i);
    for (const i of ex) if (!due.has(i)) due.set(i, now + 1 + Math.floor(rnd() * 6));
    now = Math.min(...due.values());
    for (const [i, at] of [...due]) if (at === now) { s ^= 1 << (t.bits - 1 - i); due.delete(i); }
    seen.add(s);
  }
  return { end: null, seen };
}

describe('races in asynchronous circuits', () => {
  it('textbook columns: noncritical, critical and a cycle', () => {
    // From 00 with the input to 1, the next state is 11.
    const a = solveAsyncCase(table('00: 00 11\n01: 00 11\n11: 00 11\n10: 00 11'), 0, 0, 1);
    expect([a.kind, a.ends]).toEqual(['noncritical', [3]]);
    expect(a.answer).toBe('From 00, x changes from 0 to 1: noncritical race. Every order ends in 11.');
    const b = solveAsyncCase(table('00: 00 11\n01: 00 01\n11: 00 11\n10: 00 10'), 0, 0, 1);
    expect([b.kind, b.ends]).toEqual(['critical', [1, 2, 3]]);
    const d = solveAsyncCase(table('00: 00 01\n01: 00 11\n11: 00 10\n10: 00 00'), 0, 0, 1);
    expect([d.kind, d.loop.length, d.ends]).toEqual(['cycle', 4, []]);
    expect(d.answer).toBe('From 00, x changes from 0 to 1: the circuit can change for ever between 00, 01, 11, 10.');
    const e = solveAsyncCase(table('00: 00 01\n01: 00 11\n11: 00 10\n10: 00 10'), 0, 0, 1);
    expect([e.kind, e.ends, e.reach]).toEqual(['direct', [2], [0, 1, 3, 2]]);
  });

  it('a loop that a waiting variable must leave is not endless', () => {
    // y1 waits for 1 all the time while y2 goes up and down; from 1x everything goes to 10.
    const r = solveAsyncCase(table('00: 00 11\n01: 00 10\n11: 00 10\n10: 00 10'), 0, 0, 1);
    expect(r.loop).toEqual([]);
    expect([r.kind, r.ends]).toEqual(['noncritical', [2]]);
  });

  it('agrees with random delays on 300 random tables', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const kinds = new Set<string>();
    const wrong: string[] = [];
    let hit = 0;
    let all = 0;
    for (let k = 0; k < 300; k++) {
      const bits = rnd() < 0.6 ? 2 : 3;
      const n = 2 ** bits;
      const show = (v: number) => v.toString(2).padStart(bits, '0');
      const p = parseAsync(Array.from({ length: n }, (_, s) => `${show(s)}: ${[0, 1].map(() => show(rnd() < 0.35 ? s : Math.floor(rnd() * n))).join(' ')}`).join('\n'));
      if (!p.values) continue;
      for (const c of solveAsync(p.values).cases) {
        kinds.add(c.kind);
        const ends = new Set<number>();
        for (let j = 0; j < 40; j++) {
          const s = simulate(p.values, c.start, c.to, rnd);
          if ([...s.seen].some((q) => !c.reach.includes(q))) wrong.push(`${c.answer} reached another state`);
          // Only a table marked as endless may still be moving after 120 changes.
          if (s.end !== null) ends.add(s.end);
          else if (c.kind !== 'cycle') wrong.push(`${c.answer} still moving`);
        }
        if ([...ends].some((q) => !c.ends.includes(q))) wrong.push(`${c.answer} ended elsewhere`);
        if (c.kind === 'direct' || c.kind === 'noncritical') expect([...ends]).toEqual(c.ends);
        all += c.ends.length;
        hit += ends.size;
      }
    }
    expect(wrong).toEqual([]);
    expect([...kinds].sort()).toEqual(['critical', 'cycle', 'direct', 'noncritical', 'stable']);
    // Nearly every end that the lab names does turn up.
    expect(hit / all).toBeGreaterThan(0.95);
  });

  it('four input columns: only one input bit changes at a time', () => {
    const r = solveAsync(table('00: 00 01 11 00\n01: 00 01 01 00\n11: 10 11 11 10\n10: 10 01 11 10'));
    expect(r.cases.every((c) => Math.abs(c.from - c.to) % 2 === 1)).toBe(true);
    // Eight stable total states, two changes of one input bit from each.
    expect(r.cases.length).toBe(16);
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseAsync(t).error;
    expect(e('00: 00 11')).toBe('Type 4 rows for two state variables or 8 rows for three, such as 00: 00 11.');
    expect(e('00 00 11\n01: 00 11\n11: 00 11\n10: 00 11')).toBe('"00 00 11" does not begin with a state and a colon, such as 01:.');
    expect(e('000: 00 11\n01: 00 11\n11: 00 11\n10: 00 11')).toBe('State 000 must have 2 digits, because there are 4 rows.');
    expect(e('00: 00 11\n00: 00 11\n11: 00 11\n10: 00 11')).toBe('State 00 is there twice.');
    expect(e('00: 00\n01: 00 11\n11: 00 11\n10: 00 11')).toBe('Row 00: give 2 next states (x = 0 and 1) or 4 (x = 00, 01, 11, 10).');
    expect(e('00: 00 11\n01: 00 11 11 11\n11: 00 11\n10: 00 11')).toBe('Row 01 has 4 next states, but the first row has 2.');
    expect(e('00: 00 12\n01: 00 11\n11: 00 11\n10: 00 11')).toBe('Row 00: 12 is not a state. Use 2 digits, 0 or 1.');
    expect(e('00: 01 11\n01: 00 11\n11: 00 10\n10: 00 11')).toBe('No state is stable anywhere: at least one next state must equal its own row.');
  });
});
