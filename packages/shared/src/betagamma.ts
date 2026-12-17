/**
 * Beta and gamma functions and Wallis' formula.
 * Γ(x) by the recurrence Γ(x + 1) = x Γ(x) down to a base in (0, 1] (Lanczos for the base),
 * B(m, n) = Γ(m) Γ(n) ÷ Γ(m + n), and ∫₀^{π/2} sinᵖθ cosᵠθ dθ = ½ B((p + 1)/2, (q + 1)/2).
 * Whole and half-whole arguments also get an exact form in fractions, √π and π. Deterministic, no AI.
 */

export type BetaGammaKind = 'gamma' | 'beta' | 'wallis';

export interface BetaGammaInput {
  kind: BetaGammaKind;
  /** Gamma: x. Beta: m. Wallis: p (power of sin). */
  a: number;
  /** Beta: n. Wallis: q (power of cos). Unused for gamma. */
  b: number;
}

export interface BetaGammaResult {
  input: BetaGammaInput;
  value: number;
  /** Exact form such as "105√π/16", "π/32" or "1/30"; null when there is none. */
  exact: string | null;
  /** What the shaded area or the marked point shows, for the diagram. */
  lines: string[];
  answer: string;
}

function s4(x: number): string {
  if (Math.abs(x) < 1e-300) return '0';
  if (Math.abs(x) >= 1e6 || Math.abs(x) < 1e-4) {
    const [m, e] = x.toExponential(3).split('e');
    return `${Number(m)} × 10^${Number(e)}`.replace(/-/g, '−');
  }
  return String(Number(x.toPrecision(4))).replace(/-/g, '−');
}
export const showBetaGamma = s4;
const neg = (t: string) => t.replace(/-/g, '−');

// Lanczos approximation (g = 7, 9 terms), accurate to about 15 digits for x > 0.5.
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
function lanczos(x: number): number {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * lanczos(1 - x));
  const z = x - 1;
  let s = LANCZOS[0]!;
  for (let i = 1; i < 9; i++) s += LANCZOS[i]! / (z + i);
  const t = z + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * s;
}

/** Γ(x) for any real x that is not 0 or a negative whole number. */
export function gammaOf(x: number): number {
  if (Number.isInteger(x) && x >= 1 && x <= 25) {
    let f = 1;
    for (let k = 2; k < x; k++) f *= k;
    return f;
  }
  return lanczos(x);
}

interface Exact {
  num: bigint;
  den: bigint;
  /** Power of √π: 0, 1 or 2 (π). */
  root: number;
}

const big = (x: number) => BigInt(x);
function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}
function norm(e: Exact): Exact {
  let { num, den } = e;
  if (den < 0n) [num, den] = [-num, -den];
  const g = gcd(num, den) || 1n;
  return { num: num / g, den: den / g, root: e.root };
}
function fact(n: number): bigint {
  let f = 1n;
  for (let k = 2; k <= n; k++) f *= big(k);
  return f;
}

/** Exact Γ(x) for x a whole or half-whole number (not 0 or a negative whole number). */
function exactGamma(x: number): Exact | null {
  if (Number.isInteger(x)) return x >= 1 ? { num: fact(x - 1), den: 1n, root: 0 } : null;
  if (!Number.isInteger(2 * x)) return null;
  if (x > 0) {
    // Γ(k + ½) = (2k)! √π ÷ (4ᵏ k!)
    const k = x - 0.5;
    return norm({ num: fact(2 * k), den: 4n ** big(k) * fact(k), root: 1 });
  }
  // Γ(½ − k) = (−4)ᵏ k! √π ÷ (2k)!
  const k = 0.5 - x;
  return norm({ num: (-4n) ** big(k) * fact(k), den: fact(2 * k), root: 1 });
}

function withExact(v: number, e: Exact | null): string {
  const t = e ? showExact(e) : null;
  return t && t !== s4(v) ? `${s4(v)} = ${t}` : s4(v);
}

