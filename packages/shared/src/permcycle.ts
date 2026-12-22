/**
 * Permutations of 1…n: cycle notation, order, sign, inversions, inverse, powers and products.
 * A product στ applies τ first, as with functions. Deterministic, no AI.
 */

export const PERMCYCLE_LIMITS = { maxN: 10, maxPower: 1000 } as const;

export interface PermCycleInput {
  /** σ in one-line notation: sigma[i − 1] is where i goes. */
  sigma: number[];
  tau: number[] | null;
  power: number;
}

export interface PermCycleResult {
  input: PermCycleInput;
  /** Every cycle, fixed points included, each starting from its smallest number. */
  cycles: number[][];
  order: number;
  even: boolean;
  inversions: number;
  inverse: number[];
  powered: number[];
  /** σ as a product of swaps, applied from right to left. */
  swaps: [number, number][];
  sigmaTau: number[] | null;
  tauSigma: number[] | null;
  lines: string[];
  answer: string;
}

export function permCyclesOf(p: readonly number[]): number[][] {
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let i = 1; i <= p.length; i++) {
    if (seen.has(i)) continue;
    const cycle: number[] = [];
    for (let k = i; !seen.has(k); k = p[k - 1]!) {
      seen.add(k);
      cycle.push(k);
    }
    out.push(cycle);
  }
  return out;
}

/** (1 3 2)(4 5), leaving out fixed points; e when nothing moves. */
export function permCycleText(p: readonly number[]): string {
  return permCyclesOf(p).filter((c) => c.length > 1).map((c) => `(${c.join(' ')})`).join('') || 'e';
}

/** a after b: x goes to a(b(x)). */
export const permCompose = (a: readonly number[], b: readonly number[]): number[] => b.map((x) => a[x - 1]!);

const gcd2 = (a: number, b: number): number => (b ? gcd2(b, a % b) : a);

/** One permutation as cycles or in one line, before its size is known. */
function readPermutation(text: string, name: string): { image?: Map<number, number>; oneLine?: number; error?: string } {
  const t = text.trim();
  const max = PERMCYCLE_LIMITS.maxN;
  const image = new Map<number, number>();
  if (/^e$/i.test(t)) return { image };
  const check = (words: string[]): string | null => {
    const bad = words.find((x) => !/^\d+$/.test(x) || Number(x) < 1 || Number(x) > max);
    return bad === undefined ? null : `${name}: "${bad}" must be a whole number from 1 to ${max}.`;
  };
  if (t.includes('(') || t.includes(')')) {
    if (!/^(\s*\([^()]*\)\s*)+$/.test(t)) return { error: `${name}: write cycles in brackets, like (1 3 2)(4 5).` };
    // Cycles may overlap; they are multiplied from right to left.
    const cycles = [...t.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!.split(/[\s,]+/).filter(Boolean));
    for (const c of cycles) {
      const e = check(c);
      if (e) return { error: e };
      if (new Set(c.map(Number)).size !== c.length) return { error: `${name}: a number is repeated inside the cycle (${c.join(' ')}).` };
    }
    const used = [...new Set(cycles.flat().map(Number))];
    for (const x of used) {
      let y = x;
      for (const c of [...cycles].reverse()) {
        const at = c.findIndex((v) => Number(v) === y);
        if (at >= 0) y = Number(c[(at + 1) % c.length]);
      }
      image.set(x, y);
    }
    return { image };
  }
  const words = t.split(/[\s,]+/).filter(Boolean);
  const e = check(words);
  if (e) return { error: e };
  const nums = words.map(Number);
  const missing = nums.findIndex((_, i) => !nums.includes(i + 1));
  if (missing >= 0) return { error: `${name}: a one-line permutation of ${nums.length} numbers uses each of 1 to ${nums.length} once, but ${missing + 1} is missing.` };
  nums.forEach((x, i) => image.set(i + 1, x));
  return { image, oneLine: nums.length };
}

