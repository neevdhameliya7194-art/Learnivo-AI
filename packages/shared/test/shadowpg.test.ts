import { describe, expect, it } from 'vitest';
import { SHADOW_EXAMPLES, parseShadow, solveShadow, type ShadowFields, type ShadowOp } from '../src/shadowpg';

const base = SHADOW_EXAMPLES[0]!.fields;
const run = (f: Partial<ShadowFields>) => {
  const p = parseShadow({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveShadow(p.values);
};

describe('Shadow paging', () => {
  it('commit is kept, the open transaction is lost', () => {
    const r = run({});
    expect(r.safe).toEqual([10, 25, 30, 44]);
    expect(r.steps[1]).toMatchObject({ shadow: [1, 2, 3, 4], current: [1, 5, 3, 4], wrote: 5 });
    expect(r.steps[1]!.note).toBe('First change to page 2: the new version goes to free block 5. Block 2 keeps the old value 20.');
    expect(r.steps[3]!.note).toBe('The root pointer now points to the current table. In that one write pages 2 and 4 became permanent, and blocks 2, 4 are free again.');
    expect(r.steps[4]!.wrote).toBe(2);
    expect(r.steps[6]!.note).toBe('The current table is lost. The root still points to the shadow table, so pages 1 and 2 have their old values back. Nothing to undo, nothing to redo.');
    expect(r.answer).toBe('After a crash now, the pages would hold 10, 25, 30, 44. Every change that is left was committed.');
  });

  it('a half-finished transfer never shows', () => {
    const r = run(SHADOW_EXAMPLES[1]!.fields);
    expect(r.steps[2]!.shadow.map((b) => r.steps[2]!.blocks[b - 1])).toEqual([500, 300]);
    expect(r.safe).toEqual([400, 400]);
  });

  it('a page changed twice uses one new block, and an open change is reported', () => {
    const r = run({ pages: '5 6 7', ops: '3=70 3=71' });
    expect(r.steps[2]).toMatchObject({ current: [1, 2, 4], wrote: 4 });
    expect(r.steps[2]!.note).toBe('Page 3 already has its own new block, so block 4 is written again.');
    expect(r.answer).toBe('After a crash now, the pages would hold 5, 6, 7. The change to page 3 is not committed and would be lost.');
    expect(r.written).toBe(2);
    expect(run({ ops: 'commit crash' }).steps.slice(1).map((s) => s.note)).toEqual(['Nothing had changed, so the commit changes nothing.', 'Nothing was open, so nothing is lost. The shadow table is ready to use.']);
  });

  it('agrees with two plain copies of the database on random runs, crashing at every point', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 400; k++) {
      const n = 2 + Math.floor(rnd() * 5);
      const pages = Array.from({ length: n }, () => Math.floor(rnd() * 100));
      const ops = Array.from({ length: 16 }, (): ShadowOp => (rnd() < 0.7 ? { kind: 'write', page: 1 + Math.floor(rnd() * n), value: Math.floor(rnd() * 100) } : rnd() < 0.5 ? { kind: 'commit' } : { kind: 'crash' }));
      const r = solveShadow({ pages, ops });
      let saved = pages.slice();
      let now = pages.slice();
      ops.forEach((op, i) => {
        if (op.kind === 'write') now[op.page - 1] = op.value;
        else if (op.kind === 'commit') saved = now.slice();
        else now = saved.slice();
        const s = r.steps[i + 1]!;
        expect(s.shadow.map((b) => s.blocks[b - 1])).toEqual(saved);
        expect(s.current.map((b) => s.blocks[b - 1])).toEqual(now);
        expect(new Set(s.current).size).toBe(n);
        // A write never touches a block that the shadow table needs.
        if (s.wrote) expect(s.shadow).not.toContain(s.wrote);
      });
      expect(r.safe).toEqual(saved);
    }
  });

  it('counts neighbours that stay side by side', () => {
    expect(run({ pages: '1 2 3', ops: '1=1 crash' }).inOrder).toBe(2);
    expect(run(SHADOW_EXAMPLES[3]!.fields).inOrder).toBe(0);
  });

  it('clear mistakes', () => {
    const err = (f: Partial<ShadowFields>) => parseShadow({ ...base, ...f }).error;
    expect(err({ pages: '1' })).toBe('Type 2 to 6 page values, such as 10 20 30 40.');
    expect(err({ pages: '1 x' })).toBe('"x" is not a whole number of up to 4 digits.');
    expect(err({ ops: '' })).toBe('Type the steps, such as 2=25 4=44 commit.');
    expect(err({ ops: '1=1 '.repeat(17) })).toBe('Use at most 16 steps.');
    expect(err({ ops: 'undo' })).toBe('"undo" is not a step. Use page=value, commit or crash.');
    expect(err({ ops: '9=1' })).toBe('There is no page 9. The pages are 1 to 4.');
    expect(err({ ops: '1=1.5' })).toBe('"1.5" is not a whole number of up to 4 digits.');
    expect(parseShadow({ pages: '1, −2', ops: '1 = 3 COMMIT' }).values).toEqual({ pages: [1, -2], ops: [{ kind: 'write', page: 1, value: 3 }, { kind: 'commit' }] });
  });
});
