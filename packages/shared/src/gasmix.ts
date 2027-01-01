/**
 * Ideal-gas mixtures. From the amount of each gas (kg or kmol):
 *   N_i = m_i / M_i, y_i = N_i / N, mf_i = m_i / m
 *   apparent molar mass M = m / N = Σ y_i M_i, gas constant R = Rᵤ / M
 *   Dalton: P_i = y_i P (each gas alone in the whole volume); Amagat: V_i = y_i V (each gas alone at P)
 *   V = N Rᵤ T / P, cp = Σ mf_i cp_i, cv = cp − R, k = cp / cv
 * Specific heats are ideal-gas values near 300 K (as in standard thermodynamics tables). Deterministic, no AI.
 */

export const GASMIX_RU = 8.314;

export const GASMIX_LIMITS = { maxGases: 6, maxAmount: 1000, minP: 1, maxP: 100000, minT: 50, maxT: 3000 } as const;

export interface GasInfo {
  id: string;
  label: string;
  /** Molar mass, kg/kmol. */
  m: number;
  /** cp near 300 K, kJ/(kg·K). */
  cp: number;
}

export const GASMIX_GASES: readonly GasInfo[] = [
  { id: 'N2', label: 'N₂', m: 28.013, cp: 1.039 },
  { id: 'O2', label: 'O₂', m: 31.999, cp: 0.918 },
  { id: 'CO2', label: 'CO₂', m: 44.01, cp: 0.846 },
  { id: 'H2O', label: 'H₂O', m: 18.015, cp: 1.8723 },
  { id: 'Ar', label: 'Ar', m: 39.948, cp: 0.5203 },
  { id: 'CO', label: 'CO', m: 28.011, cp: 1.04 },
  { id: 'CH4', label: 'CH₄', m: 16.043, cp: 2.2537 },
  { id: 'H2', label: 'H₂', m: 2.016, cp: 14.307 },
  { id: 'He', label: 'He', m: 4.003, cp: 5.1926 },
];

export type GasBasis = 'mass' | 'mole';

export interface GasMixInput {
  basis: GasBasis;
  parts: { id: string; amount: number }[];
  /** kPa */
  p: number;
  /** K */
  t: number;
}

export interface GasMixRow {
  id: string;
  label: string;
  mass: number;
  moles: number;
  y: number;
  mf: number;
  partialP: number;
  partialV: number;
}

export interface GasMixResult {
  input: GasMixInput;
  rows: GasMixRow[];
  mass: number;
  moles: number;
  molar: number;
  r: number;
  v: number;
  cp: number;
  cv: number;
  k: number;
  answer: string;
}

export function gasMixShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const find = (name: string) => GASMIX_GASES.find((g) => g.id.toLowerCase() === name.toLowerCase());

export function parseGasMix(basis: string, partsText: string, pText: string, tText: string): { values?: GasMixInput; error?: string } {
  if (basis !== 'mass' && basis !== 'mole') return { error: 'Choose amounts in kg or in kmol.' };
  const items = partsText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!items.length) return { error: 'Type each gas and its amount, such as N2 0.7, O2 0.3.' };
  if (items.length > GASMIX_LIMITS.maxGases) return { error: `Use at most ${GASMIX_LIMITS.maxGases} gases.` };
  const parts: { id: string; amount: number }[] = [];
  for (const it of items) {
    const m = it.match(/^([A-Za-z][A-Za-z0-9]*)\s*(?:[:=]\s*|\s+)(\S+)$/);
    if (!m) return { error: `"${it}" should be a gas and an amount, such as CO2 0.1.` };
    const g = find(m[1]!);
    if (!g) return { error: `"${m[1]}" is not in the list. Use ${GASMIX_GASES.map((x) => x.id).join(', ')}.` };
    if (parts.some((p) => p.id === g.id)) return { error: `${g.id} is listed twice.` };
    const amount = Number(m[2]);
    if (!Number.isFinite(amount) || amount <= 0 || amount > GASMIX_LIMITS.maxAmount) return { error: `The amount of ${g.id} must be more than 0 and at most ${GASMIX_LIMITS.maxAmount}.` };
    parts.push({ id: g.id, amount });
  }
  const p = Number(pText.trim());
  if (!pText.trim() || !Number.isFinite(p) || p < GASMIX_LIMITS.minP || p > GASMIX_LIMITS.maxP) return { error: `The pressure is from ${GASMIX_LIMITS.minP} to ${GASMIX_LIMITS.maxP} kPa.` };
  const t = Number(tText.trim());
  if (!tText.trim() || !Number.isFinite(t) || t < GASMIX_LIMITS.minT || t > GASMIX_LIMITS.maxT) return { error: `The temperature is from ${GASMIX_LIMITS.minT} to ${GASMIX_LIMITS.maxT} K.` };
  return { values: { basis, parts, p, t } };
}

export function solveGasMix(input: GasMixInput): GasMixResult {
  const base = input.parts.map((p) => {
    const g = find(p.id)!;
    const mass = input.basis === 'mass' ? p.amount : p.amount * g.m;
    const moles = input.basis === 'mole' ? p.amount : p.amount / g.m;
    return { g, mass, moles };
  });
  const mass = base.reduce((s, x) => s + x.mass, 0);
  const moles = base.reduce((s, x) => s + x.moles, 0);
  const molar = mass / moles;
  const r = GASMIX_RU / molar;
  const v = (moles * GASMIX_RU * input.t) / input.p;
  const rows: GasMixRow[] = base.map((x) => {
    const y = x.moles / moles;
    return { id: x.g.id, label: x.g.label, mass: x.mass, moles: x.moles, y, mf: x.mass / mass, partialP: y * input.p, partialV: y * v };
  });
  const cp = base.reduce((s, x) => s + (x.mass / mass) * x.g.cp, 0);
  const cv = cp - r;
  const k = cp / cv;
  const answer = `M = ${gasMixShow(molar)} kg/kmol and R = ${gasMixShow(r)} kJ/(kg·K) for ${gasMixShow(mass)} kg (${gasMixShow(moles)} kmol). At ${gasMixShow(input.p)} kPa and ${gasMixShow(input.t)} K it fills ${gasMixShow(v)} m³; cp = ${gasMixShow(cp)}, cv = ${gasMixShow(cv)} kJ/(kg·K), k = ${gasMixShow(k)}.`;
  return { input, rows, mass, moles, molar, r, v, cp, cv, k, answer };
}
