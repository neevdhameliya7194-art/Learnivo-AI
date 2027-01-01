/**
 * Chebyshev type I low-pass filter design from a specification: at most Ap dB of ripple up to fp and
 * at least As dB of loss from fs on.
 *   ε = √(10^(Ap/10) − 1),  n ≥ acosh(√((10^(As/10) − 1)/(10^(Ap/10) − 1))) ÷ acosh(fs/fp)
 *   |H|² = 1 ÷ (1 + ε²·Tn²(f/fp)); poles on an ellipse. Butterworth order for comparison.
 * Deterministic, no AI.
 */

export interface ChebFiltInput {
  /** Passband ripple, dB. */
  ap: number;
  /** Least stopband loss, dB. */
  as: number;
  /** Band edges, kHz. */
  fp: number;
  fs: number;
}

export interface ChebFiltResult {
  input: ChebFiltInput;
  epsilon: number;
  exactOrder: number;
  order: number;
  butterExact: number;
  butterOrder: number;
  /** Loss at fs with the whole-number order, dB. */
  lossAtStop: number;
  /** Loss at fs of a Butterworth filter of the same order, dB. */
  butterLossAtStop: number;
  /** Frequency where the loss is 3.01 dB, kHz. */
  f3: number;
  /** Poles of the filter with fp scaled to 1 rad/s, upper half first. */
  poles: { re: number; im: number }[];
  answer: string;
}

export const CHEB_LIMITS = { maxOrder: 12 } as const;

export const CHEB_EXAMPLES: { label: string; ap: string; as: string; fp: string; fs: string }[] = [
  { label: '1 dB ripple', ap: '1', as: '40', fp: '1', fs: '2' },
  { label: 'Tiny ripple', ap: '0.1', as: '40', fp: '1', fs: '2' },
  { label: 'Steep edge', ap: '1', as: '40', fp: '3.4', fs: '4' },
  { label: 'Gentle edge', ap: '3', as: '30', fp: '1', fs: '4' },
];

/** Four significant figures, with a real minus sign. */
export function fmtCheb(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Tn(x) for x ≥ 0. */
export function chebT(n: number, x: number): number {
  return x <= 1 ? Math.cos(n * Math.acos(x)) : Math.cosh(n * Math.acosh(x));
}

/** Loss in dB at w = f/fp. */
export function chebLoss(n: number, eps: number, w: number, kind: 'cheb' | 'butter' = 'cheb'): number {
  const g = kind === 'cheb' ? chebT(n, w) : w ** n;
  return 10 * Math.log10(1 + (eps * g) ** 2);
}

export function parseChebFilt(apText: string, asText: string, fpText: string, fsText: string): { values?: ChebFiltInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [ap, as, fp, fs] = [num(apText), num(asText), num(fpText), num(fsText)];
  if (!(ap >= 0.01 && ap <= 3)) return { error: 'The passband ripple is a number from 0.01 to 3 dB.' };
  if (!(as >= 10 && as <= 100)) return { error: 'The stopband loss is a number from 10 to 100 dB.' };
  if (!(fp >= 0.001 && fp <= 1e6)) return { error: 'The passband edge is a number from 0.001 to 1000000 kHz.' };
  if (!(fs > fp && fs <= 100 * fp)) return { error: 'The stopband edge must be above the passband edge, and at most 100 times it.' };
  const values = { ap, as, fp, fs };
  if (exact(values).cheb > CHEB_LIMITS.maxOrder) return { error: `This needs an order above ${CHEB_LIMITS.maxOrder}. Move the edges apart or ask for less loss.` };
  return { values };
}

function exact({ ap, as, fp, fs }: ChebFiltInput) {
  const ratio = Math.sqrt((10 ** (as / 10) - 1) / (10 ** (ap / 10) - 1));
  return { cheb: Math.acosh(ratio) / Math.acosh(fs / fp), butter: Math.log(ratio) / Math.log(fs / fp) };
}

export function solveChebFilt(input: ChebFiltInput): ChebFiltResult {
  const { ap, as, fp, fs } = input;
  const epsilon = Math.sqrt(10 ** (ap / 10) - 1);
  const e = exact(input);
  const up = (v: number) => Math.max(1, Math.ceil(v - 1e-9));
  const [order, butterOrder] = [up(e.cheb), up(e.butter)];
  const v = Math.asinh(1 / epsilon) / order;
  const poles = Array.from({ length: order }, (_, i) => {
    const th = ((2 * i + 1) * Math.PI) / (2 * order);
    return { re: -Math.sinh(v) * Math.sin(th), im: Math.cosh(v) * Math.cos(th) };
  });
  const lossAtStop = chebLoss(order, epsilon, fs / fp);
  const f3 = epsilon < 1 ? fp * Math.cosh(Math.acosh(1 / epsilon) / order) : fp * Math.cos(Math.acos(1 / epsilon) / order);
  const less = butterOrder - order;
  const answer = `A Chebyshev filter of order ${order} is enough: it loses ${fmtCheb(lossAtStop)} dB at ${fmtCheb(fs)} kHz, where ${fmtCheb(as)} dB is needed. ${less > 0 ? `A Butterworth filter would need order ${butterOrder}.` : 'A Butterworth filter needs the same order.'}`;
  return { input, epsilon, exactOrder: e.cheb, order, butterExact: e.butter, butterOrder, lossAtStop, butterLossAtStop: chebLoss(order, epsilon, fs / fp, 'butter'), f3, poles, answer };
}