function showExact(e: Exact): string {
  const sym = e.root === 0 ? '' : e.root === 1 ? '√π' : 'π';
  const n = e.num;
  const top = sym ? (n === 1n ? sym : n === -1n ? `-${sym}` : `${n}${sym}`) : `${n}`;
  return neg(e.den === 1n ? top : `${top}/${e.den}`);
}

export function parseBetaGamma(kind: BetaGammaKind, a: string, b: string): { values?: BetaGammaInput; error?: string } {
  const read = (t: string, what: string, lo: number, hi: number): { value?: number; error?: string } => {
    const s = t.trim();
    let v = Number(s);
    const frac = s.match(/^(-?\d+)\s*\/\s*(\d+)$/);
    if (frac) v = Number(frac[1]) / Number(frac[2]);
    if (!s || !Number.isFinite(v)) return { error: `Enter ${what} as a number, such as 2.5 or 5/2.` };
    if (v < lo || v > hi) return { error: `Keep ${what} between ${neg(String(lo))} and ${hi}.` };
    return { value: v };
  };
  if (kind === 'gamma') {
    const x = read(a, 'x', -10, 20);
    if (x.error) return { error: x.error };
    if (Number.isInteger(x.value!) && x.value! <= 0) return { error: 'Γ(x) is not defined at 0 or a negative whole number (it has a pole there).' };
    return { values: { kind, a: x.value!, b: 0 } };
  }
  if (kind === 'beta') {
    const m = read(a, 'm', 0.01, 20);
    if (m.error) return { error: m.error };
    const n = read(b, 'n', 0.01, 20);
    if (n.error) return { error: n.error };
    return { values: { kind, a: m.value!, b: n.value! } };
  }
  const whole = (t: string, what: string): { value?: number; error?: string } => {
    const s = t.trim();
    const v = Number(s);
    if (!s || !Number.isInteger(v) || v < 0 || v > 20) return { error: `Enter ${what} as a whole number from 0 to 20.` };
    return { value: v };
  };
  const p = whole(a, 'the power of sin θ');
  if (p.error) return { error: p.error };
  const q = whole(b, 'the power of cos θ');
  if (q.error) return { error: q.error };
  return { values: { kind, a: p.value!, b: q.value! } };
}

/** Double factorial product text such as "5 × 3 × 1", for Wallis' formula. */
function dfText(n: number): string {
  const parts: number[] = [];
  for (let k = n; k >= 1; k -= 2) parts.push(k);
  return parts.length ? parts.join(' × ') : '1';
}

