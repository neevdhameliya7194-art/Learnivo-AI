/**
 * Unification of two terms (Robinson; rules as in Martelli and Montanari), used by Prolog and
 * by type inference. A name that starts with a capital letter is a variable; every other name is a
 * constant or a function. A → B is the function type and groups to the right.
 * Equations are taken from the left, one rule for each step:
 *   same: drop it.  t = X: turn round.  X = t: check that X is not in t, then replace X everywhere.
 *   f(…) = f(…): one equation for each argument.  Different names or argument counts: no solution.
 * Deterministic, no AI.
 */

export const UNIFY_LIMITS = { nodes: 24, name: 6, result: 300 } as const;

export interface UnifyTerm {
  name: string;
  args: UnifyTerm[];
}

export type UnifyRule = 'same' | 'turn' | 'bind' | 'split' | 'clash' | 'occurs' | 'done';

export interface UnifyStep {
  rule: UnifyRule;
  left: string;
  right: string;
  /** Argument numbers from the root to this pair, the same in both terms. */
  path: number[];
  note: string;
  /** Equations still to do after this step. */
  rest: string[];
  bindings: [string, string][];
}

export interface UnifyResult {
  input: { a: UnifyTerm; b: UnifyTerm };
  steps: UnifyStep[];
  outcome: 'unify' | 'clash' | 'occurs';
  bindings: [string, string][];
  /** Both terms after the substitution, or null. */
  common: string | null;
  answer: string;
}

const isVar = (t: UnifyTerm) => /^[A-Z]/.test(t.name);
export const unifyIsVariable = isVar;

export function showTerm(t: UnifyTerm): string {
  if (t.name === '→') return `${t.args[0]!.name === '→' ? `(${showTerm(t.args[0]!)})` : showTerm(t.args[0]!)} → ${showTerm(t.args[1]!)}`;
  return t.args.length ? `${t.name}(${t.args.map(showTerm).join(', ')})` : t.name;
}

const size = (t: UnifyTerm): number => 1 + t.args.reduce((n, a) => n + size(a), 0);
const has = (t: UnifyTerm, v: string): boolean => t.name === v || t.args.some((a) => has(a, v));
const put = (t: UnifyTerm, v: string, by: UnifyTerm): UnifyTerm => (t.name === v ? by : t.args.length ? { name: t.name, args: t.args.map((a) => put(a, v, by)) } : t);

interface Equation {
  l: UnifyTerm;
  r: UnifyTerm;
  path: number[];
}

/** Returns null when a term grows beyond the limit. */
export function solveUnify(a: UnifyTerm, b: UnifyTerm): UnifyResult | null {
  let todo: Equation[] = [{ l: a, r: b, path: [] }];
  let found: [string, UnifyTerm][] = [];
  const steps: UnifyStep[] = [];
  const say = (e: Equation, rule: UnifyRule, note: string) =>
    steps.push({ rule, left: showTerm(e.l), right: showTerm(e.r), path: e.path, note, rest: todo.map((x) => `${showTerm(x.l)} = ${showTerm(x.r)}`), bindings: found.map(([v, t]) => [v, showTerm(t)]) });
  const fail = (outcome: 'clash' | 'occurs', why: string): UnifyResult => ({ input: { a, b }, steps, outcome, bindings: [], common: null, answer: `They do not unify: ${why}` });
  while (todo.length) {
    const e = todo[0]!;
    todo = todo.slice(1);
    const { l, r } = e;
    const pair = `${showTerm(l)} = ${showTerm(r)}`;
    if (showTerm(l) === showTerm(r)) {
      say(e, 'same', `${pair}: both sides are the same. Drop the equation.`);
    } else if (isVar(l) || isVar(r)) {
      const turned = !isVar(l);
      const v = turned ? r : l;
      const t = turned ? l : r;
      if (has(t, v.name)) {
        const why = `${v.name} would have to be ${showTerm(t)}, which contains ${v.name} itself.`;
        say(e, 'occurs', `${pair}: ${why} No finite term can do that (occurs check).`);
        return fail('occurs', why);
      }
      todo = todo.map((x) => ({ l: put(x.l, v.name, t), r: put(x.r, v.name, t), path: x.path }));
      found = [...found.map(([w, u]): [string, UnifyTerm] => [w, put(u, v.name, t)]), [v.name, t]];
      if ([...todo.flatMap((x) => [x.l, x.r]), ...found.map((x) => x[1])].some((x) => size(x) > UNIFY_LIMITS.result)) return null;
      say(e, turned ? 'turn' : 'bind', `${pair}: ${turned ? 'turn it round, so ' : ''}${v.name} becomes ${showTerm(t)}. Replace ${v.name} everywhere.`);
    } else if (l.name !== r.name || l.args.length !== r.args.length) {
      const word = (t: UnifyTerm) => (t.name === '→' ? 'a function type' : t.name);
      const why = l.name !== r.name ? `${word(l)} and ${word(r)} are different.` : `${l.name} has ${l.args.length} argument${l.args.length === 1 ? '' : 's'} on one side and ${r.args.length} on the other.`;
      say(e, 'clash', `${pair}: ${why} Replacing variables cannot change that.`);
      return fail('clash', why);
    } else {
      todo = [...l.args.map((x, i) => ({ l: x, r: r.args[i]!, path: [...e.path, i] })), ...todo];
      say(e, 'split', `${pair}: the same ${l.name === '→' ? 'arrow' : `name ${l.name}`} on both sides. ${l.args.length === 1 ? 'Compare what is inside.' : `Compare the ${l.args.length} arguments in pairs.`}`);
    }
  }
  const common = showTerm(found.reduce((t, [v, u]) => put(t, v, u), a));
  if (common.length > 4000) return null;
  const bindings = found.map(([v, t]): [string, string] => [v, showTerm(t)]);
  steps.push({ rule: 'done', left: common, right: common, path: [], note: `No equation is left. Both terms become ${common}.`, rest: [], bindings });
  return { input: { a, b }, steps, outcome: 'unify', bindings, common, answer: bindings.length ? `They unify with ${bindings.map(([v, t]) => `${v} = ${t}`).join(', ')}.` : 'They are already the same term.' };
}

