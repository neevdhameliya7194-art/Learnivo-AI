/**
 * Heat exchanger sizing by the log mean temperature difference (LMTD) method, for parallel
 * flow and counter flow: the temperature difference at each end, the LMTD, the area needed
 * for a given duty and a comparison with the other flow arrangement.
 * Units: °C, kW, W/m²·K, m². Deterministic, no AI.
 */

export type HxFlow = 'parallel' | 'counter';
export const HX_FLOWS: { id: HxFlow; name: string }[] = [
  { id: 'parallel', name: 'Parallel flow' },
  { id: 'counter', name: 'Counter flow' },
];

export interface HxInput {
  flow: HxFlow;
  hotIn: number;
  hotOut: number;
  coldIn: number;
  coldOut: number;
  /** Heat duty, kW. */
  duty: number;
  /** Overall heat transfer coefficient, W/m²·K. */
  u: number;
}

export interface HxResult {
  input: HxInput;
  dt1: number;
  dt2: number;
  lmtd: number;
  /** m² */
  area: number;
  /** The other arrangement with the same four temperatures; undefined when it cannot work. */
  other?: { flow: HxFlow; lmtd: number; area: number };
  answer: string;
  lines: { id: 'dt1' | 'dt2' | 'lmtd' | 'area' | 'other'; text: string }[];
}

