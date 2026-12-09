/**
 * Reliability and availability of a repairable system: availability from MTBF and MTTR,
 * expected downtime in a year, failure rate, reliability over a mission time (constant
 * failure rate), and identical units in series or in parallel. Deterministic, no AI.
 */

export type RelLayout = 'series' | 'parallel';
export const REL_LAYOUTS: { id: RelLayout; name: string }[] = [
  { id: 'series', name: 'Series (all must work)' },
  { id: 'parallel', name: 'Parallel (one is enough)' },
];

export const HOURS_PER_YEAR = 8760;

export interface RelInput {
  /** Mean time between failures, hours. */
  mtbf: number;
  /** Mean time to repair, hours. */
  mttr: number;
  /** Mission time in hours; undefined when not given. */
  mission?: number;
  /** Number of identical units, 1 to 20. */
  units: number;
  layout: RelLayout;
}

export interface RelResult {
  input: RelInput;
  /** One unit, 0 to 1. */
  availability: number;
  /** Per hour. */
  rate: number;
  /** One unit over the mission time. */
  reliability?: number;
  systemAvailability: number;
  systemReliability?: number;
  /** Hours a year for the whole system. */
  downtime: number;
  answer: string;
  lines: { id: 'avail' | 'down' | 'rate' | 'mission' | 'system' | 'sysdown' | 'sysmission'; text: string }[];
}

/** Four significant figures. */
export const showRel = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  if (Math.abs(x) < 1e-4) {
    const e = Math.floor(Math.log10(Math.abs(x)));
    return `${Number((x / 10 ** e).toPrecision(4))} × 10^${e}`.replace(/-/g, '−');
  }
  return String(Number(x.toPrecision(4)));
};

/**
 * A probability as a percentage with enough decimals to show what is missing from 100%,
 * so 0.999902 reads 99.9902% and not 100%.
 */
export const showPercent = (p: number): string => {
  const missing = (1 - p) * 100;
  if (missing <= 0) return '100%';
  if (p <= 0) return '0%';
  if (missing < 1e-6) return 'more than 99.999999%';
  const decimals = Math.min(8, Math.max(2, Math.ceil(-Math.log10(missing)) + 1));
  return `${Number((p * 100).toFixed(decimals))}%`;
};

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseRel(mtbfText: string, mttrText: string, missionText: string, unitsText: string, layout: RelLayout): { values?: RelInput; error?: string } {
  const fields: [string, string][] = [
    [mtbfText, 'MTBF'],
    [mttrText, 'MTTR'],
  ];
  const v: number[] = [];
  for (const [text, name] of fields) {
    if (text.trim() === '') return { error: `Type the ${name} in hours.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `${name}: "${text.trim()}" is not a positive number.` };
    if (x <= 0) return { error: `${name} must be more than 0 hours.` };
    if (x > 1e9) return { error: `${name} is too large: use 1,000,000,000 hours or less.` };
    v.push(x);
  }
  let mission: number | undefined;
  if (missionText.trim() !== '') {
    mission = num(missionText);
    if (Number.isNaN(mission)) return { error: `Mission time: "${missionText.trim()}" is not a positive number.` };
    if (mission <= 0) return { error: 'Mission time must be more than 0 hours, or leave it empty.' };
    if (mission > 1e9) return { error: 'Mission time is too large: use 1,000,000,000 hours or less.' };
  }
  const u = unitsText.trim();
  if (u === '') return { error: 'Type the number of units (1 for a single unit).' };
  if (!/^\d+$/.test(u)) return { error: `Number of units: "${u}" is not a whole number.` };
  const units = Number(u);
  if (units < 1 || units > 20) return { error: 'Number of units must be from 1 to 20.' };
  return { values: { mtbf: v[0]!, mttr: v[1]!, mission, units, layout } };
}

export function solveRel(input: RelInput): RelResult {
  const { mtbf, mttr, mission, units, layout } = input;
  const n = showRel;
  const availability = mtbf / (mtbf + mttr);
  const rate = 1 / mtbf;
  const lines: RelResult['lines'] = [
    { id: 'avail', text: `Availability of one unit: A = MTBF/(MTBF + MTTR) = ${n(mtbf)}/(${n(mtbf)} + ${n(mttr)}) = ${showPercent(availability)}` },
    { id: 'down', text: `Expected downtime of one unit: (1 − A) × ${HOURS_PER_YEAR} h = ${n((1 - availability) * HOURS_PER_YEAR)} h a year` },
    { id: 'rate', text: `Failure rate: λ = 1/MTBF = ${n(rate)} failures an hour` },
  ];
  let reliability: number | undefined;
  if (mission !== undefined) {
    reliability = Math.exp(-mission / mtbf);
    lines.push({
      id: 'mission',
      text: `Reliability of one unit over ${n(mission)} h: R = e^(−λt) = e^(−${n(mission / mtbf)}) = ${n(reliability)}, so the chance of at least one failure is ${n((1 - reliability) * 100)}%`,
    });
  }
  let systemAvailability = availability;
  let systemReliability = reliability;
  if (units > 1) {
    if (layout === 'series') {
      systemAvailability = availability ** units;
      lines.push({ id: 'system', text: `${units} units in series, all needed: A(system) = A^${units} = ${showPercent(systemAvailability)}` });
    } else {
      systemAvailability = 1 - (1 - availability) ** units;
      lines.push({ id: 'system', text: `${units} units in parallel, one is enough: A(system) = 1 − (1 − A)^${units} = ${showPercent(systemAvailability)}` });
    }
    lines.push({ id: 'sysdown', text: `Expected downtime of the system: (1 − A(system)) × ${HOURS_PER_YEAR} h = ${n((1 - systemAvailability) * HOURS_PER_YEAR)} h a year` });
    if (reliability !== undefined && mission !== undefined) {
      systemReliability = layout === 'series' ? reliability ** units : 1 - (1 - reliability) ** units;
      lines.push({
        id: 'sysmission',
        text:
          layout === 'series'
            ? `System reliability over ${n(mission)} h: R(system) = R^${units} = ${n(systemReliability)}`
            : `System reliability over ${n(mission)} h with no repair: R(system) = 1 − (1 − R)^${units} = ${n(systemReliability)}`,
      });
    }
  }
  const downtime = (1 - systemAvailability) * HOURS_PER_YEAR;
  return {
    input,
    availability,
    rate,
    reliability,
    systemAvailability,
    systemReliability,
    downtime,
    answer: `${units > 1 ? 'System availability' : 'Availability'} = ${showPercent(systemAvailability)} (about ${n(downtime)} h down a year)`,
    lines,
  };
}
