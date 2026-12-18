import { describe, expect, it } from 'vitest';
import { cpFalling, cpEval, cpPolyText, parseChromPoly, solveChromPoly } from '../src/chrompoly';
import { parseSimpleGraph, type SimpleGraph } from '../src/graphprops';

const run = (edges: string, k = '3') => {
  const p = parseChromPoly(edges, k);
  if (!p.values) throw new Error(p.error);
  return solveChromPoly(p.values);
};

/** Count proper colourings with k colours by trying every assignment. */
function brute(g: SimpleGraph, k: number): number {
  const n = g.vertices.length;
  if (k === 0) return 0;
  let count = 0;
  const total = k ** n;
  for (let c = 0; c < total; c++) {
    const col: number[] = [];
    let x = c;
    for (let v = 0; v < n; v++) {
      col.push(x % k);
      x = Math.floor(x / k);
    }
    if (g.edges.every(([a, b]) => col[a] !== col[b])) count++;
  }
  return count;
}

/** Deletion–contraction, P(G) = P(G − e) − P(G / e), as coefficient arrays. */
function delCon(n: number, edges: [number, number][]): number[] {
  if (!edges.length) return [...new Array<number>(n).fill(0), 1];
  const [a, b] = edges[0]!;
  const rest = edges.slice(1);
  const minus = delCon(n, rest);
  // Contract b into a, renumber vertices above b down by one, drop repeats.
  const ren = (v: number) => (v === b ? a : v) - ((v === b ? a : v) > b ? 1 : 0);
  const seen = new Set<string>();
  const merged: [number, number][] = [];
  for (const [x, y] of rest) {
    const [p, q] = [ren(x), ren(y)].sort((s, t) => s - t) as [number, number];
    if (p === q || seen.has(`${p}|${q}`)) continue;
    seen.add(`${p}|${q}`);
    merged.push([p, q]);
  }
  const con = delCon(n - 1, merged);
  return minus.map((c, p) => c - (con[p] ?? 0));
}

