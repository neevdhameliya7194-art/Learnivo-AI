/**
 * Heat exchanger by the effectiveness–NTU method, for when the outlet temperatures are not known:
 *   Cmin, Cmax = the smaller and larger of ṁ·cp;  C = Cmin/Cmax;  NTU = U·A/Cmin
 *   ε from NTU and C for the flow arrangement;  Q = ε·Cmin·(Th,in − Tc,in)
 * then the outlets from Q = Ch·(Th,in − Th,out) = Cc·(Tc,out − Tc,in). No trial and error, unlike
 * the LMTD method. Deterministic, no AI.
 */

export const NTU_LIMITS = { maxC: 1e7, maxU: 1e5, maxA: 1e5, minT: -200, maxT: 2000 } as const;

export type NtuFlow = 'counter' | 'parallel' | 'shell';

export const NTU_FLOWS: { id: NtuFlow; name: string }[] = [
  { id: 'counter', name: 'Counter-flow' },
  { id: 'parallel', name: 'Parallel flow' },
  { id: 'shell', name: 'Shell, 2 tube passes' },
];

export interface NtuInput {
  flow: NtuFlow;
  /** Heat capacity rates ṁ·cp in W/K. */
  ch: number;
  cc: number;
  u: number;
  area: number;
  hotIn: number;
  coldIn: number;
}

export interface NtuResult {
  input: NtuInput;
  cmin: number;
  cmax: number;
  ratio: number;
  minSide: 'hot' | 'cold' | 'both';
  ntu: number;
  eff: number;
  /** Effectiveness of all three arrangements at the same NTU and C. */
  all: { id: NtuFlow; name: string; eff: number }[];
  /** The value ε approaches as the area grows without limit. */
  limit: number;
  qmax: number;
  q: number;
  hotOut: number;
  coldOut: number;
  /** True when the cold stream leaves hotter than the hot stream leaves. */
  crossed: boolean;
  answer: string;
}

export const NTU_EXAMPLES = [
  { label: 'Oil cooled by water', flow: 'counter', ch: '2000', cc: '4000', u: '300', area: '10', hotIn: '120', coldIn: '20' },
  { label: 'Same, parallel flow', flow: 'parallel', ch: '2000', cc: '4000', u: '300', area: '10', hotIn: '120', coldIn: '20' },
  { label: 'Equal streams', flow: 'counter', ch: '3000', cc: '3000', u: '500', area: '18', hotIn: '90', coldIn: '30' },
  { label: 'Shell and tube', flow: 'shell', ch: '5000', cc: '2500', u: '400', area: '12.5', hotIn: '150', coldIn: '25' },
] as const;

export function fmtNtu(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function ntuEffectiveness(flow: NtuFlow, ntu: number, c: number): number {
  if (flow === 'parallel') return (1 - Math.exp(-ntu * (1 + c))) / (1 + c);
  if (flow === 'shell') {
    const s = Math.sqrt(1 + c * c);
    const e = Math.exp(-ntu * s);
    return (2 * (1 - e)) / ((1 + c) * (1 - e) + s * (1 + e));
  }
  // The general formula is 0/0 at C = 1, where the limit is NTU/(1 + NTU).
  if (1 - c < 1e-9) return ntu / (1 + ntu);
  const e = Math.exp(-ntu * (1 - c));
  return (1 - e) / (1 - c * e);
}

export function ntuLimit(flow: NtuFlow, c: number): number {
  return flow === 'counter' ? 1 : flow === 'parallel' ? 1 / (1 + c) : 2 / (1 + c + Math.sqrt(1 + c * c));
}

export function parseNtu(t: { flow: NtuFlow; ch: string; cc: string; u: string; area: string; hotIn: string; coldIn: string }): { values?: NtuInput; error?: string } {
  const L = NTU_LIMITS;
  const num = (s: string) => {
    const x = s.trim().replace(/^[−–]/, '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : NaN;
  };
  const ch = num(t.ch);
  const cc = num(t.cc);
  if (!(ch > 0) || ch > L.maxC || !(cc > 0) || cc > L.maxC) return { error: 'Each heat capacity rate (mass flow × specific heat) is a number of W/K above 0, such as 2000.' };
  const u = num(t.u);
  if (!(u > 0) || u > L.maxU) return { error: 'U is a number of W/m²K above 0, such as 300.' };
  const area = num(t.area);
  if (!(area > 0) || area > L.maxA) return { error: 'The area is a number of m² above 0, such as 10.' };
  const hotIn = num(t.hotIn);
  const coldIn = num(t.coldIn);
  if (![hotIn, coldIn].every((v) => v >= L.minT && v <= L.maxT)) return { error: `Each temperature is a number of °C from −200 to ${L.maxT}.` };
  if (hotIn <= coldIn) return { error: 'The hot stream must enter hotter than the cold one.' };
  return { values: { flow: t.flow, ch, cc, u, area, hotIn, coldIn } };
}

export function solveNtu(input: NtuInput): NtuResult {
  const { flow, ch, cc, u, area, hotIn, coldIn } = input;
  const cmin = Math.min(ch, cc);
  const cmax = Math.max(ch, cc);
  const ratio = cmin / cmax;
  const ntu = (u * area) / cmin;
  const eff = ntuEffectiveness(flow, ntu, ratio);
  const qmax = cmin * (hotIn - coldIn);
  const q = eff * qmax;
  const hotOut = hotIn - q / ch;
  const coldOut = coldIn + q / cc;
  const f = fmtNtu;
  const all = NTU_FLOWS.map((x) => ({ ...x, eff: ntuEffectiveness(x.id, ntu, ratio) }));
  const answer = `The exchanger moves ${f(q / 1000)} kW, ${f(eff * 100)}% of the ${f(qmax / 1000)} kW that is possible. The hot stream leaves at ${f(hotOut)} °C and the cold stream at ${f(coldOut)} °C.`;
  return { input, cmin, cmax, ratio, minSide: ch === cc ? 'both' : ch < cc ? 'hot' : 'cold', ntu, eff, all, limit: ntuLimit(flow, ratio), qmax, q, hotOut, coldOut, crossed: coldOut > hotOut, answer };
}
