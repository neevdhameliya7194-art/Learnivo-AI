/**
 * Digital modulation: M-ary PSK and square M-QAM constellations with Gray coding.
 * k = log2 M bits per symbol, symbol rate Rs = Rb/k, raised-cosine bandwidth B = Rs(1 + α),
 * spectral efficiency Rb/B. Points are scaled to an average symbol energy Es = 1:
 *   M-PSK: on the unit circle, d_min = 2 sin(π/M) (QPSK turned by 45°);
 *   M-QAM: levels ±1, ±3, … on each axis divided by √(2(M − 1)/3), d_min = √(6/(M − 1)).
 * Symbol error rates over an AWGN channel with coherent detection (γs = k·Eb/N0):
 *   BPSK Ps = Q(√(2γb)); QPSK Ps = 2Q(√(2γb)) − Q(√(2γb))² (exact);
 *   M-PSK (M ≥ 8) Ps ≈ 2Q(√(2γs)·sin(π/M)) (nearest-neighbour approximation);
 *   square M-QAM Ps = 1 − (1 − P)², P = 2(1 − 1/√M)·Q(√(3γs/(M − 1))) (exact).
 * With Gray coding the bit error rate is about Ps/k (exact for BPSK and QPSK). Deterministic, no AI.
 */
import { erf } from './statlab';

export const DIGIMOD_LIMITS = { maxRateKbps: 1e7, maxBits: 48, minDb: -10, maxDb: 30 } as const;

export type DigiModScheme = 'psk' | 'qam';

export const DIGIMOD_ORDERS: Record<DigiModScheme, readonly number[]> = { psk: [2, 4, 8, 16], qam: [4, 16, 64] };

export interface DigiModInput {
  scheme: DigiModScheme;
  /** Number of symbols M. */
  m: number;
  /** Bit rate Rb (bit/s). */
  rb: number;
  /** Raised-cosine roll-off factor α (0 to 1). */
  alpha: number;
  /** Eb/N0 in dB. */
  ebn0Db: number;
  /** The bit string to send (only 0 and 1). */
  bits: string;
}

export interface DigiModPoint {
  /** The k-bit Gray label of this point. */
  label: string;
  /** In-phase and quadrature coordinates at Es = 1. */
  i: number;
  q: number;
  amp: number;
  /** Phase in degrees, 0 to 360. */
  phase: number;
  /** For QAM: the unscaled levels (±1, ±3, …); for PSK the same as i and q. */
  li: number;
  lq: number;
}

export interface DigiModSymbol {
  bits: string;
  point: DigiModPoint;
}

export interface DigiModResult {
  input: DigiModInput;
  name: string;
  k: number;
  /** Symbol rate (baud). */
  rs: number;
  /** Nyquist minimum bandwidth Rs and the raised-cosine bandwidth Rs(1 + α). */
  bMin: number;
  bw: number;
  /** Spectral efficiency Rb/B (bit/s/Hz). */
  eff: number;
  points: DigiModPoint[];
  /** The bits split into symbols, padded with zeros at the end when needed. */
  symbols: DigiModSymbol[];
  padded: number;
  /** Smallest distance between two points at Es = 1, found by checking every pair. */
  dmin: number;
  /** The textbook formula for d_min, for comparison. */
  dminFormula: number;
  /** Peak over average symbol energy. */
  papr: number;
  /** Neighbour pairs at d_min, and how many of them differ in exactly one bit. */
  neighbourPairs: number;
  grayPairs: number;
  ebn0: number;
  esn0: number;
  ser: number;
  ber: number;
  /** True when the error rates are exact formulas, false for the nearest-neighbour approximation. */
  exact: boolean;
  answer: string;
}

