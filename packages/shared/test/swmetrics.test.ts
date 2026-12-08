import { describe, expect, it } from 'vitest';
import { cocomo, cyclomatic, parseFlowGraph, parseKloc } from '../src/swmetrics';

describe('basic COCOMO', () => {
  it('the textbook 400 KLOC project in all three modes', () => {
    // Widely quoted worked example: organic 1295.31 PM and 38.07 months; semi-detached 2462.79 and 38.45; embedded 4772.81 and 37.59.
    const o = cocomo(400, 'organic');
    expect(o.effort).toBeCloseTo(1295.31, 1);
    expect(o.time).toBeCloseTo(38.07, 1);
    const s = cocomo(400, 'semidetached');
    expect(s.effort).toBeCloseTo(2462.79, 1);
    expect(s.time).toBeCloseTo(38.45, 1);
    const e = cocomo(400, 'embedded');
    expect(e.effort).toBeCloseTo(4772.81, 1);
    expect(e.time).toBeCloseTo(37.59, 1);
    expect(o.compare.map((c) => c.label)).toEqual(['Organic', 'Semi-detached', 'Embedded']);
    expect(o.compare[2]!.effort).toBe('4772.81');
  });
  it('a 32 KLOC organic project, line by line', () => {
    const r = cocomo(32, 'organic');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Effort E = a × KLOC^b = 2.4 × 32^1.05 = 91.33 person-months',
      'Development time D = c × E^d = 2.5 × 91.33^0.38 = 13.9 months',
      'Average staff = E/D = 91.33/13.9 = 6.57 people',
      'Productivity = size/E = 32000/91.33 = 350.37 lines per person-month',
    ]);
    expect(r.people).toBeCloseTo(r.effort / r.time, 12);
  });
  it('size mistakes, and effort grows faster than size', () => {
    expect(parseKloc('').error).toContain('KLOC');
    expect(parseKloc('0').error).toContain('positive number');
    expect(parseKloc('-3').error).toContain('positive number');
    expect(parseKloc('200000').error).toContain('at most 100,000');
    expect(parseKloc(' 1,250.5 ').kloc).toBe(1250.5);
    for (const mode of ['organic', 'semidetached', 'embedded'] as const) {
      let last = 0;
      for (const k of [1, 2, 5, 10, 50, 100, 1000]) {
        const r = cocomo(k, mode);
        expect(r.effort).toBeGreaterThan(last);
        last = r.effort;
        // Doubling the size more than doubles the effort (b > 1).
        expect(cocomo(2 * k, mode).effort).toBeGreaterThan(2 * r.effort);
      }
    }
  });
});

describe('cyclomatic complexity', () => {
  it('an if-else inside a loop', () => {
    // 1 → 2 (loop test) → 3 (if) → 4 / 5 → 6 → 2, and 2 → 7 (exit).
    const g = parseFlowGraph('1-2, 2-3, 3-4, 3-5, 4-6, 5-6, 6-2, 2-7').graph!;
    const r = cyclomatic(g);
    expect(r.edgeLine).toBe('V(G) = E − N + 2P = 8 − 7 + 2 × 1 = 3');
    expect(r.decisionLine).toBe('Decision nodes: 2, 3. V(G) = decisions + 1 = 2 + 1 = 3');
    expect(r.regionLine).toBe('If the graph is drawn without crossing edges, it has 3 regions: 2 enclosed, plus the outside.');
    expect(r.pathsLine).toBe('3 linearly independent paths: a basis-path test set needs at most 3 test cases to cover every edge.');
    expect(r.risk).toBe('1 to 10: simple, low risk.');
  });
  it('straight-line code, a switch, and two separate graphs', () => {
    const line = cyclomatic(parseFlowGraph('a->b; b->c').graph!);
    expect(line.value).toBe(1);
    expect(line.decisionLine).toBe('Decision nodes: none. V(G) = decisions + 1 = 0 + 1 = 1');
    expect(line.pathsLine).toContain('1 linearly independent path:');
    const sw = cyclomatic(parseFlowGraph('s-a, s-b, s-c, a-e, b-e, c-e').graph!);
    expect(sw.value).toBe(3);
    expect(sw.decisionLine).toBe('Decision nodes: s (3 ways out, counts as 2). V(G) = decisions + 1 = 2 + 1 = 3');
    const two = cyclomatic(parseFlowGraph('1-2, 2-3, 1-3, 4-5').graph!);
    expect(two.components).toBe(2);
    expect(two.edgeLine).toBe('V(G) = E − N + 2P = 4 − 5 + 2 × 2 = 3');
    expect(two.decisionLine).toContain('this graph has 2 parts and 2 exit nodes');
    expect(two.regionLine).toBe('Counting regions applies to a single connected graph.');
  });
  it('reading mistakes', () => {
    expect(parseFlowGraph('').error).toContain('Type the edges');
    expect(parseFlowGraph('1-2, 2=3').error).toBe('"2=3" is not an edge. Write it as 1-2 or A->B.');
    expect(parseFlowGraph('1-2, 1-2').error).toBe('The edge 1-2 is listed twice.');
    expect(parseFlowGraph(Array.from({ length: 31 }, (_, i) => `${i}-${i + 1}`).join(',')).error).toBe('Use at most 30 nodes.');
    expect(parseFlowGraph('1 2\nA → B; x>y').graph!.edges).toEqual([['1', '2'], ['A', 'B'], ['x', 'y']]);
  });
  it('random structured graphs: decisions + 1 equals E − N + 2', () => {
    let seed = 57;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let checked = 0;
    for (let t = 0; t < 400; t++) {
      // A chain 0 → 1 → … → n with extra forward and backward edges: one entry, one exit, connected.
      const n = 2 + Math.floor(rnd() * 12);
      const edges = new Set<string>();
      for (let i = 0; i < n; i++) edges.add(`${i}-${i + 1}`);
      for (let k = 0; k < Math.floor(rnd() * 10); k++) {
        const a = Math.floor(rnd() * n);
        const b = Math.floor(rnd() * (n + 1));
        if (a !== b) edges.add(`${a}-${b}`);
      }
      const r = cyclomatic(parseFlowGraph([...edges].join(',')).graph!);
      const binary = r.decisions.reduce((acc, d) => acc + d.out - 1, 0);
      expect(r.components).toBe(1);
      expect(r.value).toBe(binary + 1);
      expect(r.decisionLine).toContain(`= ${r.value}`);
      expect(r.value).toBeGreaterThanOrEqual(1);
      checked++;
    }
    expect(checked).toBe(400);
  });
});
