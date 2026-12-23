import { describe, expect, it } from 'vitest';
import { parseListSched, solveListSched, type ListSchedInstr, type ListSchedResult } from '../src/listsched';

const base = { code: 'a = load x\nb = a + 1\nc = load y\nd = c * b\nstore x = d', load: '3', mul: '2', add: '1', width: '1' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseListSched({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveListSched(p.values);
};
const error = (f: Partial<typeof base>) => parseListSched({ ...base, ...f }).error;

/** Runs a schedule cycle by cycle: values are read at the start and written when the result is ready. */
function execute(r: ListSchedResult, start: number[]): Record<string, number> {
  const place: Record<string, number> = {};
  const get = (k: string) => (/^\d/.test(k) ? Number(k) : (place[k] ??= [...k].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 997, 7)));
  const due: { at: number; order: number; to: string; v: number }[] = [];
  for (let cycle = 1; cycle <= 200; cycle++) {
    due.filter((d) => d.at === cycle).sort((a, b) => a.order - b.order).forEach((d) => (place[d.to] = d.v));
    r.input.code.forEach((x: ListSchedInstr, i) => {
      if (start[i] !== cycle) return;
      const m = /= ?(\w+) ?([-+*]) ?(\w+)$/.exec(x.text);
      const v = m ? (m[2] === '*' ? get(m[1]!) * get(m[3]!) : m[2] === '+' ? get(m[1]!) + get(m[3]!) : get(m[1]!) - get(m[3]!)) % 10007 : get(x.reads[0]!);
      due.push({ at: cycle + r.latency[i]!, order: i, to: x.writes, v });
    });
  }
  return place;
}

/** Shortest possible schedule, by trying every choice in every cycle. */
function shortest(r: ListSchedResult): number {
  const n = r.latency.length;
  let best = r.afterLength;
  const start = Array<number>(n).fill(0);
  const go = (cycle: number, used: number, left: number, from: number) => {
    if (!left) return void (best = Math.min(best, Math.max(...start.map((s, i) => s + r.latency[i]! - 1))));
    for (let i = 0; i < n; i++) if (!start[i] && cycle + r.priority[i]! - 1 >= best) return;
    if (used < r.input.width)
      for (let i = from; i < n; i++)
        if (!start[i] && r.edges.every((e) => e.to !== i || (start[e.from]! && start[e.from]! + e.wait <= cycle))) {
          start[i] = cycle;
          go(cycle, used + 1, left - 1, r.edges.some((e) => e.from === i && e.wait === 0) ? 0 : i + 1);
          start[i] = 0;
        }
    go(cycle + 1, 0, left, 0);
  };
  go(1, 0, n, 0);
  return best;
}

describe('List scheduling', () => {
  it('by hand: two loads first, then the arithmetic', () => {
    const r = run();
    expect(r.priority).toEqual([7, 4, 6, 3, 1]);
    expect(r.before).toEqual([1, 4, 5, 8, 10]);
    expect(r.after).toEqual([1, 4, 2, 5, 7]);
    expect(r.answer).toBe('Reordering cuts the block from 10 to 7 cycles. No order can be shorter.');
    expect(r.frames[2]!.note).toBe('Cycle 3: nothing is ready, so the processor waits for a result.');
    expect(r.lines[3]).toBe('New order: 1, 3, 2, 4, 5, with starts in cycles 1, 2, 4, 5, 7. The last result is ready after cycle 7.');
  });

  it('dependences: result, overwritten value, same target, and memory by name', () => {
    const e = (code: string) => run({ code }).edges.map((x) => `${x.from + 1}>${x.to + 1} ${x.kind} ${x.wait}`);
    expect(e('a = load x\nb = a * a')).toEqual(['1>2 true 3']);
    expect(e('b = a + 1\na = load x')).toEqual(['1>2 anti 0']);
    expect(e('a = load x\na = b + 1')).toEqual(['1>2 output 3']);
    expect(e('store x = a\nb = load x\nc = load y')).toEqual(['1>2 true 1']);
    expect(e('b = load x\nstore x = a')).toEqual(['1>2 anti 0']);
    expect(e('a = a + 1\na = a + 1')).toEqual(['1>2 true 1']);
  });

  it('random blocks: same results as one instruction at a time, and never below the true best', () => {
    let seed = 3;
    const int = (lo: number, hi: number) => lo + Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo + 1));
    const reg = () => 'abcd'[int(0, 3)]!;
    let longer = 0;
    let faster = 0;
    for (let k = 0; k < 250; k++) {
      const code = Array.from({ length: int(2, 7) }, () => [`${reg()} = load ${'xy'[int(0, 1)]}`, `store ${'xy'[int(0, 1)]} = ${reg()}`, `${reg()} = ${reg()} + ${reg()}`, `${reg()} = ${reg()} * ${int(2, 9)}`][int(0, 3)]!).join('\n');
      const r = run({ code, load: String(int(1, 5)), mul: String(int(1, 4)), width: String(int(1, 3)) });
      const n = r.latency.length;
      const alone = execute(r, Array.from({ length: n }, (_, i) => 1 + i * 11));
      expect(execute(r, r.after)).toEqual(alone);
      expect(execute(r, r.before)).toEqual(alone);
      for (const s of [r.before, r.after]) for (const c of s) expect(s.filter((x) => x === c).length).toBeLessThanOrEqual(r.input.width);
      const best = shortest(r);
      expect(best).toBeGreaterThanOrEqual(r.bound);
      expect(best).toBeLessThanOrEqual(Math.min(r.beforeLength, r.afterLength));
      if (r.afterLength > best) longer++;
      if (r.afterLength < r.beforeLength) faster++;
    }
    expect(faster).toBeGreaterThan(50);
    expect(longer).toBeLessThan(25);
  });

  it('two at a time, nothing to gain, and no dependences', () => {
    expect(run({ width: '2' }).afterLength).toBe(7);
    expect(run({ code: 'a = load x' }).answer).toBe('Both orders take 3 cycles. No order can be shorter.');
    const free = run({ code: 'a = 1 + 2\nb = 3 + 4\nc = 5 + 6', width: '3' });
    expect(free.lines[0]).toBe('No instruction depends on another, so any order is allowed.');
    expect(free.afterLength).toBe(1);
    expect(free.frames[0]!.issued).toEqual([0, 1, 2]);
  });

  it('mistakes', () => {
    expect(error({ code: ' ' })).toBe('Write one instruction on each line.');
    expect(error({ code: Array(13).fill('a = 1 + 2').join('\n') })).toBe('Use at most 12 instructions.');
    expect(error({ code: 'a = load x\nb = a' })).toBe('Line 2 is not clear. Use t1 = load a, t2 = t1 * 4 or store a = t2.');
    expect(error({ load: '0' })).toBe('The cycles of a load must be a whole number from 1 to 10.');
    expect(error({ mul: '1.5' })).toBe('The cycles of a multiplication must be a whole number from 1 to 10.');
    expect(error({ add: '' })).toBe('The cycles of an addition must be a whole number from 1 to 10.');
    expect(error({ width: '4' })).toBe('The processor can start 1, 2 or 3 instructions in a cycle.');
  });
});