export const dmSig = (v: number) => {
  if (Math.abs(v) < 1e-12) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

/** A probability with 4 significant figures, in powers of ten below 0.001. */
export function dmProb(p: number): string {
  if (p <= 0) return '0';
  if (p >= 1e-3) return dmSig(p);
  const e = Math.floor(Math.log10(p));
  let mant = Number((p / 10 ** e).toPrecision(4));
  let exp = e;
  if (mant >= 10) {
    mant /= 10;
    exp += 1;
  }
  const sup = String(exp)
    .split('')
    .map((ch) => SUP[ch] ?? ch)
    .join('');
  return `${Number(mant.toPrecision(4))} × 10${sup}`;
}

/** A rate or frequency with a k, M or G prefix and 4 significant figures, e.g. dmUnit(2500, 'Hz') = '2.5 kHz'. */
export function dmUnit(v: number, unit: string): string {
  const pre: [number, string][] = [
    [1e9, 'G'],
    [1e6, 'M'],
    [1e3, 'k'],
  ];
  for (const [f, p] of pre) if (Math.abs(v) >= f) return `${dmSig(v / f)} ${p}${unit}`;
  return `${dmSig(v)} ${unit}`;
}

/** The Gaussian tail Q(x) = P(Z > x), accurate far into the tail. */
export function dmQ(x: number): number {
  if (x < 0) return 1 - dmQ(-x);
  const z = x / Math.SQRT2;
  if (z > 3) {
    let f = 0;
    for (let n = 60; n >= 1; n--) f = n / 2 / (z + f);
    return (0.5 * Math.exp(-z * z)) / Math.sqrt(Math.PI) / (z + f);
  }
  return 0.5 * (1 - erf(z));
}

const grayToBin = (g: number) => {
  let b = g;
  for (let s = g >> 1; s; s >>= 1) b ^= s;
  return b;
};

const binStr = (v: number, k: number) => v.toString(2).padStart(k, '0');

/** Every point of the Gray-coded constellation, in label order 00…0 to 11…1. */
export function digiModPoints(scheme: DigiModScheme, m: number): DigiModPoint[] {
  const k = Math.round(Math.log2(m));
  const pts: DigiModPoint[] = [];
  const mk = (label: string, i: number, q: number, li: number, lq: number): DigiModPoint => {
    let ph = (Math.atan2(q, i) * 180) / Math.PI;
    if (ph < -1e-9) ph += 360;
    if (Math.abs(ph) < 1e-9 || Math.abs(ph - 360) < 1e-9) ph = 0;
    return { label, i, q, amp: Math.hypot(i, q), phase: ph, li, lq };
  };
  if (scheme === 'psk') {
    const offset = m === 4 ? Math.PI / 4 : 0;
    for (let v = 0; v < m; v++) {
      const pos = grayToBin(v);
      const a = (2 * Math.PI * pos) / m + offset;
      const i = Math.abs(Math.cos(a)) < 1e-12 ? 0 : Math.cos(a);
      const q = Math.abs(Math.sin(a)) < 1e-12 ? 0 : Math.sin(a);
      pts.push(mk(binStr(v, k), i, q, i, q));
    }
    return pts;
  }
  const l = Math.round(Math.sqrt(m));
  const h = k / 2;
  const scale = Math.sqrt((2 * (m - 1)) / 3);
  for (let v = 0; v < m; v++) {
    const li = 2 * grayToBin(v >> h) - (l - 1);
    const lq = 2 * grayToBin(v & (l - 1)) - (l - 1);
    pts.push(mk(binStr(v, k), li / scale, lq / scale, li, lq));
  }
  return pts;
}

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseDigiMod(scheme: DigiModScheme, mText: string, rateText: string, alphaText: string, dbText: string, bitsText: string): { values?: DigiModInput; error?: string } {
  const orders = DIGIMOD_ORDERS[scheme];
  const m = num(mText);
  if (!mText.trim() || !orders.includes(m)) return { error: `For ${scheme === 'psk' ? 'PSK' : 'square QAM'} the number of symbols M is one of ${orders.join(', ')}.` };
  const rate = num(rateText);
  if (!rateText.trim() || !Number.isFinite(rate) || rate <= 0 || rate > DIGIMOD_LIMITS.maxRateKbps) return { error: `The bit rate is a number of kbit/s above 0 and up to ${DIGIMOD_LIMITS.maxRateKbps.toLocaleString('en-IN')}.` };
  const alpha = num(alphaText);
  if (!alphaText.trim() || !Number.isFinite(alpha) || alpha < 0 || alpha > 1) return { error: 'The roll-off factor α is a number from 0 (an ideal Nyquist filter) to 1.' };
  const db = num(dbText);
  if (!dbText.trim() || !Number.isFinite(db) || db < DIGIMOD_LIMITS.minDb || db > DIGIMOD_LIMITS.maxDb) return { error: 'Eb/N0 is a number of decibels from −10 to 30.' };
  const bits = bitsText.replace(/[\s,]/g, '');
  if (!bits) return { error: 'Type some bits to send, such as 1011 0010.' };
  if (!/^[01]+$/.test(bits)) return { error: 'The bits to send may only contain 0 and 1 (spaces are fine).' };
  if (bits.length > DIGIMOD_LIMITS.maxBits) return { error: `Send at most ${DIGIMOD_LIMITS.maxBits} bits so the symbols fit on the screen.` };
  return { values: { scheme, m, rb: rate * 1e3, alpha, ebn0Db: db, bits } };
}

export function solveDigiMod(input: DigiModInput): DigiModResult {
  const { scheme, m, rb, alpha, ebn0Db, bits } = input;
  const k = Math.round(Math.log2(m));
  const name = scheme === 'psk' ? (m === 2 ? 'BPSK' : m === 4 ? 'QPSK' : `${m}-PSK`) : `${m}-QAM`;
  const rs = rb / k;
  const bMin = rs;
  const bw = rs * (1 + alpha);
  const eff = rb / bw;
  const points = digiModPoints(scheme, m);
  const byLabel = new Map(points.map((p) => [p.label, p]));
  const padded = (k - (bits.length % k)) % k;
  const all = bits + '0'.repeat(padded);
  const symbols: DigiModSymbol[] = [];
  for (let s = 0; s < all.length; s += k) {
    const b = all.slice(s, s + k);
    symbols.push({ bits: b, point: byLabel.get(b)! });
  }
  let dmin = Infinity;
  for (let a = 0; a < points.length; a++)
    for (let b = a + 1; b < points.length; b++) dmin = Math.min(dmin, Math.hypot(points[a]!.i - points[b]!.i, points[a]!.q - points[b]!.q));
  let neighbourPairs = 0;
  let grayPairs = 0;
  for (let a = 0; a < points.length; a++)
    for (let b = a + 1; b < points.length; b++) {
      const pa = points[a]!;
      const pb = points[b]!;
      if (Math.abs(Math.hypot(pa.i - pb.i, pa.q - pb.q) - dmin) > 1e-9) continue;
      neighbourPairs++;
      let diff = 0;
      for (let c = 0; c < k; c++) if (pa.label[c] !== pb.label[c]) diff++;
      if (diff === 1) grayPairs++;
    }
  const dminFormula = scheme === 'psk' ? 2 * Math.sin(Math.PI / m) : Math.sqrt(6 / (m - 1));
  const papr = Math.max(...points.map((p) => p.amp * p.amp));
  const ebn0 = 10 ** (ebn0Db / 10);
  const esn0 = k * ebn0;
  let ser: number;
  let ber: number;
  let exact = true;
  if (scheme === 'psk' && m === 2) {
    ser = dmQ(Math.sqrt(2 * ebn0));
    ber = ser;
  } else if (scheme === 'psk' && m === 4) {
    const q = dmQ(Math.sqrt(2 * ebn0));
    ser = 2 * q - q * q;
    ber = q;
  } else if (scheme === 'psk') {
    ser = Math.min(1, 2 * dmQ(Math.sqrt(2 * esn0) * Math.sin(Math.PI / m)));
    ber = ser / k;
    exact = false;
  } else {
    const l = Math.sqrt(m);
    const p = 2 * (1 - 1 / l) * dmQ(Math.sqrt((3 * esn0) / (m - 1)));
    ser = 1 - (1 - p) * (1 - p);
    ber = m === 4 ? dmQ(Math.sqrt(2 * ebn0)) : ser / k;
  }
  const answer = `${name} sends ${k} bit${k === 1 ? '' : 's'} per symbol: ${dmUnit(rb, 'bit/s')} is ${dmUnit(rs, 'baud')} in ${dmUnit(bw, 'Hz')} with roll-off ${dmSig(alpha)} (${dmSig(eff)} bit/s/Hz); d_min = ${dmSig(dmin)} at Es = 1, and at Eb/N0 = ${dmSig(ebn0Db)} dB the symbol error rate is ${exact ? '' : 'about '}${dmProb(ser)}.`;
  return { input, name, k, rs, bMin, bw, eff, points, symbols, padded, dmin, dminFormula, papr, neighbourPairs, grayPairs, ebn0, esn0, ser, ber, exact, answer };
}
