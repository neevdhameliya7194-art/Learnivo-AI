/**
 * Putting n objects into k boxes: objects alike or different, boxes alike or different, boxes
 * allowed to be empty or not. Eight counts, exact with BigInt: kⁿ, k!·S(n, k), stars and bars,
 * Stirling numbers of the second kind and integer partitions, each with its formula. For small
 * cases every arrangement is listed. Deterministic, no AI.
 */

export type BoxObjects = 'distinct' | 'identical';
export type BoxBoxes = 'distinct' | 'identical';
export const BOX_LIMITS = { maxN: 60, maxK: 60, maxListed: 30 } as const;

export interface BoxInput {
  n: number;
  k: number;
  objects: BoxObjects;
  boxes: BoxBoxes;
  /** True when every box must get at least one object. */
  nonEmpty: boolean;
}

export interface BoxCase {
  objects: BoxObjects;
  boxes: BoxBoxes;
  nonEmpty: boolean;
  count: bigint;
  formula: string;
}

export interface BoxResult {
  input: BoxInput;
  count: bigint;
  formula: string;
  why: string;
  /** All eight cases for the same n and k. */
  table: BoxCase[];
  /** Every arrangement, when there are few enough, as text such as "{1 2}{3}". */
  listed?: string[];
  answer: string;
}

/** Stirling numbers of the second kind S(n, j) for j = 0..n. */
export function stirlingRow(n: number): bigint[] {
  let row = [1n];
  for (let i = 1; i <= n; i++) {
    const next = new Array<bigint>(i + 1).fill(0n);
    for (let j = 1; j <= i; j++) next[j] = BigInt(j) * (row[j] ?? 0n) + (row[j - 1] ?? 0n);
    row = next;
  }
  return row;
}

/** p(n, j): partitions of n into exactly j positive parts, for j = 0..n. */
export function partitionsExact(n: number): bigint[] {
  // p(m, j) = p(m − 1, j − 1) + p(m − j, j).
  const p: bigint[][] = Array.from({ length: n + 1 }, () => new Array<bigint>(n + 1).fill(0n));
  p[0]![0] = 1n;
  for (let m = 1; m <= n; m++) for (let j = 1; j <= m; j++) p[m]![j] = p[m - 1]![j - 1]! + (m - j >= j ? p[m - j]![j]! : 0n);
  return p[n]!;
}

export function binomialBig(n: number, r: number): bigint {
  if (r < 0 || r > n) return 0n;
  const k = Math.min(r, n - r);
  let v = 1n;
  for (let i = 1; i <= k; i++) v = (v * BigInt(n - k + i)) / BigInt(i);
  return v;
}

function factorialB(n: number): bigint {
  let f = 1n;
  for (let i = 2; i <= n; i++) f *= BigInt(i);
  return f;
}

/** Digits with commas in groups of three; very long numbers also get their length. */
export const showBig = (x: bigint): string => {
  const s = x.toString();
  const grouped = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return s.length > 15 ? `${grouped} (${s.length} digits)` : grouped;
};

function countCase(n: number, k: number, objects: BoxObjects, boxes: BoxBoxes, nonEmpty: boolean): { count: bigint; formula: string; why: string } {
  const S = stirlingRow(n);
  const P = partitionsExact(n);
  const s = (j: number) => (j <= n ? S[j]! : 0n);
  if (objects === 'distinct' && boxes === 'distinct') {
    if (!nonEmpty) return { count: BigInt(k) ** BigInt(n), formula: `kⁿ = ${k}^${n}`, why: 'Each object chooses its box on its own: k choices, n times.' };
    return { count: factorialB(k) * s(k), formula: `k! × S(n, k) = ${k}! × S(${n}, ${k}) = ${showBig(factorialB(k))} × ${showBig(s(k))}`, why: 'Split the objects into k non-empty groups (a Stirling number of the second kind), then hand the k different boxes to the groups in k! ways.' };
  }
  if (objects === 'identical' && boxes === 'distinct') {
    if (!nonEmpty) return { count: binomialBig(n + k - 1, k - 1), formula: `C(n + k − 1, k − 1) = C(${n + k - 1}, ${k - 1})`, why: 'Stars and bars: arrange n stars and k − 1 bars in a row; the bars cut the stars into k boxes.' };
    return { count: binomialBig(n - 1, k - 1), formula: `C(n − 1, k − 1) = C(${n - 1}, ${k - 1})`, why: 'Put one object in each box first, then share the other n − k freely; equivalently choose k − 1 of the n − 1 gaps between the stars.' };
  }
  if (objects === 'distinct' && boxes === 'identical') {
    if (nonEmpty) return { count: s(k), formula: `S(n, k) = S(${n}, ${k})`, why: 'Splitting different objects into k unlabelled non-empty groups is exactly what the Stirling number of the second kind counts.' };
    let total = 0n;
    for (let j = 0; j <= Math.min(k, n); j++) total += s(j);
    return { count: total, formula: `S(n, 0) + S(n, 1) + … + S(n, k), here ${Array.from({ length: Math.min(k, n) + 1 }, (_, j) => showBig(s(j))).join(' + ')}`, why: 'Empty boxes cannot be told apart, so count the ways to use exactly j of them, for every j up to k.' };
  }
  // Identical objects, identical boxes: integer partitions.
  if (nonEmpty) return { count: k <= n ? P[k]! : 0n, formula: `p(n, k) = p(${n}, ${k}), partitions of ${n} into exactly ${k} parts`, why: 'Only the sizes of the groups matter, so this counts the ways to write n as a sum of exactly k positive whole numbers.' };
  let total = 0n;
  for (let j = 0; j <= Math.min(k, n); j++) total += P[j]!;
  return { count: total, formula: `p(${n}, 0) + … + p(${n}, ${Math.min(k, n)}), partitions of ${n} into at most ${k} parts`, why: 'Only the sizes of the groups matter, and some boxes may stay empty: write n as a sum of at most k positive whole numbers.' };
}

