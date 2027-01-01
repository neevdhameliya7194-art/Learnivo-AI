import { describe, expect, it } from 'vitest';
import { aptitudeRng } from '../src/aptitude';
import { parsePick, PICK_EXAMPLES, solvePick } from '../src/pickarea';

const run = (text: string) => {
  const p = parsePick(text);
  if (!p.values) throw new Error(p.error);
  return solvePick(p.values);
};

describe("Pick's theorem", () => {
  it('rectangle and triangle by hand', () => {
    const r = run('0,0 4,0 4,3 0,3');
    expect([r.area, r.inside.length, r.border.length]).toEqual([12, 6, 14]);
    const t = run('0,0 6,0 2,5');
    expect([t.area, t.inside.length, t.border.length]).toEqual([15, 12, 8]);
    expect(t.answer).toBe('Area = 12 + 8 ÷ 2 − 1 = 15 squares.');
    expect(run('0,0 3,2 7,5')).toMatchObject({ area: 0.5, inside: [], border: [{}, {}, {}] });
  });

  it('counted points satisfy the theorem on random shapes, whichever way round', () => {
    const r = aptitudeRng(9);
    let done = 0;
    while (done < 400) {
      const n = 3 + Math.floor(r() * 7);
      const text = Array.from({ length: n }, () => `${Math.floor(r() * 13)},${Math.floor(r() * 13)}`);
      const p = parsePick(text.join(' '));
      if (!p.values) continue;
      done++;
      const o = solvePick(p.values);
      expect(o.inside.length + o.border.length / 2 - 1).toBe(o.area);
      expect(o.edges.reduce((s, e) => s + e.steps, 0)).toBe(o.border.length);
      const back = solvePick([...p.values].reverse());
      expect([back.area, back.inside.length, back.twice]).toEqual([o.area, o.inside.length, -o.twice]);
    }
  });

  it('examples are valid', () => {
    for (const e of PICK_EXAMPLES) expect(parsePick(e.text).error).toBeUndefined();
  });

  it('clear mistakes', () => {
    const bad = (t: string) => parsePick(t).error;
    expect(bad('0,0 1,1')).toBe('Give 3 to 12 corners, such as 0,0 6,0 2,5.');
    expect(bad('0,0 1,1 13,2')).toBe('“13,2” is not a corner. Use two whole numbers from 0 to 12, such as 3,5.');
    expect(bad('0,0 1,x 3,2')).toBe('“1,x” is not a corner. Use two whole numbers from 0 to 12, such as 3,5.');
    expect(bad('0,0 4,0 4,3 0,0')).toBe('The corner 0,0 is there twice. The shape closes by itself.');
    expect(bad('0,0 1,1 3,3')).toBe('All corners lie on one line, so there is no area.');
    expect(bad('0,0 4,4 4,0 0,4')).toBe('Two edges cross or touch. List the corners in order round the shape.');
    expect(bad('0,0 6,0 3,0 3,4')).toBe('Two edges run over each other. Go round the shape once.');
    expect(bad('0,0 6,0 6,4 3,0 0,4')).toBe('Two edges cross or touch. List the corners in order round the shape.');
  });
});
