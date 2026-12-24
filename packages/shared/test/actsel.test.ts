import { describe, expect, it } from 'vitest';
import { actSelSweep, parseActSel, solveActSel, type ActSelItem } from '../src/actsel';

const run = (t: string) => {
  const p = parseActSel(t);
  if (!p.values) throw new Error(p.error);
  return solveActSel(p.values);
};
const names = (xs: ActSelItem[]) => xs.map((x) => x.name).join(' ');
const clash = (a: ActSelItem, b: ActSelItem) => a.start < b.finish && b.start < a.finish;

describe('Activity selection', () => {
  it('the classic eleven activities', () => {
    const r = run('a1:1-4 a2:3-5 a3:0-6 a4:5-7 a5:3-9 a6:5-9 a7:6-10 a8:8-11 a9:8-12 a10:2-14 a11:12-16');
    expect(names(r.chosen)).toBe('a1 a4 a8 a11');
    expect(r.steps[0]!.note).toBe('a1 (1 to 4) finishes first of all, so take it. The room is free again at 4.');
    expect(r.steps[1]!.note).toBe('a2 (3 to 5) starts at 3, but a1 keeps the room until 4: skip it.');
    expect(r.steps[3]!.note).toBe('a4 (5 to 7) starts at 5, not before the room is free at 4: take it. The room is free again at 7.');
    expect(r.answer).toBe('One room can hold at most 4 of the 11 activities: a1, a4, a8, a11. Holding all of them needs 6 rooms.');
  });

  it('earliest start and shortest length can both lose', () => {
    const a = run('Long:0-10 B:1-3 C:4-6 D:7-9');
    expect([names(a.chosen), names(a.byStart)]).toEqual(['B C D', 'Long']);
    const b = run('P:0-5 Q:4-6 R:5-10');
    expect([names(b.chosen), names(b.byLength)]).toEqual(['P R', 'Q']);
  });

  it('touching activities do not clash', () => {
    const r = run('A:1-2 B:2-3');
    expect(r.answer).toBe('One room can hold at most 2 of the 2 activities: A, B. Holding all of them needs 1 room.');
    expect(run('A:1-2').answer).toContain('1 of the 1 activity: A.');
  });

  it('optimal against every subset, and rooms against the busiest moment (300 random inputs)', () => {
    let seed = 11;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 300; t++) {
      const items = Array.from({ length: 1 + rnd(9) }, (_, i) => {
        const start = rnd(20);
        return { name: `n${i}`, start, finish: start + 1 + rnd(8) };
      });
      const r = solveActSel(items);
      let best = 0;
      for (let m = 1; m < 1 << items.length; m++) {
        const set = items.filter((_, i) => m & (1 << i));
        if (set.length > best && set.every((x, i) => set.slice(i + 1).every((y) => !clash(x, y)))) best = set.length;
      }
      expect(r.chosen.length).toBe(best);
      for (const s of [r.chosen, r.byStart, r.byLength]) {
        expect(s.every((x, i) => s.slice(i + 1).every((y) => !clash(x, y)))).toBe(true);
        expect(s.length).toBeLessThanOrEqual(best);
      }
      expect(names(actSelSweep(items, (x) => x.finish)).split(' ').length).toBe(best);
      const at = (h: number) => items.filter((x) => x.start <= h && h < x.finish).length;
      const depth = Math.max(...items.map((x) => at(x.start)));
      expect(r.roomCount).toBe(depth);
      expect(at(r.busiest)).toBe(depth);
      items.forEach((x, i) => items.forEach((y, k) => i < k && r.rooms[i] === r.rooms[k] && expect(clash(x, y)).toBe(false)));
    }
  });

  it('clear mistakes', () => {
    expect(parseActSel(' ').error).toBe('Type the activities as name:start-finish, such as A:1-4 B:3-5.');
    expect(parseActSel(Array.from({ length: 17 }, (_, i) => `a${i}:1-2`).join(' ')).error).toBe('Use at most 16 activities.');
    expect(parseActSel('A 1-4').error).toBe('"A" should look like A:1-4 (a short name, a colon, start-finish).');
    expect(parseActSel('A:1-1001').error).toBe('Times go from 0 to 1000.');
    expect(parseActSel('A:4-4').error).toBe('A must finish after it starts.');
    expect(parseActSel('A:1-2 A:3-4').error).toBe('The name A is used twice.');
  });
});
