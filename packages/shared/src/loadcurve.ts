/**
 * Daily load curve of a power station and the factors read from it:
 *   energy = Σ hours × load, average load = energy / 24
 *   load factor = average / maximum demand
 *   demand factor = maximum demand / connected load
 *   plant capacity factor = average / plant capacity (= load factor × utilisation factor)
 * plus the load-duration curve (the same blocks sorted from the highest load down).
 * Deterministic, no AI.
 */

export const LOADCURVE_LIMITS = { maxBlocks: 12, maxLoad: 1000000 } as const;

export interface LoadBlock {
  hours: number;
  /** Load in kW, steady for the whole block. */
  load: number;
}

export interface LoadCurveInput {
  /** Blocks in time order from midnight; the hours add up to 24. */
  blocks: LoadBlock[];
  /** Sum of the ratings of everything connected, in kW. */
  connected: number;
  /** Installed plant capacity in kW. */
  capacity: number;
}

export interface LoadDurationRow {
  load: number;
  /** Hours at exactly this load. */
  hours: number;
  /** Hours at this load or more. */
  atOrAbove: number;
}

export interface LoadCurveResult {
  input: LoadCurveInput;
  /** kWh in the day. */
  energy: number;
  average: number;
  maximum: number;
  /** Hours spent at the maximum demand. */
  peakHours: number;
  loadFactor: number;
  demandFactor: number;
  capacityFactor: number;
  utilisation: number;
  reserve: number;
  duration: LoadDurationRow[];
  steps: string[];
  answer: string;
}

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');
const percent = (v: number) => `${show(100 * v)}%`;
const AMOUNT = /^(\d+\.?\d*|\.\d+)$/;

export function parseLoadCurve(blocks: string, connected: string, capacity: string): { values?: LoadCurveInput; error?: string } {
  const parts = blocks.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the load blocks in time order as hours x kW, such as 6x20, 4x50, 14x80.' };
  if (parts.length > LOADCURVE_LIMITS.maxBlocks) return { error: `Use at most ${LOADCURVE_LIMITS.maxBlocks} blocks; you typed ${parts.length}.` };
  const out: LoadBlock[] = [];
  for (const p of parts) {
    const m = p.replace(/,/g, '').split(/\s*[x×@:*]\s*/i);
    if (m.length !== 2 || !AMOUNT.test(m[0]!) || !AMOUNT.test(m[1]!)) return { error: `“${p.slice(0, 14)}” is not a block. Write hours x kW, such as 6x20.` };
    const hours = Number(m[0]);
    const load = Number(m[1]);
    if (hours <= 0) return { error: 'Every block must last more than 0 hours.' };
    if (load > LOADCURVE_LIMITS.maxLoad) return { error: `Keep every load at ${LOADCURVE_LIMITS.maxLoad} kW or less.` };
    out.push({ hours, load });
  }
  const total = out.reduce((t, b) => t + b.hours, 0);
  if (Math.abs(total - 24) > 1e-9) return { error: `The hours must add up to 24 for one day; yours add up to ${show(total)}.` };
  const maximum = Math.max(...out.map((b) => b.load));
  if (maximum <= 0) return { error: 'At least one block needs a load above 0 kW.' };
  const ct = connected.trim().replace(/,/g, '');
  if (!AMOUNT.test(ct)) return { error: 'Type the connected load in kW as a number, such as 150.' };
  if (Number(ct) < maximum) return { error: `The connected load cannot be less than the maximum demand of ${show(maximum)} kW.` };
  const pt = capacity.trim().replace(/,/g, '');
  if (!AMOUNT.test(pt)) return { error: 'Type the plant capacity in kW as a number, such as 125.' };
  if (Number(pt) < maximum) return { error: `The plant capacity cannot be less than the maximum demand of ${show(maximum)} kW.` };
  if (Number(ct) > 1e9 || Number(pt) > 1e9) return { error: 'Keep the connected load and the plant capacity at 1000000000 kW or less.' };
  return { values: { blocks: out, connected: Number(ct), capacity: Number(pt) } };
}

export function solveLoadCurve(input: LoadCurveInput): LoadCurveResult {
  const { blocks, connected, capacity } = input;
  const energy = blocks.reduce((t, b) => t + b.hours * b.load, 0);
  const average = energy / 24;
  const maximum = Math.max(...blocks.map((b) => b.load));
  const loadFactor = average / maximum;
  const demandFactor = maximum / connected;
  const capacityFactor = average / capacity;
  const utilisation = maximum / capacity;
  const reserve = capacity - maximum;

  const levels = [...new Set(blocks.map((b) => b.load))].sort((a, b) => b - a);
  const duration: LoadDurationRow[] = [];
  let running = 0;
  for (const load of levels) {
    const hours = blocks.filter((b) => b.load === load).reduce((t, b) => t + b.hours, 0);
    running += hours;
    duration.push({ load, hours, atOrAbove: running });
  }
  const peakHours = duration[0]!.hours;

  const steps = [
    `Energy = ${blocks.map((b) => `${show(b.hours)} × ${show(b.load)}`).join(' + ')} = ${show(energy)} kWh`,
    `Average load = energy / 24 h = ${show(energy)} / 24 = ${show(average)} kW`,
    `Maximum demand = ${show(maximum)} kW, held for ${show(peakHours)} h`,
    `Load factor = average / maximum = ${show(average)} / ${show(maximum)} = ${show(loadFactor)} (${percent(loadFactor)})`,
    `Demand factor = maximum demand / connected load = ${show(maximum)} / ${show(connected)} = ${show(demandFactor)}`,
    `Plant capacity factor = average / capacity = ${show(average)} / ${show(capacity)} = ${show(capacityFactor)} (${percent(capacityFactor)})`,
    `Utilisation factor = maximum / capacity = ${show(maximum)} / ${show(capacity)} = ${show(utilisation)}, leaving a reserve of ${show(reserve)} kW`,
  ];
  const answer = `The station supplies ${show(energy)} kWh in the day: an average of ${show(average)} kW against a maximum demand of ${show(maximum)} kW, so the load factor is ${percent(loadFactor)}. The demand factor is ${show(demandFactor)}, the plant capacity factor is ${percent(capacityFactor)} and the reserve is ${show(reserve)} kW.`;
  return { input, energy, average, maximum, peakHours, loadFactor, demandFactor, capacityFactor, utilisation, reserve, duration, steps, answer };
}
