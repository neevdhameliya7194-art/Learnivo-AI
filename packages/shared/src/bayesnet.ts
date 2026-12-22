/**
 * Bayesian network of yes/no variables: exact inference by enumeration (every full assignment that
 * agrees with the facts is one product of table entries), and d-separation, which says which
 * variables can no longer matter to the question. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface BayesNetNode {
  name: string;
  parents: number[];
  /** Chance of "true" for each pattern of the parents, in the order TT, TF, FT, FF (first parent slowest). */
  table: number[];
}

export type BayesFact = boolean | null;

export interface BayesNetTerm {
  world: boolean[];
  /** The product as it is written, e.g. "0.001 × 0.95". */
  text: string;
  p: number;
}

export interface BayesNetResult {
  nodes: BayesNetNode[];
  facts: BayesFact[];
  query: number;
  /** Chance of the facts. */
  pFacts: number;
  /** Chance of the facts together with the query true, and false. */
  pTrue: number;
  pFalse: number;
  prior: number[];
  posterior: number[];
  /** Unknown variables whose value would not change the answer any more. */
  separated: number[];
  /** Every product that agrees with the facts, largest first. */
  terms: BayesNetTerm[];
  lines: string[];
  answer: string;
}

const s4 = showPlate;

/** One line for each variable: "Alarm | Burglary Quake = 0.95 0.94 0.29 0.001". Parents come first. */
export function parseBayesNet(text: string): { values?: BayesNetNode[]; error?: string } {
  const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (rows.length < 2) return { error: 'Write at least 2 variables, one on each line.' };
  if (rows.length > 8) return { error: 'Use at most 8 variables.' };
  const nodes: BayesNetNode[] = [];
  for (const row of rows) {
    const cut = row.split('=');
    if (cut.length !== 2) return { error: `“${row}” needs one = sign, as in Rain = 0.2 or Wet | Rain = 0.9 0.1.` };
    const [head = '', given = '', extra] = cut[0]!.split('|').map((t) => t.trim());
    if (extra !== undefined) return { error: `“${row}” has more than one | sign.` };
    if (!/^[A-Za-z][A-Za-z0-9]{0,9}$/.test(head)) return { error: `“${head}” is not a name. Use 1 to 10 letters and digits, starting with a letter.` };
    if (nodes.some((n) => n.name === head)) return { error: `${head} is written twice.` };
    const names = given.split(/[\s,]+/).filter(Boolean);
    if (cut[0]!.includes('|') && !names.length) return { error: `Write the parents of ${head} after the | sign.` };
    if (names.length > 3) return { error: `${head} has ${names.length} parents. Use at most 3.` };
    if (new Set(names).size < names.length) return { error: `${head} has the same parent twice.` };
    const parents: number[] = [];
    for (const n of names) {
      const at = nodes.findIndex((x) => x.name === n);
      if (at < 0) return { error: `${n} is a parent of ${head}, so its own line must come above.` };
      parents.push(at);
    }
    const table = cut[1]!.split(/[\s,]+/).filter(Boolean).map(Number);
    const need = 2 ** parents.length;
    if (table.length !== need) return { error: `${head} needs ${need} ${need === 1 ? 'number' : `numbers, one for each case of its parents (${bayesPatterns(parents.length).join(', ')})`}.` };
    if (table.some((p) => !(p >= 0 && p <= 1))) return { error: `Each chance of ${head} must be a number from 0 to 1.` };
    nodes.push({ name: head, parents, table });
  }
  return { values: nodes };
}

/** The cases of k parents in table order: TT, TF, FT, FF. */
export function bayesPatterns(k: number): string[] {
  return Array.from({ length: 2 ** k }, (_, i) => Array.from({ length: k }, (_, j) => ((i >> (k - 1 - j)) & 1 ? 'F' : 'T')).join(''));
}

/** Which unknown variables are cut off from q by the facts: split the moral graph of the ancestors. */
export function bayesSeparated(nodes: BayesNetNode[], facts: BayesFact[], q: number): number[] {
  const out: number[] = [];
  for (let x = 0; x < nodes.length; x++) {
    if (x === q || facts[x] !== null) continue;
    const keep = new Set<number>();
    const stack = [x, q, ...facts.flatMap((f, i) => (f === null ? [] : [i]))];
    while (stack.length) {
      const n = stack.pop()!;
      if (keep.has(n)) continue;
      keep.add(n);
      stack.push(...nodes[n]!.parents);
    }
    const near = nodes.map(() => new Set<number>());
    for (const n of keep) {
      const family = [n, ...nodes[n]!.parents];
      for (const a of family) for (const b of family) if (a !== b) near[a]!.add(b);
    }
    const seen = new Set<number>([q]);
    const walk = [q];
    while (walk.length) {
      const n = walk.pop()!;
      for (const m of near[n]!) {
        if (seen.has(m) || (facts[m] ?? null) !== null) continue;
        seen.add(m);
        walk.push(m);
      }
    }
    if (!seen.has(x)) out.push(x);
  }
  return out;
}

