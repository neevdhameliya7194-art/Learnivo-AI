/**
 * Test case prioritisation and APFD (Average Percentage of Faults Detected). Each test finds a set
 * of known faults. For an order of the n tests, TF_j is the position of the first test that finds
 * fault j (of m faults), and
 *   APFD = 1 − (TF_1 + … + TF_m) ÷ (n·m) + 1 ÷ (2n),
 * which equals the area under the line from (0, 0) through (i/n, faults found after i tests ÷ m).
 * The lab compares the chosen order with total-coverage greedy, additional-coverage greedy and the
 * best order found by trying every order (at most 8! = 40,320). Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const APFD_LIMITS = { maxTests: 8, maxFaults: 12 } as const;

export interface ApfdInput {
  /** For each test (T1, T2, …): the fault numbers it finds, sorted. */
  finds: number[][];
  /** Number of faults m (the largest fault number). */
  faults: number;
  /** The order to score, as 0-based test indexes. */
  order: number[];
}

export interface ApfdOrder {
  name: string;
  /** 0-based test indexes. */
  order: number[];
  /** TF for each fault (1-based positions). */
  tf: number[];
  /** Faults found after the first i tests, i = 0 … n. */
  found: number[];
  /** APFD as a percentage. */
  apfd: number;
}

export interface ApfdResult {
  input: ApfdInput;
  chosen: ApfdOrder;
  total: ApfdOrder;
  additional: ApfdOrder;
  best: ApfdOrder;
  worst: ApfdOrder;
  /** How many orders reach the best APFD. */
  bestCount: number;
  steps: string[];
  answer: string;
}

const FIVE = '1 5; 1 5 6 7; 1 2 3 4 5 6 7; 5; 8 9 10';

export const APFD_EXAMPLES = [
  { label: 'Five tests, ten faults', finds: FIVE, order: '1 2 3 4 5' },
  { label: 'Same tests, reversed', finds: FIVE, order: '5 4 3 2 1' },
  { label: 'Same tests, best order', finds: FIVE, order: '3 5 2 1 4' },
  { label: 'Greedy is not always best', finds: '1 3 4 5; 1 3 5 6; 1 2 4 5', order: '1 2 3' },
] as const;

export const apfdOrderText = (order: number[]) => order.map((i) => `T${i + 1}`).join(' → ');

export function parseApfd(findsText: string, orderText: string): { values?: ApfdInput; error?: string } {
  const groups = findsText.split(/[;\n]/).map((s) => s.trim());
  while (groups.length && groups[groups.length - 1] === '') groups.pop();
  if (!groups.length) return { error: 'Enter the faults each test finds, one test per group separated by semicolons, such as "1 2; 3; 1 4".' };
  if (groups.length > APFD_LIMITS.maxTests) return { error: `Use at most ${APFD_LIMITS.maxTests} tests.` };
  const finds: number[][] = [];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]!;
    if (g === '') return { error: `Test T${i + 1} is empty: write "-" for a test that finds no faults.` };
    if (g === '-' || g.toLowerCase() === 'none') {
      finds.push([]);
      continue;
    }
    const set = new Set<number>();
    for (const tok of g.split(/[,\s]+/).filter(Boolean)) {
      const v = Number(tok.replace(/^f/i, ''));
      if (!Number.isInteger(v) || v < 1 || v > APFD_LIMITS.maxFaults) return { error: `In test T${i + 1}, "${tok}" is not a fault number from 1 to ${APFD_LIMITS.maxFaults}.` };
      set.add(v);
    }
    finds.push([...set].sort((a, b) => a - b));
  }
  const faults = Math.max(0, ...finds.flat());
  if (!faults) return { error: 'At least one test must find a fault.' };
  for (let f = 1; f <= faults; f++)
    if (!finds.some((s) => s.includes(f))) return { error: `Fault ${f} is not found by any test: APFD needs every fault from 1 to ${faults} to be found. Add it to a test or renumber the faults.` };
  const n = finds.length;
  let order: number[];
  const toks = orderText.split(/[,\s→>-]+/).filter(Boolean);
  if (!toks.length) order = finds.map((_, i) => i);
  else {
    order = [];
    for (const tok of toks) {
      const v = Number(tok.replace(/^t/i, ''));
      if (!Number.isInteger(v) || v < 1 || v > n) return { error: `"${tok}" in the order is not a test number from 1 to ${n}.` };
      order.push(v - 1);
    }
    if (order.length !== n || new Set(order).size !== n) return { error: `The order must list each test from 1 to ${n} exactly once.` };
  }
  return { values: { finds, faults, order } };
}

/** TF for each fault, the running count of faults found, and APFD in per cent. */
export function apfdOf(finds: number[][], faults: number, order: number[], name = 'Order'): ApfdOrder {
  const n = order.length;
  const tf = Array.from({ length: faults }, (_, j) => order.findIndex((t) => finds[t]!.includes(j + 1)) + 1);
  const found = Array.from({ length: n + 1 }, (_, i) => tf.filter((p) => p <= i).length);
  const sum = tf.reduce((a, b) => a + b, 0);
  const apfd = 100 * (1 - sum / (n * faults) + 1 / (2 * n));
  return { name, order, tf, found, apfd };
}