function readTerm(text: string): { term?: UnifyTerm; error?: string } {
  const tokens = text.replace(/->/g, '→').match(/[A-Za-z0-9_]+|→|[(),]|\S/g) ?? [];
  let i = 0;
  let nodes = 0;
  const node = (name: string, args: UnifyTerm[]): UnifyTerm => {
    if (++nodes > UNIFY_LIMITS.nodes) throw new Error(`Use at most ${UNIFY_LIMITS.nodes} names and arrows in one term.`);
    return { name, args };
  };
  const need = (s: string) => {
    if (tokens[i] !== s) throw new Error(tokens[i] === undefined ? `A “${s}” is missing at the end.` : `Expected “${s}” but found “${tokens[i]}”.`);
    i++;
  };
  const single = (): UnifyTerm => {
    const t = tokens[i];
    if (t === undefined) throw new Error('A term is missing at the end.');
    i++;
    if (t === '(') {
      const inside = arrow();
      need(')');
      return inside;
    }
    if (!/^[A-Za-z0-9]\w*$/.test(t)) throw new Error(`“${t}” cannot start a term.`);
    if (t.length > UNIFY_LIMITS.name) throw new Error(`The name “${t}” is too long; use at most ${UNIFY_LIMITS.name} characters.`);
    if (tokens[i] !== '(') return node(t, []);
    if (/^[A-Z]/.test(t)) throw new Error(`${t} is a variable (capital letter), so it cannot have arguments.`);
    i++;
    const args = [arrow()];
    while (tokens[i] === ',') {
      i++;
      args.push(arrow());
    }
    need(')');
    return node(t, args);
  };
  const arrow = (): UnifyTerm => {
    const left = single();
    if (tokens[i] !== '→') return left;
    i++;
    return node('→', [left, arrow()]);
  };
  try {
    if (text.length > 400) throw new Error('The term is too long.');
    const term = arrow();
    if (i < tokens.length) throw new Error(`“${tokens[i]}” comes after the end of the term.`);
    return { term };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export function parseUnify(a: string, b: string): { values?: UnifyResult; error?: string } {
  if (!a.trim() || !b.trim()) return { error: 'Type two terms, such as f(X, b) and f(a, Y).' };
  const x = readTerm(a);
  if (!x.term) return { error: `First term: ${x.error}` };
  const y = readTerm(b);
  if (!y.term) return { error: `Second term: ${y.error}` };
  const values = solveUnify(x.term, y.term);
  return values ? { values } : { error: 'The answer grows too large to show. Use fewer repeated variables.' };
}