export function parsePermCycle(sigmaText: string, tauText: string, powerText: string): { values?: PermCycleInput; error?: string } {
  if (!sigmaText.trim()) return { error: 'Type σ as 3 1 2 5 4 or as cycles like (1 3 2)(4 5).' };
  const s = readPermutation(sigmaText, 'σ');
  if (!s.image) return { error: s.error };
  const hasTau = tauText.trim() !== '';
  const t = hasTau ? readPermutation(tauText, 'τ') : null;
  if (t && !t.image) return { error: t.error };
  const power = Number(powerText.trim().replace(/−/g, '-') || NaN);
  if (!Number.isInteger(power) || Math.abs(power) > PERMCYCLE_LIMITS.maxPower) return { error: `The power must be a whole number from −${PERMCYCLE_LIMITS.maxPower} to ${PERMCYCLE_LIMITS.maxPower}.` };
  const n = Math.max(1, s.oneLine ?? 0, t?.oneLine ?? 0, ...s.image.keys(), ...(t?.image?.keys() ?? []));
  const full = (m: Map<number, number>) => Array.from({ length: n }, (_, i) => m.get(i + 1) ?? i + 1);
  return { values: { sigma: full(s.image), tau: t ? full(t.image!) : null, power } };
}

export function solvePermCycle(input: PermCycleInput): PermCycleResult {
  const { sigma, tau, power } = input;
  const n = sigma.length;
  const cycles = permCyclesOf(sigma);
  const moving = cycles.filter((c) => c.length > 1);
  const order = cycles.reduce((l, c) => (l / gcd2(l, c.length)) * c.length, 1);
  const swapCount = n - cycles.length;
  const even = swapCount % 2 === 0;
  let inversions = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (sigma[i]! > sigma[j]!) inversions++;
  const inverse: number[] = [];
  sigma.forEach((x, i) => (inverse[x - 1] = i + 1));
  const powered: number[] = [];
  for (const c of cycles) c.forEach((x, i) => (powered[x - 1] = c[(((i + power) % c.length) + c.length) % c.length]!));
  // (a b c d) = (a d)(a c)(a b): the rightmost swap acts first.
  const swaps = moving.flatMap((c) => c.slice(1).reverse().map((x): [number, number] => [c[0]!, x]));
  const sigmaTau = tau && permCompose(sigma, tau);
  const tauSigma = tau && permCompose(tau, sigma);
  const lengths = moving.map((c) => c.length);
  const residue = ((power % order) + order) % order;
  const lines = [
    `One-line form: ${sigma.join(' ')}. Follow each number until it comes back: σ = ${permCycleText(sigma)}.`,
    lengths.length > 1 ? `Order = lcm(${lengths.join(', ')}) = ${order}: σ applied ${order} times puts everything back.` : lengths.length ? `Order = ${order}, the length of its only cycle.` : 'Order = 1: σ is the identity e.',
    `${n} numbers in ${cycles.length} cycle${cycles.length === 1 ? '' : 's'} (fixed points count) need ${n} − ${cycles.length} = ${swapCount} swap${swapCount === 1 ? '' : 's'}${swaps.length ? `: σ = ${swaps.map(([a, b]) => `(${a} ${b})`).join('')}` : ''}. So σ is ${even ? 'even, with sign +1' : 'odd, with sign −1'}.`,
    `Inversions (pairs in the wrong order in the one-line form): ${inversions}, which is ${inversions % 2 ? 'odd' : 'even'} too.`,
    `Inverse: σ⁻¹ = ${permCycleText(inverse)}, one-line ${inverse.join(' ')}.`,
    `Power: ${power < 0 ? `−${-power}` : power} leaves remainder ${residue} when divided by the order ${order}, so σ^${power < 0 ? `(−${-power})` : power} = ${residue === 0 ? 'e' : `${residue === power ? '' : `${residue === 1 ? 'σ' : `σ^${residue}`} = `}${permCycleText(powered)}`}.`,
  ];
  if (tau && sigmaTau && tauSigma) {
    const a = permCycleText(sigmaTau);
    const b = permCycleText(tauSigma);
    lines.push(`Products (right factor first): στ = ${a} and τσ = ${b}. ${a === b ? 'They are equal: σ and τ commute.' : 'They differ: σ and τ do not commute.'}`);
  }
  return {
    input,
    cycles,
    order,
    even,
    inversions,
    inverse,
    powered,
    swaps,
    sigmaTau,
    tauSigma,
    lines,
    answer: moving.length ? `σ = ${permCycleText(sigma)} has order ${order} and is ${even ? 'even' : 'odd'}.` : 'σ is the identity e: nothing moves.',
  };
}
