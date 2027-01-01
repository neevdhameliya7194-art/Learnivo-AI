/**
 * n-channel enhancement MOSFET with a drain resistor (common-source stage): the operating point,
 * its region and the small-signal values. Square-law (SPICE level 1) model with k = μnCox(W/L):
 * - cutoff:     VGS ≤ Vt, ID = 0;
 * - triode:     VDS < VGS − Vt, ID = k[(VGS − Vt)VDS − VDS²/2](1 + λVDS);
 * - saturation: VDS ≥ VGS − Vt, ID = ½k(VGS − Vt)²(1 + λVDS).
 * Both regions carry (1 + λVDS), so ID(VDS) is continuous and rising and the load line
 * VDS = VDD − ID·RD meets it exactly once; that point is found by bisection. Small signal in
 * saturation: gm = 2ID/Vov, ro = 1/(λID), gain −gm(RD ∥ ro). Deterministic, no AI.
 */

export const MOSFET_LIMITS = { maxV: 50, maxK: 100, maxLambda: 0.2, maxR: 1000 } as const;

export type MosRegion = 'cutoff' | 'triode' | 'saturation';

export interface MosInput {
  /** Threshold voltage Vt (V). */
  vt: number;
  /** Process transconductance k = μnCox·W/L (mA/V²). */
  k: number;
  /** Channel-length modulation λ (1/V); 0 for an ideal flat saturation. */
  lambda: number;
  /** Supply (V). */
  vdd: number;
  /** Drain resistor (kΩ). */
  rd: number;
  /** Gate–source voltage (V). */
  vgs: number;
}

export interface MosResult {
  input: MosInput;
  region: MosRegion;
  /** Overdrive VGS − Vt (V), 0 in cutoff. */
  vov: number;
  /** Drain current (mA). */
  id: number;
  /** Drain–source voltage (V). */
  vds: number;
  /** Transconductance (mA/V = mS), saturation only. */
  gm: number | null;
  /** Output resistance (kΩ), saturation with λ > 0 only. */
  ro: number | null;
  /** Small-signal voltage gain −gm(RD ∥ ro), saturation only. */
  gain: number | null;
  /** Channel resistance VDS/ID in triode (kΩ). */
  rds: number | null;
  answer: string;
  /** Why it is in this region, in one sentence. */
  why: string;
}

/** 4 significant figures, "−" for negatives. */
export const mosSig = (v: number) => {
  if (Math.abs(v) < 1e-12) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseMosfet(vtText: string, kText: string, lambdaText: string, vddText: string, rdText: string, vgsText: string): { values?: MosInput; error?: string } {
  const vt = num(vtText);
  const k = num(kText);
  const lambda = num(lambdaText || '0');
  const vdd = num(vddText);
  const rd = num(rdText);
  const vgs = num(vgsText);
  const L = MOSFET_LIMITS;
  if (!vtText.trim() || !Number.isFinite(vt) || vt <= 0 || vt > 10) return { error: 'The threshold voltage Vt is a number above 0 and up to 10 V (an enhancement nMOS).' };
  if (!kText.trim() || !Number.isFinite(k) || k <= 0 || k > L.maxK) return { error: `k = μnCox·W/L is a number above 0 and up to ${L.maxK} mA/V².` };
  if (!Number.isFinite(lambda) || lambda < 0 || lambda > L.maxLambda) return { error: `λ is 0 (ideal) up to ${L.maxLambda} per volt.` };
  if (!vddText.trim() || !Number.isFinite(vdd) || vdd <= 0 || vdd > L.maxV) return { error: `The supply VDD is a number above 0 and up to ${L.maxV} V.` };
  if (!rdText.trim() || !Number.isFinite(rd) || rd <= 0 || rd > L.maxR) return { error: `The drain resistor RD is a number above 0 and up to ${L.maxR} kΩ.` };
  if (!vgsText.trim() || !Number.isFinite(vgs) || vgs < 0 || vgs > L.maxV) return { error: `VGS is a number from 0 to ${L.maxV} V.` };
  return { values: { vt, k, lambda, vdd, rd, vgs } };
}

/** Drain current (mA) of the device at the given VGS and VDS (V), level-1 model. */
export function mosCurrent(vt: number, k: number, lambda: number, vgs: number, vds: number): number {
  const vov = vgs - vt;
  if (vov <= 0 || vds <= 0) return 0;
  const clm = 1 + lambda * vds;
  if (vds < vov) return k * (vov * vds - (vds * vds) / 2) * clm;
  return 0.5 * k * vov * vov * clm;
}

export function solveMosfet(input: MosInput): MosResult {
  const { vt, k, lambda, vdd, rd, vgs } = input;
  const vov = Math.max(0, vgs - vt);
  if (vov === 0) {
    return {
      input,
      region: 'cutoff',
      vov: 0,
      id: 0,
      vds: vdd,
      gm: null,
      ro: null,
      gain: null,
      rds: null,
      answer: `Cutoff: VGS = ${mosSig(vgs)} V is not above Vt = ${mosSig(vt)} V, so ID = 0 and VDS = VDD = ${mosSig(vdd)} V.`,
      why: `No channel forms because VGS ≤ Vt.`,
    };
  }
  // g(V) = V + RD·ID(V) − VDD rises with V; g(0) < 0 ≤ g(VDD).
  let lo = 0;
  let hi = vdd;
  for (let n = 0; n < 200; n++) {
    const mid = (lo + hi) / 2;
    if (mid + rd * mosCurrent(vt, k, lambda, vgs, mid) - vdd < 0) lo = mid;
    else hi = mid;
  }
  const vds = (lo + hi) / 2;
  const id = (vdd - vds) / rd;
  const sat = vds >= vov - 1e-12;
  if (sat) {
    const gm = (2 * id) / vov;
    const ro = lambda > 0 ? 1 / (lambda * id) : null;
    const load = ro === null ? rd : (rd * ro) / (rd + ro);
    const gain = -gm * load;
    return {
      input,
      region: 'saturation',
      vov,
      id,
      vds,
      gm,
      ro,
      gain,
      rds: null,
      answer: `Saturation: ID = ${mosSig(id)} mA and VDS = ${mosSig(vds)} V, which is at least VGS − Vt = ${mosSig(vov)} V. gm = ${mosSig(gm)} mS and the gain is ${mosSig(gain)}.`,
      why: `VDS = ${mosSig(vds)} V ≥ Vov = ${mosSig(vov)} V, so the channel is pinched off at the drain end.`,
    };
  }
  return {
    input,
    region: 'triode',
    vov,
    id,
    vds,
    gm: null,
    ro: null,
    gain: null,
    rds: vds / id,
    answer: `Triode: ID = ${mosSig(id)} mA and VDS = ${mosSig(vds)} V, below VGS − Vt = ${mosSig(vov)} V, so the MOSFET acts as a ${mosSig(vds / id)} kΩ resistor (a closed switch), not an amplifier.`,
    why: `Assuming saturation would need VDS ≥ ${mosSig(vov)} V, but the drop across RD leaves only ${mosSig(vds)} V.`,
  };
}
