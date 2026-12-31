import { describe, expect, it } from 'vitest';
import { aptitudeRng } from '../src/aptitude';
import { parseSil, SIL_EXAMPLES, solveSil } from '../src/silhouette';

const run = (text: string) => {
  const p = parseSil(text);
  if (!p.values) throw new Error(p.error);
  return solveSil(p.values);
};

describe('silhouette score', () => {
  it('four points on a line by hand', () => {
    // 0 and 2 against 10 and 12: first point a = 2, b = 11; second a = 2, b = 9.
    const r = run('0,0 2,0\n10,0 12,0');
    expect(r.rows.map((x) => [x.a, x.b])).toEqual([[2, 11], [2, 9], [2, 9], [2, 11]]);
    expect(r.mean).toBeCloseTo((9 / 11 + 7 / 9) / 2, 12);
    expect(r.misfits).toEqual([]);
  });

  it('three groups beat two and four on the same points', () => {
    const [three, two, four] = SIL_EXAMPLES.map((e) => run(e.text).mean);
    expect(three!).toBeGreaterThan(two!);
    expect(three!).toBeGreaterThan(four!);
  });

  it('a point alone in its group scores 0, and a point in the wrong group is named', () => {
    const r = run('1,1 2,1\n9,9');
    expect(r.rows[2]).toMatchObject({ a: null, s: 0 });
    const w = run(SIL_EXAMPLES[3]!.text);
    expect(w.misfits).toEqual([3]);
    expect(w.answer).toContain('One point, (7, 2), is closer to group B than to its own.');
  });

  it('random points: bounds, a second way to work it out, and no change when shifted or scaled', () => {
    const r = aptitudeRng(5);
    for (let n = 0; n < 200; n++) {
      const groups = 2 + Math.floor(r() * 3);
      const pts = Array.from({ length: groups + 3 + Math.floor(r() * 7) }, (_, i) => ({ x: r() * 20, y: r() * 20, group: i < groups ? i : Math.floor(r() * groups) }));
      const o = solveSil({ points: pts, groups });
      o.rows.forEach((row, i) => {
        const mean = (g: number) => {
          const d = pts.filter((p, j) => p.group === g && j !== i).map((p) => Math.sqrt((p.x - pts[i]!.x) ** 2 + (p.y - pts[i]!.y) ** 2));
          return d.length ? d.reduce((s, v) => s + v, 0) / d.length : NaN;
        };
        const a = mean(row.group);
        const b = Math.min(...Array.from({ length: groups }, (_, g) => g).filter((g) => g !== row.group).map(mean));
        const s = Number.isNaN(a) ? 0 : a < b ? 1 - a / b : b / a - 1;
        expect(row.s).toBeCloseTo(s, 9);
        expect(Math.abs(row.s)).toBeLessThanOrEqual(1);
      });
      expect(solveSil({ points: pts.map((p) => ({ ...p, x: 3 * p.x - 7, y: 3 * p.y + 2 })), groups }).mean).toBeCloseTo(o.mean, 9);
    }
  });

  it('clear mistakes', () => {
    const bad = (t: string) => parseSil(t).error;
    expect(bad('1,1 2,2')).toBe('Write 2 to 4 groups, one on each line.');
    expect(bad('1,1 2\n3,3')).toBe('“2” is not a point. Write points like 1,2 with spaces between them.');
    expect(bad('1,1 200,2\n3,3')).toBe('Coordinates go from −100 to 100.');
    expect(bad('1,1 2,2\n1,1')).toBe('The point 1,1 is there twice.');
    expect(bad('1,1\n2,2')).toBe('Use at least 3 points in all.');
    expect(bad(`${Array.from({ length: 16 }, (_, i) => `${i},0`).join(' ')}\n1,1`)).toBe('Use at most 16 points in all.');
  });
});
