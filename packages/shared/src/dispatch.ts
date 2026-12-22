/**
 * Economic load dispatch: sharing a demand among generators with quadratic fuel costs so that the
 * total cost is least. Every unit inside its limits runs at the same incremental cost λ; units that
 * would pass a limit are held there. Line losses are left out. Deterministic, no AI.
 */

export const DISPATCH_LIMITS = { maxUnits: 5, maxPower: 100000 } as const;

export interface DispatchUnit {
  /** Fuel cost a + b·P + c·P² in ₹/h, with P in MW. */
  a: number;
  b: number;
  c: number;
  min: number;
  max: number;
}

export interface DispatchInput {
  units: DispatchUnit[];
  demand: number;
}

export interface DispatchShare {
  p: number;
  cost: number;
  /** b + 2cP at this output. */
  incremental: number;
  at: 'min' | 'max' | null;
}

export interface DispatchResult {
  input: DispatchInput;
  /** Common incremental cost, or null when every unit stands at a limit. */
  lambda: number | null;
  shares: DispatchShare[];
  cost: number;
  /** The answer before any limit is applied. */
  free: { lambda: number; p: number[] };
  /** Cost when each unit gives the same share of its range instead. */
  proportional: number;
  lines: string[];
  answer: string;
}

export const showDispatch = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toPrecision(4))).replace('-', '−');
/** Powers and costs keep more digits, so that the shares visibly add up. */
export const showDispatchFine = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toFixed(1))).replace('-', '−');

export function parseDispatch(units: string, demand: string): { values?: DispatchInput; error?: string } {
  const L = DISPATCH_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN);
  const lines = units.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > L.maxUnits) return { error: `Type 2 to ${L.maxUnits} units, one on each line: a, b, c, least MW, most MW.` };
  const list: DispatchUnit[] = [];
  for (const [i, line] of lines.entries()) {
    const v = line.split(/[\s,]+/).map(num);
    if (v.length !== 5 || v.some(Number.isNaN)) return { error: `Unit ${i + 1} needs five numbers: a, b, c, least MW, most MW, like 500 5.3 0.004 200 450.` };
    const [a, b, c, min, max] = v as [number, number, number, number, number];
    if (!(c > 0)) return { error: `Unit ${i + 1} needs c above 0, so that its incremental cost rises with output.` };
    if (!(max > min && max <= L.maxPower)) return { error: `The most MW of unit ${i + 1} must be above its least MW, and at most ${L.maxPower}.` };
    list.push({ a, b, c, min, max });
  }
  const D = num(demand.trim());
  const [lo, hi] = [list.reduce((s, u) => s + u.min, 0), list.reduce((s, u) => s + u.max, 0)];
  if (!(D >= lo && D <= hi)) return { error: `The demand must be from ${showDispatchFine(lo)} to ${showDispatchFine(hi)} MW, the least and the most these units can give together.` };
  return { values: { units: list, demand: D } };
}

export function dispatchCost(u: DispatchUnit, p: number): number {
  return u.a + u.b * p + u.c * p * p;
}

/** λ that makes the units in the list give `power` together, limits ignored. */
function common(units: readonly DispatchUnit[], power: number): number {
  return (power + units.reduce((s, u) => s + u.b / (2 * u.c), 0)) / units.reduce((s, u) => s + 1 / (2 * u.c), 0);
}

export function solveDispatch(input: DispatchInput): DispatchResult {
  const { units, demand } = input;
  const want = (u: DispatchUnit, l: number) => (l - u.b) / (2 * u.c);
  const clip = (u: DispatchUnit, l: number) => Math.min(u.max, Math.max(u.min, want(u, l)));
  // The total output rises steadily with λ, so halving the interval finds the λ that meets the demand.
  let lo = Math.min(...units.map((u) => u.b + 2 * u.c * u.min));
  let hi = Math.max(...units.map((u) => u.b + 2 * u.c * u.max));
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (units.reduce((s, u) => s + clip(u, mid), 0) < demand) lo = mid;
    else hi = mid;
  }
  const near = (x: number, y: number) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(y));
  const at = units.map((u) => (near(clip(u, hi), u.min) ? ('min' as const) : near(clip(u, hi), u.max) ? ('max' as const) : null));
  const inside = units.filter((_, i) => at[i] === null);
  const held = units.reduce((s, u, i) => s + (at[i] ? u[at[i]!] : 0), 0);
  const lambda = inside.length ? common(inside, demand - held) : null;
  const shares = units.map((u, i): DispatchShare => {
    const p = at[i] ? u[at[i]!] : want(u, lambda!);
    return { p, cost: dispatchCost(u, p), incremental: u.b + 2 * u.c * p, at: at[i]! };
  });
  const cost = shares.reduce((s, x) => s + x.cost, 0);
  const freeLambda = common(units, demand);
  const free = { lambda: freeLambda, p: units.map((u) => want(u, freeLambda)) };
  const [least, most] = [units.reduce((s, u) => s + u.min, 0), units.reduce((s, u) => s + u.max, 0)];
  const share = (demand - least) / (most - least);
  const proportional = units.reduce((s, u) => s + dispatchCost(u, u.min + share * (u.max - u.min)), 0);
  const [s, F] = [showDispatch, showDispatchFine];
  const outside = free.p.map((p, i) => (p < units[i]!.min - 1e-6 || p > units[i]!.max + 1e-6 ? i : -1)).filter((i) => i >= 0);
  const list = shares.map((x) => F(x.p)).join(' + ');
  return {
    input,
    lambda,
    shares,
    cost,
    free,
    proportional,
    lines: [
      `Incremental costs in ₹/MWh: ${units.map((u, i) => `λ${i + 1} = ${s(u.b)} + ${s(2 * u.c)}·P${i + 1}`).join(', ')}.`,
      `Without limits, λ = (D + Σ b/2c) / Σ 1/2c = ${s(demand + units.reduce((t, u) => t + u.b / (2 * u.c), 0))} / ${s(units.reduce((t, u) => t + 1 / (2 * u.c), 0))} = ${s(freeLambda)}, giving ${free.p.map(F).join(', ')} MW.`,
      outside.length
        ? `That breaks a limit of unit${outside.length === 1 ? '' : 's'} ${outside.map((i) => i + 1).join(' and ')}. ${shares.map((x, i) => (x.at ? `Unit ${i + 1} is held at its ${x.at === 'max' ? 'most' : 'least'}, ${F(x.p)} MW` : '')).filter(Boolean).join('. ')}.${lambda === null ? ' No unit is left free to move.' : ` The others share the remaining ${F(demand - held)} MW at λ = ${s(lambda)}.`}`
        : 'Every unit is within its limits, so this is the answer.',
      `Check: ${list} = ${F(demand)} MW. Total cost ${shares.map((x) => F(x.cost)).join(' + ')} = ₹${F(cost)} an hour.`,
      `Loading every unit to the same share of its range instead costs ₹${F(proportional)} an hour, ₹${F(proportional - cost)} more.`,
    ],
    answer: `Share ${F(demand)} MW as ${shares.map((x) => F(x.p)).join(', ')} MW${lambda === null ? ', with every unit at a limit' : `, at λ = ${s(lambda)} ₹/MWh`}. It costs ₹${F(cost)} an hour.`,
  };
}
