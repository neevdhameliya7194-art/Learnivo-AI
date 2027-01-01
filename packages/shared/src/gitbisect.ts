/**
 * git bisect on a commit graph. Suspects = commits reachable from the bad one but not from the good one.
 * For each suspect, w = suspects that are itself or its ancestors. Test the one with the largest min(w, n − w):
 *   bad  → only those w stay suspects;   good → those w are cleared.
 * A commit is bad exactly when it contains the first bad commit. Deterministic, no AI.
 */

export const BISECT_LIMITS = { commits: 20, paths: 6 } as const;

export interface BisectInput {
  /** Names in the order they were typed. */
  names: string[];
  /** parents[i] = indices of the parents of commit i. */
  parents: number[][];
  good: number;
  bad: number;
  culprit: number;
}

export interface BisectStep {
  suspects: number[];
  /** For every suspect (same order): suspects cleared or kept by testing it. */
  weights: number[];
  test: number;
  isBad: boolean;
  after: number[];
  note: string;
}

export interface BisectResult {
  input: BisectInput;
  /** Parents before children. */
  order: number[];
  steps: BisectStep[];
  suspects: number;
  /** Most tests needed, whichever suspect is the first bad one. */
  worst: number;
  answer: string;
}

/** The commit itself and everything it contains. */
function reach(parents: number[][], from: number): Set<number> {
  const seen = new Set<number>([from]);
  const todo = [from];
  while (todo.length) for (const p of parents[todo.pop()!]!) if (!seen.has(p)) (seen.add(p), todo.push(p));
  return seen;
}

function topoCommits(parents: number[][]): number[] {
  const done = new Set<number>();
  const order: number[] = [];
  while (order.length < parents.length) {
    const next = parents.findIndex((ps, i) => !done.has(i) && ps.every((p) => done.has(p)));
    if (next < 0) return [];
    done.add(next);
    order.push(next);
  }
  return order;
}

export function parseBisect(paths: string, goodText: string, badText: string, culpritText: string): { values?: BisectInput; error?: string } {
  const lines = paths.split(/[\n;]/).map((l) => l.trim().split(/[\s,>→]+/).filter(Boolean)).filter((l) => l.length);
  if (!lines.length) return { error: 'Type the history as paths from old to new, such as A B C D.' };
  if (lines.length > BISECT_LIMITS.paths) return { error: `Use at most ${BISECT_LIMITS.paths} paths.` };
  const names: string[] = [];
  const parents: number[][] = [];
  const id = (n: string) => {
    let i = names.indexOf(n);
    if (i < 0) {
      i = names.push(n) - 1;
      parents.push([]);
    }
    return i;
  };
  for (const line of lines) {
    for (const [k, n] of line.entries()) {
      if (!/^[A-Za-z0-9]{1,4}$/.test(n)) return { error: `"${n}" is not a commit name. Use 1 to 4 letters or digits.` };
      const me = id(n);
      if (k === 0) continue;
      const p = id(line[k - 1]!);
      if (p === me) return { error: `${n} cannot follow itself.` };
      if (!parents[me]!.includes(p)) parents[me]!.push(p);
    }
  }
  if (names.length > BISECT_LIMITS.commits) return { error: `Use at most ${BISECT_LIMITS.commits} commits.` };
  if (!topoCommits(parents).length) return { error: 'The paths go round in a circle. A commit can only follow older ones.' };
  const find = (text: string, what: string): { i: number; error?: string } => {
    const i = names.indexOf(text.trim());
    return i < 0 ? { i, error: `The ${what} commit must be one from the history.` } : { i };
  };
  const g = find(goodText, 'good');
  if (g.error) return { error: g.error };
  const b = find(badText, 'bad');
  if (b.error) return { error: b.error };
  const c = find(culpritText, 'first bad');
  if (c.error) return { error: c.error };
  const inBad = reach(parents, b.i);
  const inGood = reach(parents, g.i);
  if (g.i === b.i || !inBad.has(g.i)) return { error: `The good commit must be older than the bad one: ${names[b.i]} does not contain ${names[g.i]}.` };
  if (!inBad.has(c.i) || inGood.has(c.i)) return { error: `The first bad commit must be in ${names[b.i]} but not in ${names[g.i]}.` };
  return { values: { names, parents, good: g.i, bad: b.i, culprit: c.i } };
}

/** The best commit to test next, with the weight of every suspect. */
export function bisectPick(parents: number[][], suspects: number[]): { weights: number[]; test: number } {
  const set = new Set(suspects);
  const weights = suspects.map((s) => [...reach(parents, s)].filter((x) => set.has(x)).length);
  let best = 0;
  const score = (k: number) => Math.min(weights[k]!, suspects.length - weights[k]!);
  for (let k = 1; k < suspects.length; k++) if (score(k) > score(best)) best = k;
  return { weights, test: suspects[best]! };
}

function run(input: BisectInput, order: number[], culprit: number): BisectStep[] {
  const { names, parents } = input;
  const inGood = reach(parents, input.good);
  const inBad = reach(parents, input.bad);
  let suspects = order.filter((i) => inBad.has(i) && !inGood.has(i));
  const steps: BisectStep[] = [];
  while (suspects.length > 1) {
    const { weights, test } = bisectPick(parents, suspects);
    const inside = reach(parents, test);
    const isBad = inside.has(culprit);
    const after = suspects.filter((s) => inside.has(s) === isBad);
    const w = weights[suspects.indexOf(test)]!;
    const n = suspects.length;
    const kept = after.length === 1 ? `Only ${names[after[0]!]} is left, so it is the first bad commit.` : `${after.length} suspects are left.`;
    const note = isBad
      ? `${n} suspects. Test ${names[test]}: it is bad, so the first bad commit is ${w === 1 ? `${names[test]} itself` : `${names[test]} or one of the ${w - 1} suspect${w === 2 ? '' : 's'} inside it`}. ${kept}`
      : `${n} suspects. Test ${names[test]}: it is good, so ${w === 1 ? 'it is' : `it and the ${w - 1} suspect${w === 2 ? '' : 's'} inside it are`} cleared. ${kept}`;
    steps.push({ suspects, weights, test, isBad, after, note });
    suspects = after;
  }
  return steps;
}

export function solveBisect(input: BisectInput): BisectResult {
  const { names, parents } = input;
  const order = topoCommits(parents);
  const inGood = reach(parents, input.good);
  const inBad = reach(parents, input.bad);
  const all = order.filter((i) => inBad.has(i) && !inGood.has(i));
  const steps = run(input, order, input.culprit);
  const worst = Math.max(...all.map((c) => run(input, order, c).length));
  const t = (k: number) => `${k} test${k === 1 ? '' : 's'}`;
  const answer =
    all.length === 1
      ? `${names[input.culprit]} is the only suspect, so it is the first bad commit without any test.`
      : `${names[input.culprit]} is the first bad commit, found among ${all.length} suspects with ${t(steps.length)}. The most this history can need is ${t(worst)}.`;
  return { input, order, steps, suspects: all.length, worst, answer };
}