/** Total-coverage greedy: most faults first; ties keep the lower test number. */
export function apfdTotalOrder(finds: number[][]): number[] {
  return finds.map((_, i) => i).sort((a, b) => finds[b]!.length - finds[a]!.length || a - b);
}

/** Additional-coverage greedy: each time take the test that finds the most faults not yet found
 * (ties: lower test number); once every fault is found, the rest follow in total-coverage order. */
export function apfdAdditionalOrder(finds: number[][]): number[] {
  const left = new Set(finds.map((_, i) => i));
  const seen = new Set<number>();
  const order: number[] = [];
  while (left.size) {
    let bestI = -1;
    let bestGain = 0;
    for (const i of [...left].sort((a, b) => a - b)) {
      const gain = finds[i]!.filter((f) => !seen.has(f)).length;
      if (gain > bestGain) {
        bestGain = gain;
        bestI = i;
      }
    }
    if (bestI < 0) break;
    order.push(bestI);
    left.delete(bestI);
    finds[bestI]!.forEach((f) => seen.add(f));
  }
  return [...order, ...apfdTotalOrder(finds).filter((i) => left.has(i))];
}

function permutations(n: number): number[][] {
  const out: number[][] = [];
  const cur: number[] = [];
  const used = Array<boolean>(n).fill(false);
  const go = () => {
    if (cur.length === n) {
      out.push([...cur]);
      return;
    }
    for (let i = 0; i < n; i++)
      if (!used[i]) {
        used[i] = true;
        cur.push(i);
        go();
        cur.pop();
        used[i] = false;
      }
  };
  go();
  return out;
}

export function solveApfd(input: ApfdInput): ApfdResult {
  const { finds, faults, order } = input;
  const n = finds.length;
  const chosen = apfdOf(finds, faults, order, 'Your order');
  const total = apfdOf(finds, faults, apfdTotalOrder(finds), 'Total coverage greedy');
  const additional = apfdOf(finds, faults, apfdAdditionalOrder(finds), 'Additional coverage greedy');
  // Every order, in lexicographic order, so ties keep the first one found.
  let best = chosen;
  let worst = chosen;
  let bestCount = 0;
  let first = true;
  const eps = 1e-9;
  const perms = permutations(n);
  for (const p of perms) {
    const o = apfdOf(finds, faults, p);
    if (first || o.apfd > best.apfd + eps) {
      best = o;
      bestCount = 1;
    } else if (Math.abs(o.apfd - best.apfd) <= eps) bestCount++;
    if (first || o.apfd < worst.apfd - eps) worst = o;
    first = false;
  }
  best = { ...best, name: 'Best order' };
  worst = { ...worst, name: 'Worst order' };
  const sum = chosen.tf.reduce((a, b) => a + b, 0);
  const steps = [
    `${n} tests and ${faults} faults: ${finds.map((s, i) => `T${i + 1} finds ${s.length ? s.map((f) => `F${f}`).join(', ') : 'nothing'}`).join('; ')}.`,
    `Order ${apfdOrderText(order)}: ${chosen.tf.map((p, j) => `F${j + 1} first at test ${p}`).join(', ')}.`,
    `Sum of TF = ${chosen.tf.join(' + ')} = ${sum}.`,
    `APFD = 1 − ${sum} ÷ (${n} × ${faults}) + 1 ÷ (2 × ${n}) = ${sig4(1 - sum / (n * faults))} + ${sig4(1 / (2 * n))} = ${sig4(chosen.apfd / 100)}, that is ${sig4(chosen.apfd)}%.`,
    `Total coverage greedy (most faults first): ${apfdOrderText(total.order)}, APFD ${sig4(total.apfd)}%.`,
    `Additional coverage greedy (most new faults next): ${apfdOrderText(additional.order)}, APFD ${sig4(additional.apfd)}%.`,
    `Trying all ${perms.length} orders: best ${sig4(best.apfd)}% (${apfdOrderText(best.order)}${bestCount > 1 ? ` and ${bestCount - 1} more` : ''}), worst ${sig4(worst.apfd)}% (${apfdOrderText(worst.order)}).`,
  ];
  const gap = best.apfd - chosen.apfd;
  const answer =
    gap <= eps
      ? `APFD ${sig4(chosen.apfd)}% for ${apfdOrderText(order)}: no order finds the faults sooner.`
      : `APFD ${sig4(chosen.apfd)}% for ${apfdOrderText(order)}; the best order, ${apfdOrderText(best.order)}, reaches ${sig4(best.apfd)}%.`;
  return { input, chosen, total, additional, best, worst, bestCount, steps, answer };
}