const cycle = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1}-${((i + 1) % n) + 1}`).join(', ');
const complete = (n: number) => {
  const out: string[] = [];
  for (let i = 1; i <= n; i++) for (let j = i + 1; j <= n; j++) out.push(`${i}-${j}`);
  return out.join(', ');
};
const PETERSEN = '1-2, 2-3, 3-4, 4-5, 5-1, 1-6, 2-7, 3-8, 4-9, 5-10, 6-8, 8-10, 10-7, 7-9, 9-6';

describe('Chromatic polynomial', () => {
  it('textbook: the 4-cycle is k⁴ − 4k³ + 6k² − 3k', () => {
    const r = run('A-B, B-C, C-D, D-A');
    expect(r.poly).toBe('k⁴ − 4k³ + 6k² − 3k');
    expect(r.splits).toEqual([0, 0, 1, 2, 1]);
    expect(r.value).toBe(18);
    expect(r.chi).toBe(2);
    expect(r.colour).toEqual([0, 1, 0, 1]);
    expect(r.table).toEqual([0, 0, 2, 18, 84, 260]);
    expect(r.answer).toBe('P(G, k) = k⁴ − 4k³ + 6k² − 3k. With k = 3 colours there are 18 proper colourings; the chromatic number is 2.');
  });

  it('known families: trees, cycles, complete graphs and the Petersen graph', () => {
    for (let n = 3; n <= 9; n++) {
      const c = run(cycle(n));
      for (let k = 0; k <= 6; k++) expect(cpEval(c.coeffs, k)).toBe((k - 1) ** n + (-1) ** n * (k - 1));
      expect(c.chi).toBe(n % 2 ? 3 : 2);
      const path = Array.from({ length: n - 1 }, (_, i) => `${i + 1}-${i + 2}`).join(', ');
      for (let k = 0; k <= 6; k++) expect(cpEval(run(path).coeffs, k)).toBe(k * (k - 1) ** (n - 1) || 0);
      const kn = run(complete(n));
      expect(kn.coeffs).toEqual(cpFalling(n));
      expect(kn.chi).toBe(n);
    }
    const star = run('1-2, 1-3, 1-4, 1-5, 1-6', '4');
    expect(star.value).toBe(4 * 3 ** 5);
    const p = run(PETERSEN);
    expect(p.chi).toBe(3);
    expect(p.value).toBe(120);
    expect(p.coeffs[10]).toBe(1);
    expect(p.coeffs[9]).toBe(-15);
  });

  it('isolated vertices and components multiply by k', () => {
    const r = run('A-B, C, D', '2');
    expect(r.poly).toBe('k⁴ − k³');
    expect(r.components).toBe(3);
    expect(r.value).toBe(8);
    expect(run('A', '5').poly).toBe('k');
    expect(run('A', '1').answer).toBe('P(G, k) = k. With k = 1 colours there is 1 proper colouring; the chromatic number is 1.');
    expect(run('A-B, B-C, C-A', '0').value).toBe(0);
  });

  it('matches brute-force counting and deletion–contraction on random graphs', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let t = 0; t < 60; t++) {
      const n = 2 + Math.floor(rnd() * 6);
      const parts: string[] = [];
      for (let i = 1; i <= n; i++) {
        let any = false;
        for (let j = i + 1; j <= n; j++)
          if (rnd() < 0.45) {
            parts.push(`${i}-${j}`);
            any = true;
          }
        if (!any) parts.push(String(i));
      }
      const r = run(parts.join(', '));
      const g = parseSimpleGraph(parts.join(', ')).graph!;
      expect(r.coeffs).toEqual(delCon(n, g.edges));
      for (let k = 0; k <= 4; k++) expect(cpEval(r.coeffs, k)).toBe(brute(g, k));
      // Leading 1, next −m, signs alternate, and the colouring found is proper with χ colours.
      expect(r.coeffs[n]).toBe(1);
      expect(r.coeffs[n - 1] ?? 0).toBe(n > 1 ? -r.m || 0 : 0);
      for (let p = 0; p <= n; p++) expect(r.coeffs[p]! * (-1) ** (n - p)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...r.colour) + 1).toBe(r.chi);
      for (const [a, b] of g.edges) expect(r.colour[a]).not.toBe(r.colour[b]);
      expect(brute(g, r.chi - 1)).toBe(0);
    }
  });

  it('writes polynomials', () => {
    expect(cpPolyText([0, -2, 3, -1])).toBe('−k³ + 3k² − 2k');
    expect(cpPolyText([5])).toBe('5');
    expect(cpPolyText([0, 0])).toBe('0');
    expect(cpPolyText(cpFalling(10))).toMatch(/^k¹⁰ − 45k⁹/);
  });

  it('clear mistakes', () => {
    expect(parseChromPoly('', '3').error).toBe('Type the edges, like A-B, B-C, C-A.');
    expect(parseChromPoly('A-A', '3').error).toBe('A-A joins a vertex to itself. A simple graph has no loops.');
    expect(parseChromPoly('A-B, B-A', '3').error).toBe('B-A is listed twice. A simple graph has no repeated edges.');
    expect(parseChromPoly('A-B-C', '3').error).toBe('"A-B-C" is not an edge. Write it like A-B.');
    expect(parseChromPoly('1-2, 3-4, 5-6, 7-8, 9-10, 11', '3').error).toBe('Use at most 10 vertices (you have 11).');
    expect(parseChromPoly('A-B', '').error).toBe('The number of colours k is a whole number from 0 to 20.');
    expect(parseChromPoly('A-B', '21').error).toBe('The number of colours k is a whole number from 0 to 20.');
    expect(parseChromPoly('A-B', '2.5').error).toBe('The number of colours k is a whole number from 0 to 20.');
  });
});
