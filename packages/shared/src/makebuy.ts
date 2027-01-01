/**
 * Make-or-buy decision tree: each way of getting the software has possible costs with chances.
 *   expected cost = Σ (chance × cost), worked from the leaves back to the root
 * One option per line: "Build: 0.3 380, 0.7 450". A bracket holds a second round of chances:
 * "Reuse: 0.4 275, 0.6 (0.2 310, 0.8 490)". Deterministic, no AI.
 */

export const MAKEBUY_LIMITS = { minOptions: 2, maxOptions: 5, maxLeaves: 5, maxCost: 1e6 } as const;

export interface MakeBuyBranch {
  p: number;
  /** A cost, or a further set of chances. */
  cost: number | null;
  sub: MakeBuyBranch[];
}

export interface MakeBuyOption {
  name: string;
  branches: MakeBuyBranch[];
}

export interface MakeBuyInput {
  options: MakeBuyOption[];
  budget: number;
}

export interface MakeBuyRow {
  name: string;
  expected: number;
  best: number;
  worst: number;
  /** Chance that the cost is within the budget. */
  within: number;
  /** Every final outcome with its overall chance. */
  leaves: { p: number; cost: number }[];
  /** Expected cost of each inner bracket, in order. */
  inner: number[];
  working: string;
}

export interface MakeBuyResult {
  input: MakeBuyInput;
  rows: MakeBuyRow[];
  /** Index of the lowest expected cost, of the lowest worst case and of the best chance to stay in budget. */
  choice: number;
  safest: number;
  budgetChoice: number;
  /** How much more the runner-up is expected to cost. */
  lead: number;
  runnerUp: number;
  answer: string;
}

export const MAKEBUY_EXAMPLES = [
  { label: 'Four ways', options: 'Build: 0.4 360, 0.6 460\nReuse: 0.5 250, 0.5 (0.4 320, 0.6 480)\nBuy: 0.75 220, 0.25 420\nContract: 0.6 340, 0.4 480', budget: '400' },
  { label: 'Cheap but risky', options: 'Build: 0.5 200, 0.5 240\nBuy: 0.8 100, 0.2 600', budget: '250' },
  { label: 'Clear winner', options: 'Build: 0.7 300, 0.3 420\nOpen source: 0.6 90, 0.4 160\nBuy: 1 210', budget: '200' },
] as const;

export function fmtCost(v: number): string {
  return Math.abs(v) < 1e-9 ? '0' : String(Number(v.toPrecision(5))).replace('-', '−');
}

/** Cuts at commas that are not inside a bracket. */
function pieces(s: string): string[] {
  const out = [''];
  let depth = 0;
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) out.push('');
    else out[out.length - 1] += ch;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

