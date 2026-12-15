/**
 * Stable matching (the stable marriage problem) by the Gale–Shapley deferred-acceptance algorithm.
 * Free proposers wait in a first-in, first-out queue; each proposes to the best receiver it has not
 * yet asked. A free receiver accepts; an engaged one keeps whichever of the two it prefers, and a
 * dumped proposer joins the back of the queue. The result is stable and proposer-optimal. Every
 * stable matching is also counted by checking all n! matchings (n ≤ 6). Deterministic, no AI.
 */

export const STABLE_LIMITS = { min: 2, max: 6 } as const;

export interface StableInput {
  proposers: string[];
  receivers: string[];
  /** prefs[name] = the other side's names, best first. */
  prefs: Record<string, string[]>;
}

export interface StableStep {
  proposer: string;
  receiver: string;
  outcome: 'accepts' | 'swaps' | 'rejects';
  /** The proposer the receiver let go of, when it swaps. */
  dumped: string | null;
  /** Receiver → proposer after this step. */
  engaged: Record<string, string>;
  note: string;
}

export interface StableResult {
  input: StableInput;
  steps: StableStep[];
  /** Proposer → receiver. */
  matching: Record<string, string>;
  /** For each proposer and receiver, the rank (1 = first choice) of its partner. */
  rank: Record<string, number>;
  blocking: [string, string][];
  /** Every stable matching (proposer → receiver), proposer-optimal first. */
  allStable: Record<string, string>[];
  /** The matching when the receivers propose instead. */
  reversed: Record<string, string>;
  answer: string;
}

export const STABLE_EXAMPLES = [
  { label: 'Two stable matchings', proposers: 'A: X Y Z\nB: Y X Z\nC: X Y Z', receivers: 'X: B A C\nY: A B C\nZ: A B C' },
  { label: 'Everyone agrees', proposers: 'A: X Y Z\nB: X Y Z\nC: X Y Z', receivers: 'X: A B C\nY: A B C\nZ: A B C' },
  { label: 'Opposite tastes', proposers: 'A: X Y Z\nB: Y Z X\nC: Z X Y', receivers: 'X: B C A\nY: C A B\nZ: A B C' },
  { label: 'Four each', proposers: 'P1: R1 R2 R3 R4\nP2: R1 R4 R3 R2\nP3: R2 R1 R3 R4\nP4: R4 R2 R3 R1', receivers: 'R1: P4 P3 P1 P2\nR2: P2 P4 P1 P3\nR3: P4 P1 P2 P3\nR4: P3 P2 P1 P4' },
] as const;

function parseSide(text: string, which: string): { names?: string[]; lists?: string[][]; error?: string } {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: `Type the ${which}, one per line, such as A: X Y Z.` };
  const names: string[] = [];
  const lists: string[][] = [];
  for (const line of lines) {
    const m = /^([^:]+):(.*)$/.exec(line);
    if (!m) return { error: `"${line}" needs a name, a colon and a preference list, such as A: X Y Z.` };
    const name = m[1]!.trim();
    if (!/^[A-Za-z0-9]{1,8}$/.test(name)) return { error: `"${name}" is not a name: use 1 to 8 letters or digits.` };
    if (names.includes(name)) return { error: `${name} appears twice among the ${which}.` };
    names.push(name);
    lists.push(m[2]!.split(/[\s,>]+/).filter(Boolean));
  }
  return { names, lists };
}

export function parseStable(proposersText: string, receiversText: string): { values?: StableInput; error?: string } {
  const a = parseSide(proposersText, 'proposers');
  if (a.error) return { error: a.error };
  const b = parseSide(receiversText, 'receivers');
  if (b.error) return { error: b.error };
  const P = a.names!;
  const R = b.names!;
  if (P.length < STABLE_LIMITS.min || P.length > STABLE_LIMITS.max) return { error: `Use ${STABLE_LIMITS.min} to ${STABLE_LIMITS.max} proposers.` };
  if (P.length !== R.length) return { error: `There are ${P.length} proposers and ${R.length} receivers; this lab needs the same number on each side.` };
  const clash = P.find((n) => R.includes(n));
  if (clash) return { error: `${clash} is on both sides; every name must be different.` };
  const prefs: Record<string, string[]> = {};
  const check = (names: string[], lists: string[][], other: string[]) => {
    for (const [i, n] of names.entries()) {
      const list = lists[i]!;
      const unknown = list.find((x) => !other.includes(x));
      if (unknown) return `${n} lists ${unknown}, who is not on the other side.`;
      if (new Set(list).size !== list.length) return `${n} lists someone twice.`;
      if (list.length !== other.length) return `${n} must rank all ${other.length} of ${other.join(', ')}; ${list.length} ${list.length === 1 ? 'is' : 'are'} listed.`;
      prefs[n] = list;
    }
    return null;
  };
  const e = check(P, a.lists!, R) ?? check(R, b.lists!, P);
  if (e) return { error: e };
  return { values: { proposers: P, receivers: R, prefs } };
}

