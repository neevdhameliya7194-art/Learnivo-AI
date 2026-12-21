import { describe, expect, it } from 'vitest';
import { parseActRec, solveActRec } from '../src/actrec';

const run = (...a: Parameters<typeof parseActRec>) => {
  const p = parseActRec(...a);
  if (!p.values) throw new Error(p.error);
  return solveActRec(p.values);
};

describe('Activation records: control and access links', () => {
  it('a sibling call follows access links back to the common parent', () => {
    const r = run('p in main, q in p, r in main', 'main p q r');
    expect(r.frames.map((f) => [f.proc, f.depth, f.control, f.access, f.hops])).toEqual([
      ['main', 1, null, null, 0],
      ['p', 2, 1, 1, 0],
      ['q', 3, 2, 2, 0],
      ['r', 2, 3, 1, 2],
    ]);
    expect(r.frames[3]!.note).toBe('q calls r (depth 2): control link to frame 3; follow 2 access links from q (depth 3 − 2 + 1 = 2) to reach frame 1 (main).');
    expect(r.frames[2]!.note).toBe("p calls q (depth 3): control link to frame 2; q is declared inside p, so its access link is the caller's own frame 2.");
    expect(r.answer).toBe('4 frames. The top frame, r, has its control link to frame 3 (q) and its access link to frame 1 (main); a variable of main is 1 access link away.');
    expect(r.reach).toEqual([
      { proc: 'r', frame: 4, hops: 0 },
      { proc: 'main', frame: 1, hops: 1 },
    ]);
  });

  it('recursion: each new frame links to the newest frame of its parent', () => {
    const r = run('p in main, q in p', 'main p q p q q');
    expect(r.frames.map((f) => f.access)).toEqual([null, 1, 2, 1, 4, 4]);
    expect(r.frames.map((f) => f.control)).toEqual([null, 1, 2, 3, 4, 5]);
    expect(r.reach.map((x) => `${x.proc}@${x.frame}:${x.hops}`)).toEqual(['q@6:0', 'p@4:1', 'main@1:2']);
  });

  it('only main: one frame', () => {
    expect(run('p in main', 'main').answer).toBe('Only main is running: one frame, no links.');
  });

  it('the access link is always the newest frame of the enclosing procedure (random legal runs)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 6);
      const names = ['main', ...Array.from({ length: n - 1 }, (_, i) => `p${i + 1}`)];
      const parent = names.map((_, i) => (i === 0 ? -1 : Math.floor(rnd() * i)));
      const nest = names.slice(1).map((nm, i) => `${nm} in ${names[parent[i + 1]!]}`).join(', ');
      const calls = [0];
      for (let k = 0; k < 10; k++) {
        const from = calls.at(-1)!;
        const anc: number[] = [];
        for (let x = from; x !== -1; x = parent[x]!) anc.push(x);
        const legal = names.map((_, i) => i).filter((i) => i > 0 && anc.includes(parent[i]!));
        if (!legal.length) break;
        calls.push(legal[Math.floor(rnd() * legal.length)]!);
      }
      const r = run(nest, calls.map((i) => names[i]).join(' '));
      r.frames.forEach((f, k) => {
        if (k === 0) return;
        const par = names[parent[calls[k]!]!]!;
        const newest = [...r.frames.slice(0, k)].reverse().find((g) => g.proc === par)!;
        expect(f.access).toBe(newest.n);
        expect(f.control).toBe(k);
      });
      // The hops to each enclosing procedure equal the depth difference.
      const top = r.frames.at(-1)!;
      r.reach.forEach((x) => expect(x.hops).toBe(top.depth - r.frames[x.frame - 1]!.depth));
    }
  });

  it('clear mistakes', () => {
    expect(parseActRec('', 'main').error).toBe('Type the nesting, like p in main, q in p.');
    expect(parseActRec('p main', 'main').error).toBe('"p main" should look like q in p: procedure q is declared inside p.');
    expect(parseActRec('p in p', 'main').error).toBe('p cannot be declared inside itself.');
    expect(parseActRec('p in main, p in q', 'main').error).toBe('p is declared twice. Each procedure has one enclosing procedure.');
    expect(parseActRec('p in main, q in r', 'main').error).toBe('Only one procedure can be outermost; main and r are both outside everything.');
    expect(parseActRec('p in q, q in p', 'p').error).toBe('The nesting goes round in a circle. One procedure (the main program) must be outermost.');
    expect(parseActRec('p in main, 9x in p', 'main').error).toBe('"9x" is not a procedure name. Use letters and digits, up to 8 characters.');
    expect(parseActRec('p in main', '').error).toBe('Type the calls in order, starting with main.');
    expect(parseActRec('p in main', 'main z').error).toBe('z is not in the nesting.');
    expect(parseActRec('p in main', 'p main').error).toBe('The run starts with the main program, main.');
    expect(parseActRec('p in main', 'main p main').error).toBe('main is the main program; nothing calls it.');
    expect(parseActRec('p in main, q in p', 'main q').error).toBe('main cannot call q: q is declared inside p, which does not enclose main.');
    expect(parseActRec('p in main', 'main p p p p p p p p p p p p').error).toBe('Use at most 12 frames.');
    expect(parseActRec('a in m, b in m, c in m, d in m, e in m, f in m, g in m, h in m', 'm').error).toBe('Use at most 8 procedures.');
  });
});
