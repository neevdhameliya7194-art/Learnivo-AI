/**
 * Byzantine generals with oral messages, OM(m) of Lamport, Shostak and Pease. General 0 commands.
 * OM(0): use the order as received. OM(m): every lieutenant passes the order on to the others with OM(m − 1)
 * and then takes the majority of what it has; a tie counts as retreat. Loyal generals pass on exactly what they
 * received; what a traitor says follows a fixed rule, so a run can be repeated. Deterministic, no AI.
 */

export type BgOrder = 'attack' | 'retreat';
/** split: attack to odd numbers, retreat to even ones. flip: the opposite of what should be said. */
export type BgLie = 'split' | 'flip';

export interface BgInput {
  n: number;
  m: number;
  traitors: number[];
  order: BgOrder;
  lie: BgLie;
}

export interface BgNode {
  /** Who passed it on, starting with 0: [0, 2] is "2 says that 0 said". */
  path: number[];
  value: BgOrder;
  /** Majority of this message and what the others report about it. */
  decided: BgOrder;
  children: BgNode[];
}

export interface BgResult {
  input: BgInput;
  /** One tree per lieutenant 1 … n − 1. */
  trees: { who: number; loyal: boolean; tree: BgNode }[];
  /** All loyal lieutenants do the same. */
  agree: boolean;
  /** They do what a loyal commander ordered (true when the commander is a traitor: nothing is asked). */
  obey: boolean;
  guaranteed: boolean;
  messages: number;
  answer: string;
}

export const BYZANTINE_LIMITS = { minN: 3, maxN: 7, maxM: 2 } as const;
const other = (v: BgOrder): BgOrder => (v === 'attack' ? 'retreat' : 'attack');

/** What sender says to receiver when `honest` is what it should say. */
export type BgLiar = (sender: number, receiver: number, honest: BgOrder, path: number[]) => BgOrder;
const LIARS: Record<BgLie, BgLiar> = {
  split: (_s, receiver) => (receiver % 2 ? 'attack' : 'retreat'),
  flip: (_s, _r, honest) => other(honest),
};

export const bgMajority = (votes: BgOrder[]): BgOrder => (votes.filter((v) => v === 'attack').length * 2 > votes.length ? 'attack' : 'retreat');

/** (n − 1) + (n − 1)(n − 2) + … with m + 1 terms. */
export function bgMessages(n: number, m: number): number {
  let [total, term] = [0, 1];
  for (let k = 1; k <= m + 1; k++) total += term *= n - k;
  return total;
}

export function solveBg(input: BgInput, liar: BgLiar = LIARS[input.lie]): BgResult {
  const { n, m, traitors, order } = input;
  const lies = (g: number) => traitors.includes(g);
  /** The value `to` receives along the path. */
  const heard = (path: number[], to: number): BgOrder => {
    const sender = path.at(-1)!;
    const honest = path.length === 1 ? order : heard(path.slice(0, -1), sender);
    return lies(sender) ? liar(sender, to, honest, path) : honest;
  };
  const build = (path: number[], me: number): BgNode => {
    const value = heard(path, me);
    const children = path.length > m ? [] : Array.from({ length: n - 1 }, (_, i) => i + 1).filter((j) => j !== me && !path.includes(j)).map((j) => build([...path, j], me));
    return { path, value, children, decided: children.length ? bgMajority([value, ...children.map((x) => x.decided)]) : value };
  };
  const trees = Array.from({ length: n - 1 }, (_, i) => ({ who: i + 1, loyal: !lies(i + 1), tree: build([0], i + 1) }));
  const loyal = trees.filter((t) => t.loyal);
  const agree = loyal.every((t) => t.tree.decided === loyal[0]!.tree.decided);
  const obey = lies(0) || loyal.every((t) => t.tree.decided === order);
  const guaranteed = traitors.length <= m && n >= 3 * m + 1;
  const names = loyal.map((t) => `L${t.who}: ${t.tree.decided}`).join(', ');
  const verdict = !agree ? 'The loyal lieutenants do not agree.' : obey ? 'The loyal lieutenants agree' + (lies(0) ? '.' : ' and follow the order.') : 'The loyal lieutenants agree, but against a loyal commander’s order.';
  return { input, trees, agree, obey, guaranteed, messages: bgMessages(n, m), answer: `${verdict} ${names}.` };
}

export function parseBg(t: { n: number; m: number; traitors: string; order: BgOrder; lie: BgLie }): { values?: BgInput; error?: string } {
  const traitors: number[] = [];
  for (const s of t.traitors.split(/[\s,]+/).filter(Boolean)) {
    const m = /^[LG]?(\d)$/i.exec(s);
    if (!m || Number(m[1]) >= t.n) return { error: `"${s.slice(0, 10)}" is not a general. Use 0 for the commander and 1 to ${t.n - 1} for the lieutenants.` };
    if (!traitors.includes(Number(m[1]))) traitors.push(Number(m[1]));
  }
  if (t.n - 1 - traitors.filter((g) => g > 0).length < 1) return { error: 'At least one lieutenant must be loyal.' };
  return { values: { n: t.n, m: t.m, traitors: traitors.sort(), order: t.order, lie: t.lie } };
}
