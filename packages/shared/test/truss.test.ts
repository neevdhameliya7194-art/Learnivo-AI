import { describe, expect, it } from 'vitest';
import { parseTruss, solveTruss, trussNum } from '../src/truss';

const run = (...a: Parameters<typeof parseTruss>) => {
  const p = parseTruss(...a);
  if (!p.values) throw new Error(p.error);
  return solveTruss(p.values);
};
const force = (r: ReturnType<typeof run>, name: string) => r.members.find((m) => m.name === name)!.force;

describe('Trusses by the method of joints', () => {
  it('a triangle with a load at the apex: textbook member forces and reactions', () => {
    const r = run('A 0 0, B 4 0, C 2 3', 'AB BC CA', 'A pin, B roller', 'C 0 -10');
    // Each support takes 5 kN; the inclined members carry 5/sin θ, the tie 5/tan θ.
    expect(force(r, 'AB')).toBeCloseTo((5 * 2) / 3, 9);
    expect(force(r, 'CA')).toBeCloseTo((-5 * Math.sqrt(13)) / 3, 9);
    expect(r.answer).toBe('Largest force: BC, 6.009 kN compression. Reactions: A (0, 5) kN, B 5 kN.');
    expect(r.joints[2]!.terms).toEqual(['BC 6.009 kN pushes away from B', 'CA 6.009 kN pushes away from A', 'load (0, −10)']);
    expect(r.degree).toEqual({ m: 3, r: 3, j: 3 });
  });

  it('finds the zero-force member at an unloaded joint with two collinear members', () => {
    const r = run('A 0 0, B 3 0, C 6 0, D 3 4', 'AB BC CD DA BD', 'A pin, C roller', 'D 0 -12');
    expect(r.members.map((m) => [m.name, trussNum(m.force), m.state])).toEqual([
      ['AB', '4.5', 'tension'],
      ['BC', '4.5', 'tension'],
      ['CD', '−7.5', 'compression'],
      ['DA', '−7.5', 'compression'],
      ['BD', '0', 'zero'],
    ]);
    expect(r.answer).toBe('Largest force: DA, 7.5 kN compression. Reactions: A (0, 6) kN, C 6 kN. Zero-force member: BD.');
  });

  it('a horizontal load gives a horizontal reaction at the pin only', () => {
    const r = run('A 0 0, B 4 0, C 2 3', 'AB BC CA', 'A pin, B roller', 'C 5 0');
    expect(r.reactions).toEqual([
      { joint: 0, name: 'A', rx: -5, ry: -3.75, kind: 'pin' },
      { joint: 1, name: 'B', rx: 0, ry: 3.75, kind: 'roller' },
    ]);
  });

  it('on random Pratt and Warren trusses every joint balances, and the whole truss balances forces and moments', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 120; t++) {
      const panels = 2 + Math.floor(rnd() * 3);
      const w = 2 + Math.floor(rnd() * 3);
      const h = 2 + Math.floor(rnd() * 3);
      const names = 'ABCDEFGHIJ';
      const bottom = Array.from({ length: panels + 1 }, (_, i) => ({ n: names[i]!, x: i * w, y: 0 }));
      const top = Array.from({ length: panels - 1 }, (_, i) => ({ n: names[panels + 1 + i]!, x: (i + 1) * w, y: h }));
      const js = [...bottom, ...top];
      const mem: string[] = [];
      for (let i = 0; i < panels; i++) mem.push(bottom[i]!.n + bottom[i + 1]!.n);
      for (let i = 0; i < panels - 2; i++) mem.push(top[i]!.n + top[i + 1]!.n);
      mem.push(bottom[0]!.n + top[0]!.n, bottom[panels]!.n + top[panels - 2]!.n);
      for (let i = 0; i < panels - 1; i++) mem.push(bottom[i + 1]!.n + top[i]!.n);
      for (let i = 0; i < panels - 2; i++) mem.push((rnd() < 0.5 ? bottom[i + 1]!.n + top[i + 1]!.n : bottom[i + 2]!.n + top[i]!.n));
      const loads = js.filter(() => rnd() < 0.5).map((j) => `${j.n} ${Math.round(rnd() * 10 - 5)} ${-Math.round(rnd() * 20)}`);
      loads.push(`${top[0]!.n} 0 -10`);
      const r = run(js.map((j) => `${j.n} ${j.x} ${j.y}`).join(', '), mem.join(' '), `${bottom[0]!.n} pin, ${bottom[panels]!.n} roller`, loads.join(', '));
      const inp = r.input;
      // Independent residual at each joint from the answers alone.
      inp.joints.forEach((jt, i) => {
        let sx = 0;
        let sy = 0;
        for (const m of r.members) {
          if (m.a !== i && m.b !== i) continue;
          const o = inp.joints[m.a === i ? m.b : m.a]!;
          sx += (m.force * (o.x - jt.x)) / m.length;
          sy += (m.force * (o.y - jt.y)) / m.length;
        }
        for (const re of r.reactions.filter((x) => x.joint === i)) (sx += re.rx), (sy += re.ry);
        for (const l of inp.loads.filter((x) => x.joint === i)) (sx += l.fx), (sy += l.fy);
        expect(Math.abs(sx) + Math.abs(sy)).toBeLessThan(1e-8);
      });
      // Whole truss: ΣF = 0 and ΣM about A = 0 from reactions and loads only.
      const all = [...r.reactions.map((re) => ({ j: re.joint, fx: re.rx, fy: re.ry })), ...inp.loads.map((l) => ({ j: l.joint, fx: l.fx, fy: l.fy }))];
      expect(Math.abs(all.reduce((s, f) => s + f.fx, 0))).toBeLessThan(1e-8);
      expect(Math.abs(all.reduce((s, f) => s + f.fy, 0))).toBeLessThan(1e-8);
      expect(Math.abs(all.reduce((s, f) => s + inp.joints[f.j]!.x * f.fy - inp.joints[f.j]!.y * f.fx, 0))).toBeLessThan(1e-7);
      expect(r.joints.every((j) => j.sumX === 0 && j.sumY === 0)).toBe(true);
    }
  });

  it('clear mistakes', () => {
    const ok = ['A 0 0, B 4 0, C 2 3', 'AB BC CA', 'A pin, B roller', 'C 0 -10'] as const;
    expect(parseTruss('A 0, B 4 0, C 2 3', ok[1], ok[2], ok[3]).error).toBe('"A 0" should be a joint name and its x and y, such as A 0 0.');
    expect(parseTruss('A 0 0, B 4 0', 'AB', ok[2], ok[3]).error).toBe('A truss needs at least 3 joints, such as A 0 0, B 4 0, C 2 3.');
    expect(parseTruss('A 0 0, A 4 0, C 2 3', ok[1], ok[2], ok[3]).error).toBe('Joint A is listed twice.');
    expect(parseTruss('A 0 0, B 0 0, C 2 3', ok[1], ok[2], ok[3]).error).toBe('Joints A and B are at the same point.');
    expect(parseTruss('A 0 0, B 400 0, C 2 3', ok[1], ok[2], ok[3]).error).toBe('Keep coordinates within ±100 m.');
    expect(parseTruss(ok[0], 'AB BD CA', ok[2], ok[3]).error).toBe('"BD" is not a member between two listed joints. Write AB, or A-B for longer names.');
    expect(parseTruss(ok[0], 'AB AB CA', ok[2], ok[3]).error).toBe('Member AB is listed twice.');
    expect(parseTruss(ok[0], 'AA BC CA', ok[2], ok[3]).error).toBe('Member AA joins a joint to itself.');
    expect(parseTruss(ok[0], ' ', ok[2], ok[3]).error).toBe('List the members, such as AB BC CA.');
    expect(parseTruss(ok[0], ok[1], 'A fixed', ok[3]).error).toBe('"A fixed" should be a joint and pin or roller, such as A pin.');
    expect(parseTruss(ok[0], ok[1], 'A pin, A roller', ok[3]).error).toBe('Joint A has two supports.');
    expect(parseTruss(ok[0], ok[1], '', ok[3]).error).toBe('Give the supports, such as A pin, B roller.');
    expect(parseTruss(ok[0], ok[1], ok[2], 'C down').error).toBe('"C down" should be a joint and the load\'s x and y parts in kN, such as C 0 −10.');
    expect(parseTruss(ok[0], ok[1], ok[2], 'C 0 0').error).toBe('Give at least one load, such as C 0 −10 (10 kN downwards at C).');
    expect(parseTruss(ok[0], ok[1], ok[2], 'C 0 -20000').error).toBe('Keep each load within ±10000 kN.');
    expect(parseTruss('A 0 0, B 4 0, C 2 3, D 9 9', ok[1], ok[2], ok[3]).error).toBe('Joint D is not connected to any member.');
    expect(parseTruss(ok[0], 'AB BC', ok[2], ok[3]).error).toBe('m + r = 2 + 3 = 5 is less than 2j = 6: the truss is a mechanism and would collapse. Add members or supports.');
    expect(parseTruss(ok[0], ok[1], 'A pin, B pin', ok[3]).error).toBe('m + r = 3 + 4 = 7 is more than 2j = 6: the truss is statically indeterminate, so the method of joints alone cannot solve it. Remove a member or support.');
    expect(parseTruss('A 0 0, B 4 0, C 8 0', ok[1], ok[2], ok[3]).error).toContain('It is geometrically unstable.');
    expect(parseTruss(ok[0], 'A-B B-C C-A', ok[2], 'C 0 −10, C 0 −10').values?.loads).toEqual([{ joint: 2, fx: 0, fy: -20 }]);
  });
});
