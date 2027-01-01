import { describe, expect, it } from 'vitest';
import { parseMem, solveMem, type MemInput, type MemOp } from '../src/membuf';

const run = (...t: string[]) => {
  const p = parseMem(t);
  if (!p.values) throw new Error(p.error);
  return solveMem(p.values);
};
const list = (r: ReturnType<typeof run>, sc: boolean) => r.outcomes.filter((o) => o.sc === sc).map((o) => o.text);

/**
 * The same models as rules on one global order of all instructions (the SPARC TSO axioms), not as
 * buffers: only store → later load may be turned round, and a load takes the last store before it
 * in the global order or an earlier one of its own processor.
 */
function axioms({ programs }: MemInput, tso: boolean): Set<string> {
  const ops = programs.flatMap((p, t) => p.map((op, i) => ({ op, t, i })));
  const regs = ops.flatMap((o) => (o.op.kind === 'load' ? [o.op.reg] : [])).sort();
  const before = (a: (typeof ops)[number], b: (typeof ops)[number]) => a.t === b.t && a.i < b.i && !(tso && a.op.kind === 'store' && b.op.kind === 'load');
  const out = new Set<string>();
  const order: typeof ops = [];
  const go = (left: typeof ops) => {
    if (!left.length) {
      const got: Record<string, number> = {};
      order.forEach((o, k) => {
        if (o.op.kind !== 'load') return;
        const v = o.op.v;
        const seen = order.map((q, j) => ({ q, j })).filter(({ q, j }) => q.op.kind === 'store' && q.op.v === v && (j < k || (q.t === o.t && q.i < o.i)));
        got[o.op.reg] = seen.length ? (seen.at(-1)!.q.op as Extract<MemOp, { kind: 'store' }>).value : 0;
      });
      out.add(regs.map((r) => `${r} = ${got[r]}`).join(', '));
      return;
    }
    left.forEach((o, k) => {
      if (left.some((q) => q !== o && before(q, o))) return;
      order.push(o);
      go(left.filter((_, j) => j !== k));
      order.pop();
    });
  };
  go(ops);
  return out;
}

describe('Store buffers', () => {
  it('store buffering: both loads can miss both stores', () => {
    const r = run('x = 1; r1 = y', 'y = 1; r2 = x');
    expect(list(r, true)).toEqual(['r1 = 0, r2 = 1', 'r1 = 1, r2 = 0', 'r1 = 1, r2 = 1']);
    expect(list(r, false)).toEqual(['r1 = 0, r2 = 0']);
    expect(r.answer).toBe('Without store buffers 3 results can happen. Store buffers add 1: r1 = 0, r2 = 0.');
    const f = r.outcomes[0]!.frames;
    expect(f).toHaveLength(7);
    expect(f.at(-1)!.memory).toEqual({ x: 1, y: 1 });
  });

  it('fences bring sequential consistency back; one fence is not enough', () => {
    expect(run('x=1; fence; r1=y', 'y=1; mfence; r2=x').extra).toBe(0);
    expect(run('x=1; fence; r1=y', 'y=1; r2=x').extra).toBe(1);
  });

  it('message passing, load buffering and independent readers are safe with store buffers', () => {
    const mp = run('x=1; y=1', 'r1=y; r2=x');
    expect(mp.outcomes.map((o) => o.text)).not.toContain('r1 = 1, r2 = 0');
    expect(mp.extra).toBe(0);
    expect(run('r1=x; y=1', 'r2=y; x=1').outcomes.map((o) => o.text)).not.toContain('r1 = 1, r2 = 1');
    const iriw = run('x=1', 'y=1', 'r1=x; r2=y', 'r3=y; r4=x');
    expect(iriw.outcomes).toHaveLength(15);
    expect(iriw.outcomes.map((o) => o.text)).not.toContain('r1 = 1, r2 = 0, r3 = 1, r4 = 0');
  });

  it('a processor sees its own store early', () => {
    const r = run('x=1; r1=x; r2=y', 'y=1; r3=y; r4=x');
    expect(list(r, false)).toEqual(['r1 = 1, r2 = 0, r3 = 1, r4 = 0']);
    expect(r.outcomes.find((o) => !o.sc)!.frames.some((f) => f.note.includes('in its own store buffer'))).toBe(true);
  });

  it('random programs against the rules on a global order', () => {
    let seed = 8;
    const k = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    let extra = 0;
    for (let t = 0; t < 250; t++) {
      let reg = 0;
      const program = (n: number) => Array.from({ length: n }, () => (k(7) === 0 ? 'fence' : k(2) ? `${'xy'[k(2)]} = ${1 + k(2)}` : `r${++reg} = ${'xy'[k(2)]}`)).join(';');
      // Every second pair stores one variable and loads the other, with a random third instruction.
      const pair = (mine: string, other: string) => {
        const ops = [`${mine} = ${1 + k(2)}`, `r${++reg} = ${other}`];
        ops.splice(k(3), 0, program(1));
        return ops.join(';');
      };
      const p = parseMem(t % 2 ? [pair('x', 'y'), pair('y', 'x')] : k(3) ? [program(3), program(3)] : [program(2), program(2), program(2)]);
      if (!p.values) continue;
      const r = solveMem(p.values);
      expect(new Set(r.outcomes.map((o) => o.text))).toEqual(axioms(p.values, true));
      expect(new Set(list(r, true))).toEqual(axioms(p.values, false));
      if (r.extra) extra++;
      for (const o of r.outcomes) {
        const end = o.frames.at(-1)!;
        expect(end.regs).toEqual(o.regs);
        expect(end.buffers.every((b) => !b.length)).toBe(true);
        if (o.sc) expect(o.frames.every((f) => f.buffers.every((b) => !b.length))).toBe(true);
      }
      if (r.extra) expect(r.notes[0]).toMatch(/^P[1-3] loads/);
    }
    expect(extra).toBeGreaterThan(20);
  });

  it('explains every mistake', () => {
    const error = (...t: string[]) => parseMem(t).error;
    expect(error('x=1', '')).toBe('Fill in the programs of P1 and P2 at least.');
    expect(error('x=1', 'r1=x', '', 'y=1')).toBe('P3 is empty but a later processor is not.');
    expect(error('x=1;x=1;x=1;x=1;x=1', 'r1=x')).toBe('P1 has more than 4 instructions.');
    expect(error('x=1;r1=y', 'y=1;r1=x')).toBe('r1 is loaded twice. Use a new register for each load.');
    expect(error('a=1', 'r1=x')).toBe('"a=1" in P1 is not readable. Use x = 1, r1 = y or fence, with the variables x, y, z.');
    expect(error('x=1', 'y=1')).toBe('Add at least one load, such as r1 = x. Otherwise there is no result to look at.');
    expect(error('x=1;x=2;x=3;x=4', 'x=1;x=2;x=3;x=4', 'r1=x;r2=x;r3=x')).toBe('Use at most 10 instructions in all.');
  });
});