export function solveBetaGamma(input: BetaGammaInput): BetaGammaResult {
  const { kind, a, b } = input;
  if (kind === 'gamma') {
    const x = a;
    const value = gammaOf(x);
    const ex = exactGamma(x);
    const exact = ex ? showExact(ex) : null;
    const lines: string[] = [];
    if (x > 1) {
      const factors: number[] = [];
      let base = x;
      while (base > 1) {
        base -= 1;
        factors.push(base);
      }
      lines.push(`Γ(x + 1) = x Γ(x), used ${factors.length} time${factors.length === 1 ? '' : 's'}: Γ(${s4(x)}) = ${factors.map(s4).join(' × ')} × Γ(${s4(base)})`);
      lines.push(baseLine(base));
    } else if (x < 0) {
      const factors: number[] = [];
      let base = x;
      while (base <= 0) {
        factors.push(base);
        base += 1;
      }
      lines.push(`Γ(x) = Γ(x + 1) ÷ x, used ${factors.length} time${factors.length === 1 ? '' : 's'}: Γ(${s4(x)}) = Γ(${s4(base)}) ÷ [${factors.map((f) => `(${s4(f)})`).join(' × ')}]`);
      lines.push(baseLine(base));
    } else {
      lines.push(baseLine(x));
    }
    lines.push(`Γ(${s4(x)}) = ${s4(value)}${exact ? ` = ${exact}` : ''}`);
    if (x >= 1 && Number.isInteger(x)) lines.push(`For a whole number, Γ(n) = (n − 1)!, so Γ(${x}) = ${x - 1}!`);
    return { input, value, exact, lines, answer: `Γ(${s4(x)}) = ${s4(value)}${exact && exact !== s4(value) ? ` = ${exact}` : ''}.` };
  }
  if (kind === 'beta') {
    const m = a;
    const n = b;
    const gm = gammaOf(m);
    const gn = gammaOf(n);
    const gs = gammaOf(m + n);
    const value = (gm * gn) / gs;
    const em = exactGamma(m);
    const en = exactGamma(n);
    const es = exactGamma(m + n);
    const exact = em && en && es ? showExact(norm({ num: em.num * en.num * es.den, den: em.den * en.den * es.num, root: em.root + en.root - es.root })) : null;
    const lines = [
      `B(m, n) = ∫₀¹ tᵐ⁻¹ (1 − t)ⁿ⁻¹ dt = Γ(m) Γ(n) ÷ Γ(m + n)`,
      `Γ(${s4(m)}) = ${withExact(gm, em)}; Γ(${s4(n)}) = ${withExact(gn, en)}; Γ(${s4(m + n)}) = ${withExact(gs, es)}`,
      `B(${s4(m)}, ${s4(n)}) = ${s4(gm)} × ${s4(gn)} ÷ ${s4(gs)} = ${s4(value)}${exact ? ` = ${exact}` : ''}`,
      `Symmetric: B(${s4(n)}, ${s4(m)}) is the same, since swapping m and n is t → 1 − t`,
    ];
    return { input, value, exact, lines, answer: `B(${s4(m)}, ${s4(n)}) = ${s4(value)}${exact && exact !== s4(value) ? ` = ${exact}` : ''}.` };
  }
  const p = a;
  const q = b;
  const value = 0.5 * ((gammaOf((p + 1) / 2) * gammaOf((q + 1) / 2)) / gammaOf((p + q) / 2 + 1));
  const bothEven = p % 2 === 0 && q % 2 === 0;
  let num = 1n;
  for (let k = p - 1; k >= 1; k -= 2) num *= big(k);
  for (let k = q - 1; k >= 1; k -= 2) num *= big(k);
  let den = 1n;
  for (let k = p + q; k >= 1; k -= 2) den *= big(k);
  if (bothEven) den *= 2n;
  const ex = norm({ num, den, root: bothEven ? 2 : 0 });
  const exact = showExact(ex);
  const integral = `∫₀^{π/2} sin${sup(p)}θ cos${sup(q)}θ dθ`;
  const lines = [
    `${integral} = ½ B((p + 1)/2, (q + 1)/2) = ½ B(${s4((p + 1) / 2)}, ${s4((q + 1) / 2)})`,
    `Wallis: [(p − 1)(p − 3)…] × [(q − 1)(q − 3)…] ÷ [(p + q)(p + q − 2)…]${bothEven ? ' × π/2, as p and q are both even' : ', with no π as p or q is odd'}`,
    `= (${dfText(p - 1)}) × (${dfText(q - 1)}) ÷ (${dfText(p + q)})${bothEven ? ' × π/2' : ''} = ${exact}`,
    `= ${s4(value)}`,
  ];
  return { input, value, exact, lines, answer: `${integral} = ${exact} = ${s4(value)}.` };
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function sup(n: number): string {
  return n === 1 ? '' : String(n).split('').map((d) => SUP[Number(d)]).join('');
}

function baseLine(base: number): string {
  if (Math.abs(base - 1) < 1e-12) return 'Γ(1) = 1';
  if (Math.abs(base - 0.5) < 1e-12) return `Γ(½) = √π = ${s4(Math.sqrt(Math.PI))}`;
  return `Γ(${s4(base)}) = ${s4(lanczos(base))} (no closed form; from the series)`;
}