export function parseMakeBuy(text: string, budgetText: string): { values?: MakeBuyInput; error?: string } {
  const L = MAKEBUY_LIMITS;
  const N = '(\\d+\\.?\\d*|\\.\\d+)';
  const branches = (s: string, name: string, inner: boolean): { list?: MakeBuyBranch[]; error?: string } => {
    const list: MakeBuyBranch[] = [];
    for (const x of pieces(s)) {
      const plain = new RegExp(`^${N}\\s+${N}$`).exec(x);
      const nest = inner ? null : new RegExp(`^${N}\\s*\\(([^()]*)\\)$`).exec(x);
      if (plain) list.push({ p: Number(plain[1]), cost: Number(plain[2]), sub: [] });
      else if (nest) {
        const sub = branches(nest[2]!, name, true);
        if (!sub.list) return sub;
        list.push({ p: Number(nest[1]), cost: null, sub: sub.list });
      } else return { error: `${name}: “${x}” should be a chance and a cost, such as 0.3 380.` };
    }
    if (!list.length) return { error: `${name} needs at least one chance and cost.` };
    if (list.some((b) => b.p > 1)) return { error: `${name}: a chance cannot be more than 1.` };
    const sum = list.reduce((a, b) => a + b.p, 0);
    if (Math.abs(sum - 1) > 1e-6) return { error: `${name}: the chances${inner ? ' in the bracket' : ''} add up to ${fmtCost(sum)}, not 1.` };
    if (list.some((b) => (b.cost ?? 0) > L.maxCost)) return { error: `Keep every cost at ${L.maxCost} or less.` };
    return { list };
  };
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < L.minOptions || lines.length > L.maxOptions) return { error: `Give ${L.minOptions} to ${L.maxOptions} options, one on each line.` };
  const options: MakeBuyOption[] = [];
  for (const l of lines) {
    const at = l.indexOf(':');
    const name = l.slice(0, at).trim();
    if (at < 1 || !name) return { error: `Start each line with a name and a colon, such as Buy: 0.7 210, 0.3 400.` };
    if (name.length > 14) return { error: `Keep names to 14 letters: “${name}” is too long.` };
    if (options.some((o) => o.name.toLowerCase() === name.toLowerCase())) return { error: `${name} is listed twice.` };
    const b = branches(l.slice(at + 1), name, false);
    if (!b.list) return { error: b.error };
    if (b.list.reduce((s, x) => s + Math.max(1, x.sub.length), 0) > L.maxLeaves) return { error: `${name}: use at most ${L.maxLeaves} outcomes.` };
    options.push({ name, branches: b.list });
  }
  const budget = /^(\d+\.?\d*|\.\d+)$/.test(budgetText.trim()) ? Number(budgetText) : NaN;
  if (!(budget > 0 && budget <= L.maxCost)) return { error: `The budget is a number above 0, up to ${L.maxCost}.` };
  return { values: { options, budget } };
}

export function solveMakeBuy(input: MakeBuyInput): MakeBuyResult {
  const f = fmtCost;
  const mean = (b: MakeBuyBranch[]): number => b.reduce((s, x) => s + x.p * (x.cost ?? mean(x.sub)), 0);
  const rows: MakeBuyRow[] = input.options.map((o) => {
    const leaves = o.branches.flatMap((b) => (b.cost !== null ? [{ p: b.p, cost: b.cost }] : b.sub.map((s) => ({ p: b.p * s.p, cost: s.cost! }))));
    const possible = leaves.filter((l) => l.p > 0).map((l) => l.cost);
    const expected = mean(o.branches);
    return {
      name: o.name,
      expected,
      best: Math.min(...possible),
      worst: Math.max(...possible),
      within: leaves.reduce((s, l) => s + (l.cost <= input.budget ? l.p : 0), 0),
      leaves,
      inner: o.branches.filter((b) => b.cost === null).map((b) => mean(b.sub)),
      working: `${o.branches.map((b) => `${f(b.p)} × ${f(b.cost ?? mean(b.sub))}`).join(' + ')} = ${f(expected)}`,
    };
  });
  const least = (key: (r: MakeBuyRow) => number) => rows.reduce((m, r, i) => (key(r) < key(rows[m]!) - 1e-9 ? i : m), 0);
  const choice = least((r) => r.expected);
  const safest = least((r) => r.worst);
  const budgetChoice = least((r) => -r.within);
  const runnerUp = rows.reduce((m, r, i) => (i !== choice && (m < 0 || r.expected < rows[m]!.expected - 1e-9) ? i : m), -1);
  const lead = rows[runnerUp]!.expected - rows[choice]!.expected;
  const [a, b] = [rows[choice]!, rows[runnerUp]!];
  const answer = lead < 1e-9 ? `${a.name} and ${b.name} tie for the lowest expected cost, ${f(a.expected)}.` : `${a.name} has the lowest expected cost, ${f(a.expected)}. Next is ${b.name} at ${f(b.expected)}.`;
  return { input, rows, choice, safest, budgetChoice, lead, runnerUp, answer };
}
