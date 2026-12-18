/**
 * Frequency modulation by a single tone:
 *   s(t) = Ac·cos(2π fc t + β sin 2π fm t),  modulation index β = Δf / fm.
 * Its spectrum is a carrier and an endless set of side frequencies fc ± n·fm with amplitudes
 * Ac·Jn(β) (Bessel functions of the first kind; J−n = (−1)^n Jn). The total power Ac²/2 (into 1 Ω)
 * never changes: J0² + 2ΣJn² = 1.
 *   Carson's rule: B ≈ 2(Δf + fm) = 2fm(β + 1)
 *   1% rule: keep side frequencies with |Jn(β)| ≥ 0.01, B = 2·n_max·fm
 *   narrowband FM when β is small (below about 0.3): B ≈ 2fm, like AM.
 * Frequencies in kHz. Deterministic, no AI.
 */

export const FMMOD_LIMITS = { maxBeta: 15, maxF: 1e9, maxV: 100_000, threshold: 0.01 } as const;

export interface FmModInput {
  /** Peak frequency deviation Δf, kHz. */
  df: number;
  /** Message frequency fm, kHz. */
  fm: number;
  /** Carrier frequency fc, kHz. */
  fc: number;
  /** Carrier amplitude Ac, V. */
  ac: number;
}

export interface FmLine {
  n: number;
  /** Jn(β). */
  j: number;
  /** Amplitude of each side frequency at fc ± n·fm, V (|Ac·Jn|). */
  amp: number;
  /** Power fraction of the pair at ±n (or of the carrier for n = 0). */
  share: number;
  significant: boolean;
}

export interface FmModResult {
  input: FmModInput;
  beta: number;
  narrowband: boolean;
  carson: number;
  /** Highest n with |Jn| ≥ 0.01. */
  nSig: number;
  bw1: number;
  lines: FmLine[];
  /** Number of side-frequency pairs inside the Carson band. */
  carsonPairs: number;
  /** Fraction of the power inside the Carson band. */
  carsonShare: number;
  /** Total power into 1 Ω, W. */
  power: number;
  /** Carrier power fraction J0². */
  carrierShare: number;
  answer: string;
}

export function fmtFm(v: number): string {
  if (v === 0 || Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Bessel function of the first kind Jn(x) for integer n ≥ 0 and 0 ≤ x ≤ about 20, by its power series. */
export function besselJ(n: number, x: number): number {
  const half = x / 2;
  // First term (x/2)^n / n!
  let term = 1;
  for (let i = 1; i <= n; i++) term *= half / i;
  let sum = term;
  for (let k = 1; k < 200; k++) {
    term *= -(half * half) / (k * (k + n));
    sum += term;
    if (Math.abs(term) < 1e-17 * Math.max(1, Math.abs(sum)) && k > half) break;
  }
  return sum;
}

export function parseFmMod(dfText: string, fmText: string, fcText: string, acText: string): { values?: FmModInput; error?: string } {
  const L = FMMOD_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const df = num(dfText);
  if (df === null || df <= 0 || df > L.maxF) return { error: 'The frequency deviation Δf is a number of kHz, more than 0.' };
  const fm = num(fmText);
  if (fm === null || fm <= 0 || fm > L.maxF) return { error: 'The message frequency fm is a number of kHz, more than 0.' };
  if (df / fm > L.maxBeta) return { error: `The modulation index β = Δf/fm is ${fmtFm(df / fm)}; keep it at most ${L.maxBeta} so the side frequencies fit on the screen.` };
  const fc = num(fcText);
  if (fc === null || fc <= 0 || fc > L.maxF) return { error: 'The carrier frequency fc is a number of kHz, more than 0.' };
  const ac = num(acText);
  if (ac === null || ac <= 0 || ac > L.maxV) return { error: `The carrier amplitude Ac is a number of volts, more than 0 and at most ${L.maxV}.` };
  const beta = df / fm;
  let nSig = 0;
  for (let n = 1; n <= 40; n++) if (Math.abs(besselJ(n, beta)) >= L.threshold) nSig = n;
  const reach = Math.max(df + fm, nSig * fm);
  if (fc <= reach) return { error: `The carrier must be above ${fmtFm(reach)} kHz so that no significant side frequency falls at or below 0 Hz.` };
  return { values: { df, fm, fc, ac } };
}

export function solveFmMod(input: FmModInput): FmModResult {
  const f = fmtFm;
  const { df, fm, ac } = input;
  const beta = df / fm;
  const T = FMMOD_LIMITS.threshold;
  let nSig = 0;
  for (let n = 1; n <= 40; n++) if (Math.abs(besselJ(n, beta)) >= T) nSig = n;
  const top = nSig + 2;
  const lines: FmLine[] = [];
  for (let n = 0; n <= top; n++) {
    const j = besselJ(n, beta);
    lines.push({ n, j, amp: Math.abs(ac * j), share: (n === 0 ? 1 : 2) * j * j, significant: n === 0 || Math.abs(j) >= T });
  }
  const carson = 2 * (df + fm);
  const carsonPairs = Math.floor(beta + 1 + 1e-9);
  let carsonShare = besselJ(0, beta) ** 2;
  for (let n = 1; n <= carsonPairs; n++) carsonShare += 2 * besselJ(n, beta) ** 2;
  const bw1 = 2 * nSig * fm;
  const narrowband = beta < 0.3;
  const carrierShare = lines[0]!.share;
  const power = (ac * ac) / 2;
  const kind = narrowband ? 'narrowband FM: only the first pair of side frequencies matters' : beta < 1 ? 'between narrowband and wideband' : 'wideband FM';
  const answer =
    `β = Δf/fm = ${f(df)}/${f(fm)} = ${f(beta)} (${kind}). Carson's rule: B ≈ 2(Δf + fm) = ${f(carson)} kHz, holding ${f(carsonShare * 100)}% of the power. ` +
    `Side frequencies with |Jn(β)| ≥ 0.01 reach n = ${nSig}, so the 1% bandwidth is 2·${nSig}·${f(fm)} = ${f(bw1)} kHz. ` +
    (carrierShare < 1e-5 ? `The carrier all but vanishes (J0(β) ≈ 0): the whole ${f(power)} W (into 1 Ω) is in the side frequencies.` : `The carrier keeps J0² = ${f(carrierShare * 100)}% of the ${f(power)} W (into 1 Ω).`);
  return { input, beta, narrowband, carson, nSig, bw1, lines, carsonPairs, carsonShare, power, carrierShare, answer };
}
