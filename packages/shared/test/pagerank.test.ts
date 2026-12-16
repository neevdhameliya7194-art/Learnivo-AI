import { describe, expect, it } from 'vitest';
import { parsePageRank, solvePageRank, type PageRankInput } from '../src/pagerank';

const run = (links: string, d = '0.85') => {
  const p = parsePageRank(links, d);
  if (!p.values) throw new Error(p.error);
  return solvePageRank(p.values);
};

/** Solve (I − dM) x = b directly by Gaussian elimination, a different route to the same ranks. */
function direct(input: PageRankInput): number[] {
  const n = input.pages.length;
  const out = input.pages.map((_, i) => input.links.filter(([q]) => q === i).length);
  // x_p − d Σ_q M[p][q] x_q = (1 − d)/n, with M[p][q] = 1/L(q) for a link q→p, or 1/n if q is dangling.
  const a = Array.from({ length: n }, (_, p) => Array.from({ length: n + 1 }, (_, q) => (q === n ? (1 - input.d) / n : p === q ? 1 : 0)));
  for (let q = 0; q < n; q++) {
    if (out[q] === 0) for (let p = 0; p < n; p++) a[p]![q]! -= input.d / n;
  }
  for (const [q, p] of input.links) a[p]![q]! -= input.d / out[q]!;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[piv]![col]!)) piv = r;
    [a[col], a[piv]] = [a[piv]!, a[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r]![col]! / a[col]![col]!;
      for (let c = col; c <= n; c++) a[r]![c]! -= f * a[col]![c]!;
    }
  }
  return a.map((row, i) => row[n]! / row[i]!);
}

describe('PageRank', () => {
  it('the classic three-page web A→B, A→C, B→C, C→A with d = 0.85', () => {
    const r = run('A→B, A→C, B→C, C→A');
    // The (1 − d) + dΣ form gives A 1.163, B 0.6444, C 1.192; divided by N = 3:
    expect(r.ranks[0]! * 3).toBeCloseTo(1.1634, 3);
    expect(r.ranks[1]! * 3).toBeCloseTo(0.6444, 3);
    expect(r.ranks[2]! * 3).toBeCloseTo(1.1922, 3);
    expect(r.answer).toBe(`C ranks highest: C 0.3974, A 0.3878, B 0.2148 (d = 0.85, ${r.iterations} iterations).`);
    expect(r.lines[3]).toBe('Iteration 1: A: 0.05 + 0.85 × (0.3333/1) = 0.3333; B: 0.05 + 0.85 × (0.3333/2) = 0.1917; C: 0.05 + 0.85 × (0.3333/2 + 0.3333/1) = 0.475');
    expect(r.steps[0]!.ranks).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(r.steps.length).toBe(7);
    expect(r.steps[6]!.k).toBe(r.iterations);
  });

  it('a dangling page shares its rank with every page', () => {
    const r = run('A→B, A→C, B→C');
    expect(r.dangling).toEqual(['C']);
    expect(r.lines[2]).toBe('Dangling page (no links out): C. Its rank is shared equally by all 3 pages, so the ranks still add up to 1');
    expect(r.lines[3]).toContain('A: 0.05 + 0.85 × (1 × 0.3333/3) = 0.1444');
    expect(r.ranks.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
  });

  it('a ring of equal pages ties; d = 0 gives 1/N at once', () => {
    const ring = run('A→B, B→C, C→D, D→A');
    for (const v of ring.ranks) expect(v).toBeCloseTo(0.25, 12);
    expect(ring.answer.startsWith('A and B and C and D tie at the top')).toBe(true);
    const flat = run('A→B, B→A, B→C', '0');
    expect(flat.ranks).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(flat.iterations).toBe(1);
  });

  it('matches a direct linear solve on random webs; ranks add up to 1; iterations4 is honest', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const names = 'ABCDEFGH';
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const items = new Set<string>();
      const want = 1 + Math.floor(rnd() * n * 2);
      for (let e = 0; e < want * 3 && items.size < want; e++) {
        const a = Math.floor(rnd() * n);
        const b = Math.floor(rnd() * n);
        if (a !== b) items.add(`${names[a]}->${names[b]}`);
      }
      if (!items.size) continue;
      const d = [0.5, 0.7, 0.85, 0.9][t % 4]!;
      const r = run([...items].join(', '), String(d));
      const x = direct(r.input);
      r.ranks.forEach((v, i) => expect(v).toBeCloseTo(x[i]!, 10));
      expect(r.ranks.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 10);
      for (let i = 1; i < r.order.length; i++) expect(r.ranks[r.order[i - 1]!]!).toBeGreaterThanOrEqual(r.ranks[r.order[i]!]! - 1e-15);
      const at = r.steps.find((s) => s.k === r.iterations4);
      if (at) at.ranks.forEach((v, i) => expect(Math.abs(v - r.ranks[i]!)).toBeLessThan(5e-5));
    }
  });

  it('clear mistakes', () => {
    expect(parsePageRank(' ', '0.85').error).toBe('Type at least one link, such as A→B.');
    expect(parsePageRank('A to B', '0.85').error).toBe('Write each link as A→B or A->B (could not read “A to B”).');
    expect(parsePageRank('A→A', '0.85').error).toBe('A page linking to itself (A→A) is not counted in PageRank; remove it.');
    expect(parsePageRank('A→B, A->B', '0.85').error).toBe('The link A→B is listed twice.');
    expect(parsePageRank('A>B, C>D, E>F, G>H, I>J', '0.85').error).toBe('Use at most 8 pages.');
    expect(parsePageRank(Array.from({ length: 41 }, (_, i) => `A${i}>B`).join(','), '0.85').error).toBe('Use at most 40 links.');
    expect(parsePageRank('A→B', 'x').error).toBe('Enter the damping factor d as a number.');
    expect(parsePageRank('A→B', '1').error).toBe('Keep the damping factor d between 0 and 0.99.');
  });
});
