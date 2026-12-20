/**
 * A wireless link budget with free-space path loss (Friis):
 *   FSPL (dB) = 20·log10(4π·d·f / c) = 20·log10(d in km) + 20·log10(f in MHz) + 32.45
 *   EIRP = Pt + Gt − cable loss at the transmitter (here all fixed losses are lumped into L)
 *   Pr (dBm) = Pt + Gt + Gr − FSPL − L
 *   fade margin = Pr − receiver sensitivity; the link closes when the margin is ≥ 0.
 *   Free space loses 20 dB per decade of distance (6.02 dB per doubling), so the largest range is
 *   d·10^(margin/20).
 * Deterministic, no AI.
 */

export const LINKBUDGET_LIMITS = { minPower: -50, maxPower: 90, maxGain: 60, minF: 0.001, maxF: 1_000_000, minD: 0.000001, maxD: 1_000_000, maxLoss: 100, minSens: -160, maxSens: 20 } as const;

/** Speed of light, m/s. */
export const LIGHT_SPEED = 299_792_458;

export interface LinkBudgetInput {
  /** Transmit power, dBm. */
  pt: number;
  /** Transmit antenna gain, dBi. */
  gt: number;
  /** Receive antenna gain, dBi. */
  gr: number;
  /** Frequency, MHz. */
  f: number;
  /** Distance, km. */
  d: number;
  /** Cable, connector and other fixed losses, dB. */
  loss: number;
  /** Receiver sensitivity, dBm. */
  sens: number;
}

export interface LinkBudgetResult {
  input: LinkBudgetInput;
  /** Wavelength, m. */
  lambda: number;
  fspl: number;
  /** Pt + Gt, dBm. */
  eirp: number;
  pr: number;
  /** Received power in watts. */
  prWatts: number;
  margin: number;
  closes: boolean;
  /** Distance at which the margin would be 0, km. */
  maxRange: number;
  /** The levels along the chain for the staircase chart. */
  stages: { label: string; level: number; change: number }[];
  answer: string;
}

export function fmtLinkBudget(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** A decibel value to 2 decimal places (trailing zeros dropped), with a proper minus sign. */
export function fmtDb(v: number): string {
  const r = Math.round(v * 100) / 100;
  if (Math.abs(r) < 1e-9) return '0';
  return String(r).replace('-', '−');
}

/** A power in watts with an SI prefix, to 4 significant figures. */
export function fmtWatts(w: number): string {
  const units: [number, string][] = [
    [1e3, 'kW'],
    [1, 'W'],
    [1e-3, 'mW'],
    [1e-6, 'µW'],
    [1e-9, 'nW'],
    [1e-12, 'pW'],
    [1e-15, 'fW'],
    [1e-18, 'aW'],
  ];
  for (const [scale, unit] of units) if (w >= scale * 0.99995) return `${fmtLinkBudget(w / scale)} ${unit}`;
  return `${fmtLinkBudget(w / 1e-18)} aW`;
}

/** Free-space path loss in dB for d in km and f in MHz. */
export function freeSpaceLoss(dKm: number, fMHz: number): number {
  return 20 * Math.log10((4 * Math.PI * dKm * 1000 * fMHz * 1e6) / LIGHT_SPEED);
}

export function parseLinkBudget(ptText: string, gtText: string, grText: string, fText: string, dText: string, lossText: string, sensText: string): { values?: LinkBudgetInput; error?: string } {
  const lim = LINKBUDGET_LIMITS;
  const num = (t: string) => {
    const s = t.trim().replace('−', '-');
    return s === '' ? NaN : Number(s);
  };
  const pt = num(ptText);
  if (!Number.isFinite(pt) || pt < lim.minPower || pt > lim.maxPower) return { error: `Transmit power is a number of dBm from ${lim.minPower} to ${lim.maxPower} (20 dBm = 100 mW).`.replace(/-/g, '−') };
  const gt = num(gtText);
  const gr = num(grText);
  if (!Number.isFinite(gt) || !Number.isFinite(gr) || Math.abs(gt) > lim.maxGain || Math.abs(gr) > lim.maxGain) return { error: `Antenna gains are numbers of dBi from −${lim.maxGain} to ${lim.maxGain} (0 for an isotropic antenna).` };
  const f = num(fText);
  if (!Number.isFinite(f) || f < lim.minF || f > lim.maxF) return { error: 'The frequency is a number of MHz above 0, up to 1,000,000 (2.4 GHz = 2400 MHz).' };
  const d = num(dText);
  if (!Number.isFinite(d) || d < lim.minD || d > lim.maxD) return { error: 'The distance is a number of kilometres above 0, up to 1,000,000 (100 m = 0.1 km).' };
  const loss = num(lossText);
  if (!Number.isFinite(loss) || loss < 0 || loss > lim.maxLoss) return { error: `Other losses are a number of dB from 0 to ${lim.maxLoss}.` };
  const sens = num(sensText);
  if (!Number.isFinite(sens) || sens < lim.minSens || sens > lim.maxSens) return { error: `Receiver sensitivity is a number of dBm from ${lim.minSens} to ${lim.maxSens}, such as −85.`.replace(/-1/g, '−1') };
  if (freeSpaceLoss(d, f) < 0) return { error: 'The receiver is too close for the far-field formula: the distance must be more than a wavelength ÷ 4π.' };
  return { values: { pt, gt, gr, f, d, loss, sens } };
}

export function solveLinkBudget(input: LinkBudgetInput): LinkBudgetResult {
  const { pt, gt, gr, f, d, loss, sens } = input;
  const F = fmtLinkBudget;
  const D = fmtDb;
  const lambda = LIGHT_SPEED / (f * 1e6);
  const fspl = freeSpaceLoss(d, f);
  const eirp = pt + gt;
  const pr = pt + gt + gr - fspl - loss;
  const prWatts = Math.pow(10, pr / 10) / 1000;
  const margin = pr - sens;
  const closes = margin >= 0;
  const maxRange = d * Math.pow(10, margin / 20);
  const stages = [
    { label: 'Pt', level: pt, change: pt },
    { label: '+Gt', level: eirp, change: gt },
    { label: '−FSPL', level: eirp - fspl, change: -fspl },
    { label: '+Gr', level: eirp - fspl + gr, change: gr },
    { label: '−L', level: pr, change: -loss },
  ];
  const sgn = (v: number) => (v < 0 ? `− ${F(-v)}` : `+ ${F(v)}`);
  const range = (km: number) => (km < 1 ? `${F(km * 1000)} m` : `${F(km)} km`);
  const answer =
    `Free-space path loss at ${F(f)} MHz over ${range(d)} is ${D(fspl)} dB (λ = ${F(lambda)} m). ` +
    `Received power Pr = ${F(pt)} ${sgn(gt)} ${sgn(gr)} − ${D(fspl)} − ${F(loss)} = ${D(pr)} dBm (${fmtWatts(prWatts)}). ` +
    (closes
      ? `That is above the sensitivity ${F(sens)} dBm with a fade margin of ${D(margin)} dB, so the link closes; with no margin left it would reach ${range(maxRange)}.`
      : `That is ${D(-margin)} dB below the sensitivity ${F(sens)} dBm, so the link fails; it would close only up to ${range(maxRange)}.`);
  return { input, lambda, fspl, eirp, pr, prWatts, margin, closes, maxRange, stages, answer };
}
