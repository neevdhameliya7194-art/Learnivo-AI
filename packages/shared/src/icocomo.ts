/**
 * Intermediate COCOMO (Boehm, 1981): nominal effort a·KLOC^b for organic, semi-detached or
 * embedded projects, multiplied by the effort adjustment factor (EAF), the product of the
 * 15 cost-driver multipliers; then development time c·E^d, average staff and productivity.
 * Deterministic, no AI.
 */
import type { CocomoMode } from './swmetrics';

export type IcRating = 'VL' | 'L' | 'N' | 'H' | 'VH' | 'XH';
export const IC_RATINGS: { id: IcRating; name: string }[] = [
  { id: 'VL', name: 'Very low' },
  { id: 'L', name: 'Low' },
  { id: 'N', name: 'Nominal' },
  { id: 'H', name: 'High' },
  { id: 'VH', name: 'Very high' },
  { id: 'XH', name: 'Extra high' },
];

export type IcDriverId = 'RELY' | 'DATA' | 'CPLX' | 'TIME' | 'STOR' | 'VIRT' | 'TURN' | 'ACAP' | 'AEXP' | 'PCAP' | 'VEXP' | 'LEXP' | 'MODP' | 'TOOL' | 'SCED';

/** Multipliers in the order VL, L, N, H, VH, XH; null where the rating is not defined. */
export const IC_DRIVERS: { id: IcDriverId; name: string; group: 'Product' | 'Computer' | 'Personnel' | 'Project'; m: (number | null)[] }[] = [
  { id: 'RELY', name: 'Required reliability', group: 'Product', m: [0.75, 0.88, 1, 1.15, 1.4, null] },
  { id: 'DATA', name: 'Database size', group: 'Product', m: [null, 0.94, 1, 1.08, 1.16, null] },
  { id: 'CPLX', name: 'Product complexity', group: 'Product', m: [0.7, 0.85, 1, 1.15, 1.3, 1.65] },
  { id: 'TIME', name: 'Execution time constraint', group: 'Computer', m: [null, null, 1, 1.11, 1.3, 1.66] },
  { id: 'STOR', name: 'Main storage constraint', group: 'Computer', m: [null, null, 1, 1.06, 1.21, 1.56] },
  { id: 'VIRT', name: 'Virtual machine volatility', group: 'Computer', m: [null, 0.87, 1, 1.15, 1.3, null] },
  { id: 'TURN', name: 'Computer turnaround time', group: 'Computer', m: [null, 0.87, 1, 1.07, 1.15, null] },
  { id: 'ACAP', name: 'Analyst capability', group: 'Personnel', m: [1.46, 1.19, 1, 0.86, 0.71, null] },
  { id: 'AEXP', name: 'Applications experience', group: 'Personnel', m: [1.29, 1.13, 1, 0.91, 0.82, null] },
  { id: 'PCAP', name: 'Programmer capability', group: 'Personnel', m: [1.42, 1.17, 1, 0.86, 0.7, null] },
  { id: 'VEXP', name: 'Virtual machine experience', group: 'Personnel', m: [1.21, 1.1, 1, 0.9, null, null] },
  { id: 'LEXP', name: 'Language experience', group: 'Personnel', m: [1.14, 1.07, 1, 0.95, null, null] },
  { id: 'MODP', name: 'Modern programming practices', group: 'Project', m: [1.24, 1.1, 1, 0.91, 0.82, null] },
  { id: 'TOOL', name: 'Use of software tools', group: 'Project', m: [1.24, 1.1, 1, 0.91, 0.83, null] },
  { id: 'SCED', name: 'Required development schedule', group: 'Project', m: [1.23, 1.08, 1, 1.04, 1.1, null] },
];

/** Intermediate COCOMO coefficients (a differs from basic COCOMO; c and d are the same). */
export const IC_MODES: { id: CocomoMode; name: string; a: number; b: number; c: number; d: number }[] = [
  { id: 'organic', name: 'Organic', a: 3.2, b: 1.05, c: 2.5, d: 0.38 },
  { id: 'semidetached', name: 'Semi-detached', a: 3.0, b: 1.12, c: 2.5, d: 0.35 },
  { id: 'embedded', name: 'Embedded', a: 2.8, b: 1.2, c: 2.5, d: 0.32 },
];