/** Every arrangement for small cases. Objects are 1..n (or ●), boxes are A, B, … when they differ. */
function listAll(input: BoxInput): string[] {
  const { n, k, objects, boxes, nonEmpty } = input;
  const out: string[] = [];
  // Assign each object a box (0..k−1), then reduce to a canonical form for the case.
  const seen = new Set<string>();
  const a = new Array<number>(n).fill(0);
  const total = k ** n;
  for (let code = 0; code < total; code++) {
    let c = code;
    for (let i = 0; i < n; i++) {
      a[i] = c % k;
      c = Math.floor(c / k);
    }
    const groups: number[][] = Array.from({ length: k }, () => []);
    a.forEach((b, i) => groups[b]!.push(i + 1));
    if (nonEmpty && groups.some((g) => g.length === 0)) continue;
    let text: string;
    if (objects === 'distinct' && boxes === 'distinct') text = groups.map((g, i) => `${String.fromCharCode(65 + i)}{${g.join(' ')}}`).join(' ');
    else if (objects === 'identical' && boxes === 'distinct') text = groups.map((g, i) => `${String.fromCharCode(65 + i)}:${g.length}`).join(' ');
    else if (objects === 'distinct') {
      const parts = groups.filter((g) => g.length).map((g) => `{${g.join(' ')}}`);
      parts.sort();
      text = parts.join('') + (nonEmpty ? '' : '{}'.repeat(k - parts.length));
    } else {
      const sizes = groups.map((g) => g.length).sort((x, y) => y - x);
      text = sizes.filter((x) => x > 0).join(' + ') || '0';
    }
    if (seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }
  return out;
}

export function parseBoxes(nText: string, kText: string, objects: BoxObjects, boxes: BoxBoxes, nonEmpty: boolean): { values?: BoxInput; error?: string } {
  const n = Number(nText.trim());
  if (!/^\d+$/.test(nText.trim()) || n < 1) return { error: 'Type the number of objects n as a whole number, 1 or more.' };
  if (n > BOX_LIMITS.maxN) return { error: `Use at most ${BOX_LIMITS.maxN} objects.` };
  const k = Number(kText.trim());
  if (!/^\d+$/.test(kText.trim()) || k < 1) return { error: 'Type the number of boxes k as a whole number, 1 or more.' };
  if (k > BOX_LIMITS.maxK) return { error: `Use at most ${BOX_LIMITS.maxK} boxes.` };
  return { values: { n, k, objects, boxes, nonEmpty } };
}

export function solveBoxes(input: BoxInput): BoxResult {
  const { n, k, objects, boxes, nonEmpty } = input;
  const main = countCase(n, k, objects, boxes, nonEmpty);
  const table: BoxCase[] = [];
  for (const o of ['distinct', 'identical'] as const)
    for (const b of ['distinct', 'identical'] as const)
      for (const e of [false, true]) {
        const c = countCase(n, k, o, b, e);
        table.push({ objects: o, boxes: b, nonEmpty: e, count: c.count, formula: c.formula });
      }
  // List only when the brute force stays small: kⁿ assignments to scan.
  const listed = main.count <= BigInt(BOX_LIMITS.maxListed) && k ** n <= 200000 ? listAll(input) : undefined;
  const desc = `${n} ${objects === 'distinct' ? 'different' : 'identical'} object${n === 1 ? '' : 's'} into ${k} ${boxes === 'distinct' ? 'different' : 'identical'} box${k === 1 ? '' : 'es'}${nonEmpty ? ', none empty' : ''}`;
  const extra = nonEmpty && k > n ? ' (more boxes than objects, so some box must stay empty)' : '';
  return { input, count: main.count, formula: main.formula, why: main.why, table, listed, answer: `${showBig(main.count)} way${main.count === 1n ? '' : 's'}: ${desc}${extra}` };
}