/** Four significant figures with a real minus sign. */
export const showHx = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '').replace('−', '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

const ends = (flow: HxFlow, v: { hotIn: number; hotOut: number; coldIn: number; coldOut: number }): [number, number] =>
  flow === 'parallel' ? [v.hotIn - v.coldIn, v.hotOut - v.coldOut] : [v.hotIn - v.coldOut, v.hotOut - v.coldIn];

const logMean = (a: number, b: number) => (Math.abs(a - b) < 1e-9 ? a : (a - b) / Math.log(a / b));

export function parseHx(flow: HxFlow, hotInText: string, hotOutText: string, coldInText: string, coldOutText: string, dutyText: string, uText: string): { values?: HxInput; error?: string } {
  const temps: [string, string][] = [
    [hotInText, 'Hot fluid inlet temperature'],
    [hotOutText, 'Hot fluid outlet temperature'],
    [coldInText, 'Cold fluid inlet temperature'],
    [coldOutText, 'Cold fluid outlet temperature'],
  ];
  const t: number[] = [];
  for (const [text, name] of temps) {
    if (text.trim() === '') return { error: `Type the ${name.charAt(0).toLowerCase() + name.slice(1)}.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `${name}: "${text.trim()}" is not a number.` };
    if (x < -273.15) return { error: `${name} cannot be below absolute zero (−273.15 °C).` };
    if (x > 5000) return { error: `${name} is too large: use 5,000 °C or less.` };
    t.push(x);
  }
  const [hotIn, hotOut, coldIn, coldOut] = t as [number, number, number, number];
  if (hotOut >= hotIn) return { error: 'The hot fluid must cool down: its outlet temperature must be below its inlet temperature.' };
  if (coldOut <= coldIn) return { error: 'The cold fluid must warm up: its outlet temperature must be above its inlet temperature.' };
  if (flow === 'parallel' && coldOut >= hotOut) return { error: 'In parallel flow the cold fluid always leaves cooler than the hot fluid leaves. Lower the cold outlet temperature or switch to counter flow.' };
  if (flow === 'counter' && coldOut >= hotIn) return { error: 'The cold fluid cannot leave hotter than the hot fluid enters.' };
  if (flow === 'counter' && coldIn >= hotOut) return { error: 'The hot fluid cannot leave colder than the cold fluid enters.' };
  const rest: [string, string, string, number][] = [
    [dutyText, 'Heat duty', 'kW', 1e6],
    [uText, 'Overall coefficient U', 'W/m²·K', 1e5],
  ];
  const v: number[] = [];
  for (const [text, name, unit, max] of rest) {
    if (text.trim() === '') return { error: `Type the ${name.charAt(0).toLowerCase() + name.slice(1)}.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `${name}: "${text.trim()}" is not a positive number.` };
    if (x <= 0) return { error: `${name} must be more than 0.` };
    if (x > max) return { error: `${name} is too large: use ${max.toLocaleString('en-US')} ${unit} or less.` };
    v.push(x);
  }
  return { values: { flow, hotIn, hotOut, coldIn, coldOut, duty: v[0]!, u: v[1]! } };
}

export function solveHx(input: HxInput): HxResult {
  const { flow, hotIn, hotOut, coldIn, coldOut, duty, u } = input;
  const n = showHx;
  // A negative temperature being subtracted goes in brackets.
  const m = (x: number) => (x < 0 ? `(${n(x)})` : n(x));
  const [dt1, dt2] = ends(flow, input);
  const lmtd = logMean(dt1, dt2);
  const area = (duty * 1000) / (u * lmtd);
  const lines: HxResult['lines'] = [
    flow === 'parallel'
      ? { id: 'dt1', text: `Inlet end (both fluids enter): ΔT₁ = T(hot in) − T(cold in) = ${n(hotIn)} − ${m(coldIn)} = ${n(dt1)} °C` }
      : { id: 'dt1', text: `Hot-inlet end (the cold fluid leaves here): ΔT₁ = T(hot in) − T(cold out) = ${n(hotIn)} − ${m(coldOut)} = ${n(dt1)} °C` },
    flow === 'parallel'
      ? { id: 'dt2', text: `Outlet end (both fluids leave): ΔT₂ = T(hot out) − T(cold out) = ${n(hotOut)} − ${m(coldOut)} = ${n(dt2)} °C` }
      : { id: 'dt2', text: `Hot-outlet end (the cold fluid enters here): ΔT₂ = T(hot out) − T(cold in) = ${n(hotOut)} − ${m(coldIn)} = ${n(dt2)} °C` },
    Math.abs(dt1 - dt2) < 1e-9
      ? { id: 'lmtd', text: `ΔT₁ = ΔT₂, so the temperature difference is the same all along the exchanger: LMTD = ${n(lmtd)} °C` }
      : { id: 'lmtd', text: `Log mean temperature difference: LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂) = (${n(dt1)} − ${n(dt2)})/ln(${n(dt1)}/${n(dt2)}) = ${n(lmtd)} °C` },
    { id: 'area', text: `Area needed: A = Q/(U × LMTD) = ${n(duty * 1000)} W/(${n(u)} × ${n(lmtd)}) = ${n(area)} m²` },
  ];
  const otherFlow: HxFlow = flow === 'parallel' ? 'counter' : 'parallel';
  const [o1, o2] = ends(otherFlow, input);
  let other: HxResult['other'];
  if (o1 > 0 && o2 > 0) {
    const oLmtd = logMean(o1, o2);
    const oArea = (duty * 1000) / (u * oLmtd);
    other = { flow: otherFlow, lmtd: oLmtd, area: oArea };
    const change = ((oArea - area) / area) * 100;
    const name = otherFlow === 'counter' ? 'Counter flow' : 'Parallel flow';
    lines.push({
      id: 'other',
      text:
        Math.abs(change) < 0.05
          ? `${name} with the same temperatures would have the same LMTD and need the same area.`
          : `${name} with the same temperatures would have LMTD = ${n(oLmtd)} °C and need ${n(oArea)} m², ${n(Math.abs(change))}% ${change < 0 ? 'less' : 'more'} area.`,
    });
  } else {
    lines.push({ id: 'other', text: 'Parallel flow could not do this job at all: the cold fluid leaves at least as hot as the hot fluid leaves, which only counter flow allows.' });
  }
  return { input, dt1, dt2, lmtd, area, other, answer: `LMTD = ${n(lmtd)} °C, area = ${n(area)} m²`, lines };
}