export const icMultiplier = (id: IcDriverId, rating: IcRating): number | null => IC_DRIVERS.find((d) => d.id === id)!.m[IC_RATINGS.findIndex((r) => r.id === rating)] ?? null;

export interface IcInput {
  kloc: number;
  mode: CocomoMode;
  ratings: Record<IcDriverId, IcRating>;
}

export interface IcResult {
  input: IcInput;
  nominal: number;
  eaf: number;
  effort: number;
  tdev: number;
  staff: number;
  productivity: number;
  /** Drivers that are not nominal, with their multipliers. */
  changed: { id: IcDriverId; name: string; rating: IcRating; m: number }[];
  answer: string;
  lines: string[];
}

export const showIc = (x: number): string => (Number.isFinite(x) ? String(Number(x.toPrecision(4))) : '—');

export const IC_NOMINAL = Object.fromEntries(IC_DRIVERS.map((d) => [d.id, 'N'])) as Record<IcDriverId, IcRating>;

export function parseICocomo(klocText: string, mode: CocomoMode, ratings: Record<IcDriverId, IcRating>): { values?: IcInput; error?: string } {
  const t = klocText.trim().replace(/,/g, '');
  if (t === '') return { error: 'Type the size in KLOC (thousands of lines of code).' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `"${klocText.trim()}" is not a number (the size in KLOC).` };
  const kloc = Number(t);
  if (kloc <= 0) return { error: 'The size must be more than 0 KLOC.' };
  if (kloc > 10000) return { error: 'Use a size of at most 10,000 KLOC.' };
  for (const d of IC_DRIVERS) {
    const r = ratings[d.id];
    if (!r || icMultiplier(d.id, r) === null) return { error: `${d.id} (${d.name.toLowerCase()}) has no ${IC_RATINGS.find((x) => x.id === r)?.name.toLowerCase() ?? 'such'} rating in the table.` };
  }
  return { values: { kloc, mode, ratings: { ...ratings } } };
}

export function solveICocomo(input: IcInput): IcResult {
  const { kloc, mode, ratings } = input;
  const md = IC_MODES.find((m) => m.id === mode)!;
  const s = showIc;
  const nominal = md.a * kloc ** md.b;
  const changed = IC_DRIVERS.filter((d) => ratings[d.id] !== 'N').map((d) => ({ id: d.id, name: d.name, rating: ratings[d.id], m: icMultiplier(d.id, ratings[d.id])! }));
  const eaf = changed.reduce((p, d) => p * d.m, 1);
  const effort = nominal * eaf;
  const tdev = md.c * effort ** md.d;
  const staff = effort / tdev;
  const productivity = (kloc * 1000) / effort;
  const lines = [
    `Nominal effort (${md.name.toLowerCase()}): E_nom = ${md.a} × ${s(kloc)}^${md.b} = ${s(nominal)} person-months`,
    changed.length ? `EAF = ${changed.map((d) => `${d.id} ${d.rating} ${d.m}`).join(' × ')} = ${s(eaf)}` : 'EAF = 1: every cost driver is nominal.',
    `Effort: E = E_nom × EAF = ${s(nominal)} × ${s(eaf)} = ${s(effort)} person-months`,
    `Development time: D = ${md.c} × E^${md.d} = ${md.c} × ${s(effort)}^${md.d} = ${s(tdev)} months`,
    `Average staff: E/D = ${s(effort)}/${s(tdev)} = ${s(staff)} people; productivity ${s(kloc * 1000)} lines/${s(effort)} PM = ${s(productivity)} lines per person-month`,
  ];
  return { input, nominal, eaf, effort, tdev, staff, productivity, changed, answer: `Effort ${s(effort)} person-months over ${s(tdev)} months (EAF ${s(eaf)})`, lines };
}
