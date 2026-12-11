/**
 * Sampling and aliasing: a sum of cosines x(t) = Σ cos(2π fᵢ t) sampled at fs. Each frequency
 * appears at its alias fa = |f − k·fs| folded into 0…fs/2; the Nyquist rate is 2·fmax and
 * aliasing happens when fs is below it. Samples of the signal and of the alias signal
 * Σ cos(2π faᵢ t) are identical, which the page shows.
 * Deterministic, no AI.
 */

export type AliasUnit = 'Hz' | 'kHz' | 'MHz';
export const ALIAS_UNITS: AliasUnit[] = ['Hz', 'kHz', 'MHz'];

export interface AliasInput {
  /** Frequencies of the cosine components, in the chosen unit. */
  freqs: number[];
  fs: number;
  unit: AliasUnit;
}

export interface AliasComponent {
  f: number;
  /** Which multiple of fs is nearest: fa = |f − k·fs|. */
  k: number;
  alias: number;
  aliased: boolean;
  /** Exactly at fs/2 (or a multiple of fs where it becomes 0 Hz). */
  edge: boolean;
}

export interface AliasResult {
  input: AliasInput;
  fmax: number;
  nyquistRate: number;
  folding: number;
  components: AliasComponent[];
  /** Groups of input frequencies that land on the same alias. */
  collisions: { alias: number; freqs: number[] }[];
  steps: string[];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export const showAlias = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${String(-v)}` : String(v);
};

export function parseAlias(freqText: string, fsText: string, unit: AliasUnit): { values?: AliasInput; error?: string } {
  const parts = freqText.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the signal frequencies, like 3 7.' };
  if (parts.length > 6) return { error: 'Use at most 6 frequencies.' };
  const freqs: number[] = [];
  for (const p of parts) {
    if (!/^(\d+(\.\d+)?|\.\d+)$/.test(p)) return { error: `"${p}" is not a frequency; type positive numbers like 3 or 7.5.` };
    const v = Number(p);
    if (v <= 0) return { error: 'Each frequency must be more than 0.' };
    if (v > 1e6) return { error: 'Use frequencies of at most 1,000,000.' };
    freqs.push(v);
  }
  const t = fsText.trim();
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(t) || Number(t) <= 0) return { error: 'Type the sampling frequency fs as a positive number, like 10.' };
  const fs = Number(t);
  if (fs > 1e6) return { error: 'Use a sampling frequency of at most 1,000,000.' };
  if (Math.max(...freqs) / fs > 50) return { error: `A frequency of more than 50 × fs is hard to draw; use fs of at least ${showAlias(Math.max(...freqs) / 50)}.` };
  return { values: { freqs, fs, unit } };
}

/** Alias of f when sampled at fs, in 0…fs/2, rounded to 10 significant figures. */
export function aliasOf(f: number, fs: number): { alias: number; k: number } {
  const k = Math.round(f / fs);
  const raw = Math.abs(f - k * fs);
  // Clear floating-point noise, such as 0.3 − 3 × 0.1 = 5.6 × 10⁻¹⁷.
  const alias = raw < 1e-9 * Math.max(f, fs) ? 0 : Number(raw.toPrecision(10));
  return { alias, k };
}

export function solveAlias(input: AliasInput): AliasResult {
  const { freqs, fs, unit } = input;
  const s = showAlias;
  const u = ` ${unit}`;
  const fmax = Math.max(...freqs);
  const nyquistRate = 2 * fmax;
  const folding = fs / 2;
  const components = freqs.map((f) => {
    const { alias, k } = aliasOf(f, fs);
    const edge = Math.abs(alias - folding) <= 1e-9 * fs || alias === 0;
    return { f, k, alias, aliased: alias !== f, edge };
  });
  const byAlias = new Map<number, number[]>();
  for (const c of components) byAlias.set(c.alias, [...(byAlias.get(c.alias) ?? []), c.f]);
  const collisions = [...byAlias].filter(([, fs2]) => new Set(fs2).size > 1).map(([alias, f2]) => ({ alias, freqs: [...new Set(f2)] }));
  const steps = [
    `Highest frequency fmax = ${s(fmax)}${u}, so the Nyquist rate is 2·fmax = ${s(nyquistRate)}${u}; the folding frequency is fs/2 = ${s(folding)}${u}.`,
    ...components.map((c) =>
      !c.aliased
        ? c.edge
          ? `${s(c.f)}${u} is exactly at fs/2: a cosine survives, but a sine would be sampled at its zeros.`
          : `${s(c.f)}${u} is below fs/2, so it is kept as ${s(c.f)}${u}.`
        : `${s(c.f)}${u}: nearest multiple of fs is ${c.k} × ${s(fs)} = ${s(c.k * fs)}${u}, so it appears at |${s(c.f)} − ${s(c.k * fs)}| = ${s(c.alias)}${u}${c.alias === 0 ? ' (a constant: every sample is the same)' : c.edge ? ' (exactly at fs/2)' : ''}.`,
    ),
    ...collisions.map((c) => `${c.freqs.map((f) => `${s(f)}${u}`).join(' and ')} land on the same ${s(c.alias)}${u}, so after sampling they cannot be told apart.`),
  ];
  const aliased = components.filter((c) => c.aliased);
  let answer: string;
  if (fs > nyquistRate) answer = `fs = ${s(fs)}${u} is above the Nyquist rate ${s(nyquistRate)}${u}: no aliasing.`;
  else if (fs === nyquistRate) answer = `fs = ${s(fs)}${u} equals the Nyquist rate: ${s(fmax)}${u} sits exactly at fs/2, so sample faster in practice.`;
  else answer = `fs = ${s(fs)}${u} is below the Nyquist rate ${s(nyquistRate)}${u}: ${aliased.map((c) => `${s(c.f)} appears as ${s(c.alias)}`).join(', ')}${u}.`;
  return { input, fmax, nyquistRate, folding, components, collisions, steps, answer };
}

/** x(t) = Σ cos(2π fᵢ t) for the original (alias = false) or the alias frequencies, divided by the number of terms. */
export function aliasSignal(r: AliasResult, t: number, alias: boolean): number {
  const fr = r.components.map((c) => (alias ? c.alias : c.f));
  return fr.reduce((sum, f) => sum + Math.cos(2 * Math.PI * f * t), 0) / fr.length;
}
