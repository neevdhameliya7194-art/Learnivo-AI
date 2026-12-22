import { describe, expect, it } from 'vitest';
import { parseCowFork, solveCowFork } from '../src/cowfork';

const run = (script: string, pages = 'a b c') => {
  const p = parseCowFork({ pages, script });
  if (!p.values) throw new Error(p.error);
  return solveCowFork(p.values);
};
const error = (script: string, pages = 'a b c') => parseCowFork({ pages, script }).error;

describe('Copy-on-write fork', () => {
  it('shares at fork, copies on the first write, then reuses the frame left with one user', () => {
    const r = run('fork P A, write A 2 x, write P 2 y, write P 2 z');
    expect(r.rows[0]!.frames).toEqual([{ id: 1, value: 'a', refs: 2 }, { id: 2, value: 'b', refs: 2 }, { id: 3, value: 'c', refs: 2 }]);
    expect(r.rows.map((x) => x.effect)).toEqual(['fork', 'copy', 'reuse', 'plain']);
    expect(r.rows[1]!.touched).toBe(4);
    expect([r.copies, r.faults, r.eagerCopies, r.peak, r.eagerPeak]).toEqual([1, 2, 3, 4, 6]);
    expect(r.answer).toBe('1 page copied instead of 3: copy-on-write saves 2. At most 4 frames in use, against 6.');
  });

  it('fork then exec copies nothing', () => {
    const r = run('fork P A, exec A, write P 1 z');
    expect(r.copies).toBe(0);
    expect(r.rows[1]!.tables[1]).toEqual({ name: 'A', entries: null });
    expect(r.rows[2]!.effect).toBe('reuse');
  });

  it('exit frees only frames that nobody else uses', () => {
    const r = run('fork P A, write A 1 x, exit A');
    expect(r.rows[2]!.note).toBe('A ends and lets go of its pages: 1 frame had no other user and is freed.');
    expect(r.rows[2]!.frames).toHaveLength(3);
    expect(run('exit P').rows[0]!.frames).toEqual([]);
    expect(run('fork P A, exec A, exit A').rows[2]!.note).toBe('A ends. It let go of its old pages at exec, so nothing changes here.');
    expect(run('write P 1 q').answer).toBe('There is no fork here, so nothing is shared and nothing is copied.');
    expect(run('fork P A, write A 1 x, write A 2 y, write A 3 z').answer).toContain('nothing saved here');
  });

  it('random scripts: every process sees what separate copies would give, and counts stay right', () => {
    let seed = 9;
    const rnd = (k: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 4) % k;
    for (let t = 0; t < 1500; t++) {
      const n = 1 + rnd(6);
      const pages = Array.from({ length: n }, (_, i) => `p${i}`);
      const own = new Map<string, string[] | null>([['P', pages.slice()]]);
      const script: string[] = [];
      const wants: Map<string, string[] | null>[] = [];
      let next = 0;
      for (let k = 0; k < 20; k++) {
        const names = [...own.keys()].filter((x) => own.get(x));
        if (!names.length) break;
        const who = names[rnd(names.length)]!;
        const d = rnd(10);
        if (d < 3 && own.size < 5 && next < 15) {
          const child = 'ABCDEFGHIJKLMNO'[next++]!;
          own.set(child, own.get(who)!.slice());
          script.push(`fork ${who} ${child}`);
        } else if (d < 8) {
          const page = rnd(n);
          own.get(who)![page] = `w${k}`;
          script.push(`write ${who} ${page + 1} w${k}`);
        } else if (d === 8) {
          own.delete(who);
          script.push(`exit ${who}`);
        } else {
          own.set(who, null);
          script.push(`exec ${who}`);
        }
        wants.push(new Map([...own].map(([a, b]) => [a, b && b.slice()])));
      }
      const r = run(script.join(', '), pages.join(' '));
      r.rows.forEach((row, i) => {
        const at = new Map(row.frames.map((f) => [f.id, f]));
        expect(new Map(row.tables.map((x) => [x.name, x.entries && x.entries.map((e) => at.get(e.frame)!.value)]))).toEqual(wants[i]);
        const entries = row.tables.flatMap((x) => x.entries ?? []);
        for (const f of row.frames) expect(f.refs).toBe(entries.filter((e) => e.frame === f.id).length);
        for (const e of entries) if (e.writable) expect(at.get(e.frame)!.refs).toBe(1);
        expect(row.frames.every((f) => f.refs > 0)).toBe(true);
      });
      expect(r.copies).toBeLessThanOrEqual(r.eagerCopies);
      expect(r.peak).toBeLessThanOrEqual(r.eagerPeak);
    }
  });

  it('mistakes', () => {
    expect(error('exit P', '')).toBe('Give 1 to 6 pages, such as a b c.');
    expect(error('exit P', 'long1')).toBe('"long1" is too long. Use up to 3 characters for each page.');
    expect(error('')).toBe('Type some events, such as fork P A, write A 1 x.');
    expect(error('read P 1,'.repeat(25))).toBe('Use at most 24 events.');
    expect(error('jump P')).toBe('"jump P" is not an event. Use fork P A, write A 1 x, read P 1, exec A or exit A.');
    expect(error('write A 1 x')).toBe('In "write A 1 x", A is not running.');
    expect(error('exec P, read P 1')).toBe('In "read P 1", P has already run exec, so its old pages are gone.');
    expect(error('fork P 12')).toBe('Name each child with one letter, such as A.');
    expect(error('fork P A, exit A, fork P A')).toBe('The name A is already taken.');
    expect(error('fork P A, fork P B, fork P C, fork P D, fork P E')).toBe('At most 5 processes can run at once.');
    expect(error('read P 4')).toBe('In "read P 4", the page must be 1 to 3.');
    expect(error('write P 1 abcd')).toBe('"abcd" is too long. Use up to 3 characters for each page.');
  });
});