export function solveBayesNet(nodes: BayesNetNode[], facts: BayesFact[], query: number): { values?: BayesNetResult; error?: string } {
  const n = nodes.length;
  const prior = nodes.map(() => 0);
  const post = nodes.map(() => 0);
  const terms: BayesNetTerm[] = [];
  let [pTrue, pFalse] = [0, 0];
  for (let code = 0; code < 2 ** n; code++) {
    const world = nodes.map((_, i) => !((code >> (n - 1 - i)) & 1));
    const factors = nodes.map((node, i) => {
      const yes = node.table[node.parents.reduce((row, p) => row * 2 + (world[p] ? 0 : 1), 0)]!;
      return world[i] ? yes : 1 - yes;
    });
    const p = factors.reduce((a, b) => a * b, 1);
    world.forEach((v, i) => v && (prior[i]! += p));
    if (!world.every((v, i) => facts[i] === null || facts[i] === v)) continue;
    terms.push({ world, p, text: factors.map(s4).join(' × ') });
    world.forEach((v, i) => v && (post[i]! += p));
    if (world[query]) pTrue += p;
    else pFalse += p;
  }
  const pFacts = pTrue + pFalse;
  if (!(pFacts > 0)) return { error: 'These facts cannot happen together in this network: their chance is 0.' };
  terms.sort((a, b) => b.p - a.p);
  const posterior = post.map((p) => p / pFacts);
  const name = nodes[query]!.name;
  const known = nodes.flatMap((x, i) => (facts[i] === null ? [] : [facts[i] ? x.name : `not ${x.name}`]));
  const given = known.join(', ');
  const hidden = nodes.filter((_, i) => i !== query && facts[i] === null).map((x) => x.name);
  const separated = bayesSeparated(nodes, facts, query);
  const ans = posterior[query]!;
  const was = prior[query]!;
  const fixed = facts[query] !== null;
  const top = terms[0]!;
  const change = Math.abs(ans - was) < 1e-9 ? 'The facts change nothing.' : ans > was ? 'The facts make it more likely.' : 'The facts make it less likely.';
  const lines = fixed
    ? [`${name} is one of the facts, so there is nothing to work out. The chance of the facts is ${s4(pFacts)}.`]
    : [
        `Each full story is one product: every variable gives one number from its table. ${known.length ? `${terms.length} of the ${2 ** n} stories agree with the facts.` : `There are ${2 ** n} stories.`}`,
        `Add the stories with ${name} true: ${s4(pTrue)}. With ${name} false: ${s4(pFalse)}.${hidden.length ? ` This sums over ${hidden.join(', ')}.` : ''}`,
        known.length ? `P(${name} | ${given}) = ${s4(pTrue)} ÷ (${s4(pTrue)} + ${s4(pFalse)}) = ${s4(ans)}.` : `With no facts the two add up to 1, so P(${name}) = ${s4(ans)}.`,
        ...(known.length ? [`Before any facts, P(${name}) = ${s4(was)}. ${change}`] : []),
        separated.length ? `Learning ${separated.map((i) => nodes[i]!.name).join(' or ')} would not change this answer: every path to ${name} is blocked.` : hidden.length ? 'Every other unknown variable could still change this answer.' : `Every variable except ${name} is known.`,
      ];
  lines.push(`Most likely full story: ${nodes.map((x, i) => (top.world[i] ? x.name : `not ${x.name}`)).join(', ')} (${top.text} = ${s4(top.p)}).`);
  return {
    values: {
      nodes,
      facts,
      query,
      pFacts,
      pTrue,
      pFalse,
      prior,
      posterior,
      separated,
      terms,
      lines,
      answer: fixed ? `${name} is already known to be ${facts[query] ? 'true' : 'false'}. Choose another question.` : known.length ? `P(${name} | ${given}) = ${s4(ans)}. Without the facts it was ${s4(was)}.` : `P(${name}) = ${s4(ans)}. Add facts to see it change.`,
    },
  };
}