/** Gale–Shapley with the given side proposing. */
function galeShapley(proposers: string[], prefs: Record<string, string[]>) {
  const next: Record<string, number> = Object.fromEntries(proposers.map((p) => [p, 0]));
  const engaged: Record<string, string> = {};
  const queue = [...proposers];
  const steps: StableStep[] = [];
  while (queue.length) {
    const p = queue.shift()!;
    const r = prefs[p]![next[p]!++]!;
    const cur = engaged[r];
    const rp = prefs[r]!;
    let outcome: StableStep['outcome'];
    let dumped: string | null = null;
    let note: string;
    if (cur === undefined) {
      engaged[r] = p;
      outcome = 'accepts';
      note = `${p} proposes to ${r} (${p}'s choice ${next[p]}). ${r} is free, so ${r} accepts.`;
    } else if (rp.indexOf(p) < rp.indexOf(cur)) {
      engaged[r] = p;
      dumped = cur;
      queue.push(cur);
      outcome = 'swaps';
      note = `${p} proposes to ${r} (${p}'s choice ${next[p]}). ${r} prefers ${p} to ${cur}, so ${r} leaves ${cur}, who is free again.`;
    } else {
      queue.unshift(p);
      outcome = 'rejects';
      note = `${p} proposes to ${r} (${p}'s choice ${next[p]}). ${r} prefers ${cur}, so ${r} rejects ${p}.`;
    }
    steps.push({ proposer: p, receiver: r, outcome, dumped, engaged: { ...engaged }, note });
  }
  const matching: Record<string, string> = {};
  for (const [r, p] of Object.entries(engaged)) matching[p] = r;
  return { steps, matching };
}

/** Pairs (proposer, receiver) who both prefer each other to their partners. */
export function stableBlockingPairs(input: StableInput, matching: Record<string, string>): [string, string][] {
  const partnerOf: Record<string, string> = {};
  for (const [p, r] of Object.entries(matching)) {
    partnerOf[p] = r;
    partnerOf[r] = p;
  }
  const out: [string, string][] = [];
  for (const p of input.proposers)
    for (const r of input.receivers) {
      if (partnerOf[p] === r) continue;
      const pp = input.prefs[p]!;
      const rp = input.prefs[r]!;
      if (pp.indexOf(r) < pp.indexOf(partnerOf[p]!) && rp.indexOf(p) < rp.indexOf(partnerOf[r]!)) out.push([p, r]);
    }
  return out;
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
}

export const showMatching = (proposers: readonly string[], m: Record<string, string>) => proposers.map((p) => `${p}–${m[p]}`).join(', ');

export function solveStable(input: StableInput): StableResult {
  const { proposers, receivers, prefs } = input;
  const gs = galeShapley(proposers, prefs);
  const back = galeShapley(receivers, prefs);
  const reversed: Record<string, string> = {};
  for (const [r, p] of Object.entries(back.matching)) reversed[p] = r;
  const rank: Record<string, number> = {};
  for (const [p, r] of Object.entries(gs.matching)) {
    rank[p] = prefs[p]!.indexOf(r) + 1;
    rank[r] = prefs[r]!.indexOf(p) + 1;
  }
  const allStable: Record<string, string>[] = [];
  for (const perm of permutations(receivers)) {
    const m = Object.fromEntries(proposers.map((p, i) => [p, perm[i]!]));
    if (!stableBlockingPairs(input, m).length) allStable.push(m);
  }
  const key = (m: Record<string, string>) => showMatching(proposers, m);
  allStable.sort((x, y) => (key(x) === key(gs.matching) ? -1 : key(y) === key(gs.matching) ? 1 : 0));
  const blocking = stableBlockingPairs(input, gs.matching);
  const same = key(reversed) === key(gs.matching);
  const answer =
    `Stable matching after ${gs.steps.length} proposal${gs.steps.length === 1 ? '' : 's'}: ${key(gs.matching)}. ` +
    (allStable.length === 1 ? 'It is the only stable matching, so it does not matter who proposes.' : `There are ${allStable.length} stable matchings; ${same ? 'both sides proposing give this one.' : `this is the best for the proposers, and the receivers proposing would give ${key(reversed)}.`}`);
  return { input, steps: gs.steps, matching: gs.matching, rank, blocking, allStable, reversed, answer };
}
