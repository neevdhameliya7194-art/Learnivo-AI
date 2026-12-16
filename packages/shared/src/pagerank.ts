/**
 * PageRank on a small web of pages by power iteration: PR(p) = (1 − d)/N + d · Σ PR(q)/L(q) over the
 * pages q that link to p. A page with no outgoing links (a dangling page) shares its rank equally
 * with every page. Deterministic, no AI.
 */

export interface PageRankInput {
  pages: string[];
  /** Links as [from, to] indices into pages. */
  links: [number, number][];
  d: number;
}

export interface PageRankStep {
  /** Iteration number (0 = the start, every page 1/N). */
  k: number;
  ranks: number[];
  /** Largest change from the previous iteration (0 at the start). */
  change: number;
}

export interface PageRankResult {
  input: PageRankInput;
  /** Number of outgoing links of each page. */
  out: number[];
  dangling: string[];
  /** Iterations 0 to 5, then the converged one. */
  steps: PageRankStep[];
  ranks: number[];
  /** Pages from the highest rank to the lowest. */
  order: number[];
  /** Iterations until every rank is within 0.00005 of its final value. */
  iterations4: number;
  /** Total iterations until the largest change fell below 1e−12. */
  iterations: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showPageRank = s4;

const MAX_PAGES = 8;
const MAX_LINKS = 40;

export function parsePageRank(linksText: string, dText: string): { values?: PageRankInput; error?: string } {
  const items = linksText
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!items.length) return { error: 'Type at least one link, such as A→B.' };
  if (items.length > MAX_LINKS) return { error: `Use at most ${MAX_LINKS} links.` };
  const pages: string[] = [];
  const links: [number, number][] = [];
  const seen = new Set<string>();
  const idx = (name: string) => {
    let i = pages.indexOf(name);
    if (i < 0) {
      pages.push(name);
      i = pages.length - 1;
    }
    return i;
  };
  for (const item of items) {
    const m = item.match(/^([A-Za-z0-9]{1,3})\s*(?:→|->|>)\s*([A-Za-z0-9]{1,3})$/);
    if (!m) return { error: `Write each link as A→B or A->B (could not read “${item}”).` };
    const [from, to] = [m[1]!, m[2]!];
    if (from === to) return { error: `A page linking to itself (${from}→${to}) is not counted in PageRank; remove it.` };
    const key = `${from}→${to}`;
    if (seen.has(key)) return { error: `The link ${key} is listed twice.` };
    seen.add(key);
    links.push([idx(from), idx(to)]);
    if (pages.length > MAX_PAGES) return { error: `Use at most ${MAX_PAGES} pages.` };
  }
  const t = dText.trim();
  const d = Number(t);
  if (!t || !Number.isFinite(d)) return { error: 'Enter the damping factor d as a number.' };
  if (d < 0 || d > 0.99) return { error: 'Keep the damping factor d between 0 and 0.99.' };
  return { values: { pages, links, d } };
}

/** One power-iteration step. */
function iterate(x: number[], input: PageRankInput, out: number[]): number[] {
  const n = input.pages.length;
  const { d } = input;
  let danglingSum = 0;
  for (let q = 0; q < n; q++) if (out[q] === 0) danglingSum += x[q]!;
  const next = Array.from({ length: n }, () => (1 - d) / n + (d * danglingSum) / n);
  for (const [q, p] of input.links) next[p]! += (d * x[q]!) / out[q]!;
  return next;
}

export function solvePageRank(input: PageRankInput): PageRankResult {
  const { pages, links, d } = input;
  const n = pages.length;
  const out = pages.map((_, i) => links.filter(([q]) => q === i).length);
  const dangling = pages.filter((_, i) => out[i] === 0);
  let x = pages.map(() => 1 / n);
  const all: number[][] = [x];
  let change = Infinity;
  let k = 0;
  while (change >= 1e-12 && k < 5000) {
    const next = iterate(x, input, out);
    change = Math.max(...next.map((v, i) => Math.abs(v - x[i]!)));
    x = next;
    k++;
    all.push(x);
  }
  const ranks = x;
  const iterations4 = all.findIndex((v) => v.every((r, i) => Math.abs(r - ranks[i]!) < 5e-5));
  const changeAt = (j: number) => (j === 0 ? 0 : Math.max(...all[j]!.map((v, i) => Math.abs(v - all[j - 1]![i]!))));
  const steps: PageRankStep[] = [];
  for (let j = 0; j <= Math.min(5, k); j++) steps.push({ k: j, ranks: all[j]!, change: changeAt(j) });
  if (k > 5) steps.push({ k, ranks, change: changeAt(k) });
  const order = pages.map((_, i) => i).sort((a, b) => ranks[b]! - ranks[a]! || a - b);
  const into = (p: number) => links.filter(([, t]) => t === p).map(([q]) => q);
  const base = (1 - d) / n;
  const first = all[1]!;
  const firstLine = pages
    .map((name, p) => {
      const terms = into(p).map((q) => `${s4(1 / n)}/${out[q]}`);
      if (dangling.length) terms.push(`${dangling.length} × ${s4(1 / n)}/${n}`);
      return `${name}: ${s4(base)} + ${s4(d)} × (${terms.length ? terms.join(' + ') : '0'}) = ${s4(first[p]!)}`;
    })
    .join('; ');
  const top = order.filter((i) => Math.abs(ranks[i]! - ranks[order[0]!]!) < 1e-9);
  const lines = [
    `${n} pages, ${links.length} link${links.length === 1 ? '' : 's'}, d = ${s4(d)}; every page starts at 1/N = ${s4(1 / n)}`,
    `PR(p) = (1 − d)/N + d × Σ PR(q)/L(q) over the pages q linking to p, where L(q) is the number of links out of q`,
    dangling.length
      ? `Dangling page${dangling.length === 1 ? '' : 's'} (no links out): ${dangling.join(', ')}. ${dangling.length === 1 ? 'Its' : 'Their'} rank is shared equally by all ${n} pages, so the ranks still add up to 1`
      : 'Every page has at least one link out, so no rank leaks away and the ranks always add up to 1',
    `Iteration 1: ${firstLine}`,
    `Converged after ${k} iterations (largest change below 10⁻¹²); within 0.00005 of the final ranks after ${iterations4}`,
    `Final ranks: ${order.map((i) => `${pages[i]} ${s4(ranks[i]!)}`).join(', ')}; in the (1 − d) + d × Σ form, which adds up to N, multiply by ${n}: ${order.map((i) => `${pages[i]} ${s4(ranks[i]! * n)}`).join(', ')}`,
  ];
  const lead = top.length > 1 ? `${top.map((i) => pages[i]).join(' and ')} tie at the top` : `${pages[order[0]!]} ranks highest`;
  const answer = `${lead}: ${order.map((i) => `${pages[i]} ${s4(ranks[i]!)}`).join(', ')} (d = ${s4(d)}, ${k} iterations).`;
  return { input, out, dangling, steps, ranks, order, iterations4, iterations: k, lines, answer };
}
