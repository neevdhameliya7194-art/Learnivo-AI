import { describe, expect, it } from 'vitest';
import { chromaticNumber, parseRegAlloc, solveRegAlloc } from '../src/regalloc';

const run = (e: string, k: string) => {
  const p = parseRegAlloc(e, k);
  if (!p.values) throw new Error(p.error);
  return solveRegAlloc(p.values);
};

/** Fewest colours by trying every assignment (independent of the backtracking search). */
function bruteChromatic(n: number, edges: [number, number][]): number {
  for (let k = 1; k <= n; k++) {
    const total = k ** n;
    for (let code = 0; code < total; code++) {
      const col: number[] = [];
      let c = code;
      for (let i = 0; i < n; i++) {
        col.push(c % k);
        c = Math.floor(c / k);
      }
      if (edges.every(([a, b]) => col[a] !== col[b])) return k;
    }
  }
  return n;
}

/** Size of the K-core: repeatedly delete nodes of degree < K in any order. */
function kCore(n: number, edges: [number, number][], k: number): number {
  const alive = new Set(Array.from({ length: n }, (_, i) => i));
  let changed = true;
  while (changed) {
    changed = false;
    for (const v of [...alive]) {
      const d = edges.filter(([a, b]) => (a === v && alive.has(b)) || (b === v && alive.has(a))).length;
      if (d < k) {
        alive.delete(v);
        changed = true;
      }
    }
  }
  return alive.size;
}

describe('Register allocation by graph colouring', () => {
  it('textbook: five variables simplify completely with 3 registers', () => {
    const r = run('a-b, a-c, b-c, b-d, c-d, d-e', '3');
    expect(r.spilled).toEqual([]);
    expect(r.candidates).toEqual([]);
    expect(r.simplifiedFirst).toBe(5);
    expect(r.chromatic).toBe(3);
    expect(r.reg).toEqual([2, 3, 1, 2, 1]);
    expect(r.answer).toBe('All 5 variables fit in 3 registers: a → R2, b → R3, c → R1, d → R2, e → R1; the fewest registers possible is 3.');
  });

  it('K4 with 3 registers spills one variable; it needs 4', () => {
    const r = run('a-b, a-c, a-d, b-c, b-d, c-d', '3');
    expect(r.steps[0]!.phase).toBe('spill');
    expect(r.spilled.map((v) => r.input.nodes[v])).toEqual(['a']);
    expect(r.chromatic).toBe(4);
    expect(r.answer).toBe('With 3 registers, a is spilled to memory and b → R3, c → R2, d → R1; at least 4 registers are needed to avoid spilling.');
  });

  it('optimistic colouring: a 4-cycle with 2 registers needs a spill candidate but no actual spill', () => {
    const r = run('a-b, b-c, c-d, d-a', '2');
    expect(r.candidates).toEqual([0]);
    expect(r.spilled).toEqual([]);
    expect(r.simplifiedFirst).toBe(0);
    expect(r.steps.at(-1)!.note).toBe('Select: pop a; its coloured neighbours use R1, so it gets R2 — the possible spill was coloured after all.');
    expect(r.answer).toBe('All 4 variables fit in 2 registers: a → R2, b → R1, c → R2, d → R1 (a was pushed as a possible spill but still got a register); the fewest registers possible is 2.');
  });

  it('a triangle with a tail spills with 2 registers after simplifying the tail', () => {
    const r = run('a-b, a-c, b-c, c-d, d-e', '2');
    expect(r.simplifiedFirst).toBe(2);
    expect(r.answer).toBe('With 2 registers, a is spilled to memory and b → R2, c → R1, d → R2, e → R1; at least 3 registers are needed to avoid spilling.');
  });

  it('isolated variables and K = 1', () => {
    const r = run('x, y, z', '1');
    expect(r.input.nodes).toEqual(['x', 'y', 'z']);
    expect(r.reg).toEqual([1, 1, 1]);
    expect(r.chromatic).toBe(1);
    expect(r.answer).toBe('All 3 variables fit in 1 register: x → R1, y → R1, z → R1; the fewest registers possible is 1.');
  });

  it('random graphs: colouring is proper, spills are forced, chromatic number and simplify count are right', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const n = 2 + Math.floor(rnd() * 6);
      const edges: [number, number][] = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rnd() < 0.45) edges.push([i, j]);
      const k = 1 + Math.floor(rnd() * 4);
      const nodes = Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i));
      const r = solveRegAlloc({ nodes, edges, k });
      for (const [a, b] of edges) if (r.reg[a] && r.reg[b]) expect(r.reg[a]).not.toBe(r.reg[b]);
      for (const v of r.spilled) expect(r.candidates).toContain(v);
      for (const v of r.reg) expect(v).toBeLessThanOrEqual(k);
      expect(r.chromatic).toBe(bruteChromatic(n, edges));
      expect(chromaticNumber(n, edges)).toBe(r.chromatic);
      expect(r.simplifiedFirst === n ? 0 : n - r.simplifiedFirst).toBe(kCore(n, edges, k));
      if (r.simplifiedFirst === n) expect(r.spilled).toEqual([]);
      if (k >= r.chromatic && r.simplifiedFirst === n) expect(r.spilled).toEqual([]);
      expect(r.steps.length).toBe(2 * n);
    }
  });

  it('parses dashes, newlines and semicolons and sorts names', () => {
    const p = parseRegAlloc('t1 – b\nb-a; a - t1', '2');
    expect(p.values!.nodes).toEqual(['a', 'b', 't1']);
    expect(p.values!.edges).toEqual([
      [0, 1],
      [0, 2],
      [1, 2],
    ]);
  });

  it('every error message', () => {
    expect(parseRegAlloc('a-b', '0').error).toBe('Registers K is a whole number from 1 to 8.');
    expect(parseRegAlloc('a-b', '2.5').error).toBe('Registers K is a whole number from 1 to 8.');
    expect(parseRegAlloc(' , ', '2').error).toBe('Enter the interference edges, such as a-b, b-c.');
    expect(parseRegAlloc('a-b, 9x', '2').error).toBe('“9x” is not a variable name: use a letter then up to 3 letters or digits.');
    expect(parseRegAlloc('a-b-c', '2').error).toBe('“a-b-c” is not an edge: write two variables joined by a dash, such as a-b.');
    expect(parseRegAlloc('a-longname', '2').error).toBe('“longname” is not a variable name: use a letter then up to 3 letters or digits.');
    expect(parseRegAlloc('a-a', '2').error).toBe('a-a joins a variable to itself; a variable never interferes with itself.');
    expect(parseRegAlloc('a-b, b-a', '2').error).toBe('The edge a-b is listed twice.');
    expect(parseRegAlloc('a-b, c-d, e-f, g-h, i-j, k', '2').error).toBe('Use at most 10 variables; there are 11.');
    const many = [];
    for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) many.push(`v${i}-v${j}`);
    expect(parseRegAlloc(many.join(','), '2').error).toBe('Use at most 40 edges.');
  });
});
