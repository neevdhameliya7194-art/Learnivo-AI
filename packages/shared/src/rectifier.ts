/**
 * Unfiltered rectifiers with a resistive load: half-wave, full-wave centre-tap and full-wave bridge.
 * Peak, average (DC) and RMS load voltage, load current and power, ripple factor, rectification
 * efficiency, peak inverse voltage and ripple frequency. Ideal diodes, or the usual 0.7 V
 * approximation. Deterministic, no AI.
 */

export type RectifierKind = 'half' | 'centre' | 'bridge';
export const RECTIFIERS: { id: RectifierKind; name: string; about: string }[] = [
  { id: 'half', name: 'Half-wave', about: 'One diode: only the positive half-cycles reach the load.' },
  { id: 'centre', name: 'Centre-tap full-wave', about: 'Two diodes and a centre-tapped secondary. The voltage typed is that of each half of the secondary.' },
  { id: 'bridge', name: 'Bridge full-wave', about: 'Four diodes, two conducting in series on each half-cycle. No centre tap is needed.' },
];

export interface RectifierInput {
  kind: RectifierKind;
  /** RMS voltage of the secondary (of each half, for the centre-tap). */
  vrms: number;
  /** Load resistance in ohms. */
  load: number;
  /** Supply frequency in Hz. */
  frequency: number;
  /** Forward drop of one diode in volts; 0 for ideal diodes. */
  drop: number;
}

export interface RectifierResult {
  input: RectifierInput;
  vm: number;
  /** Peak load voltage. */
  vp: number;
  vdc: number;
  vrmsOut: number;
  idc: number;
  pdc: number;
  ripple: number;
  /** Percent. */
  efficiency: number;
  piv: number;
  rippleFrequency: number;
  answer: string;
  lines: { id: 'vm' | 'vp' | 'vdc' | 'vrms' | 'idc' | 'pdc' | 'ripple' | 'eff' | 'piv' | 'freq'; text: string }[];
}

/** Four significant figures, without trailing zeros. */
export const showRect = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseRectifier(kind: RectifierKind, vrmsText: string, loadText: string, freqText: string, drop: number): { values?: RectifierInput; error?: string } {
  const fields: [string, string, string, number][] = [
    [vrmsText, 'the secondary voltage in volts RMS', 'Secondary voltage', 100000],
    [loadText, 'the load resistance in ohms', 'Load resistance', 1e9],
    [freqText, 'the supply frequency in Hz', 'Frequency', 1e6],
  ];
  const out: number[] = [];
  for (const [text, what, name, max] of fields) {
    if (text.trim() === '') return { error: `Type ${what}.` };
    const v = num(text);
    if (Number.isNaN(v)) return { error: `${name}: "${text.trim()}" is not a positive number.` };
    if (v <= 0) return { error: `${name} must be more than 0.` };
    if (v > max) return { error: `${name} is too large: use ${max.toLocaleString('en-US')} or less.` };
    out.push(v);
  }
  const vm = Math.SQRT2 * out[0]!;
  const drops = kind === 'bridge' ? 2 * drop : drop;
  if (vm <= drops) return { error: `The peak voltage ${showRect(vm)} V is not more than the diode drop of ${showRect(drops)} V, so the diodes never conduct. Use a higher voltage.` };
  return { values: { kind, vrms: out[0]!, load: out[1]!, frequency: out[2]!, drop } };
}

export function solveRectifier(input: RectifierInput): RectifierResult {
  const { kind, vrms, load, frequency, drop } = input;
  const n = showRect;
  const full = kind !== 'half';
  const vm = Math.SQRT2 * vrms;
  const count = kind === 'bridge' ? 2 : 1;
  const vp = vm - count * drop;
  const vdc = full ? (2 * vp) / Math.PI : vp / Math.PI;
  const vrmsOut = full ? vp / Math.SQRT2 : vp / 2;
  const idc = vdc / load;
  const pdc = vdc * idc;
  const ripple = Math.sqrt((vrmsOut / vdc) ** 2 - 1);
  const efficiency = (vdc / vrmsOut) ** 2 * 100;
  const piv = kind === 'centre' ? 2 * vm : vm;
  const rippleFrequency = full ? 2 * frequency : frequency;
  const current = idc < 1 ? `${n(idc * 1000)} mA` : `${n(idc)} A`;
  const power = pdc < 1 ? `${n(pdc * 1000)} mW` : `${n(pdc)} W`;
  const lines: RectifierResult['lines'] = [
    { id: 'vm', text: `Peak secondary voltage: Vm = √2 × Vrms = 1.414 × ${n(vrms)} = ${n(vm)} V` },
    {
      id: 'vp',
      text:
        drop === 0
          ? `Ideal diodes drop nothing, so the peak load voltage is Vp = Vm = ${n(vp)} V`
          : `Peak load voltage: Vp = Vm − ${count === 2 ? '2 × ' : ''}${n(drop)} = ${n(vm)} − ${n(count * drop)} = ${n(vp)} V${count === 2 ? ' (two diodes conduct in series)' : ''}`,
    },
    { id: 'vdc', text: full ? `Average (DC) load voltage: Vdc = 2Vp/π = 0.6366 × ${n(vp)} = ${n(vdc)} V` : `Average (DC) load voltage: Vdc = Vp/π = 0.3183 × ${n(vp)} = ${n(vdc)} V` },
    { id: 'vrms', text: full ? `RMS load voltage: Vrms = Vp/√2 = ${n(vrmsOut)} V` : `RMS load voltage: Vrms = Vp/2 = ${n(vrmsOut)} V` },
    { id: 'idc', text: `DC load current: Idc = Vdc/RL = ${n(vdc)}/${n(load)} = ${current}` },
    { id: 'pdc', text: `DC power in the load: Pdc = Vdc × Idc = ${power}` },
    { id: 'ripple', text: `Ripple factor: γ = √((Vrms/Vdc)² − 1) = √((${n(vrmsOut)}/${n(vdc)})² − 1) = ${n(ripple)}` },
    { id: 'eff', text: `Rectification efficiency: η = Pdc/Pac = (Vdc/Vrms)² = ${n(efficiency)}%` },
    {
      id: 'piv',
      text:
        kind === 'centre'
          ? `Peak inverse voltage: the diode that is off sees both halves of the secondary, so each diode must stand PIV = 2Vm = ${n(piv)} V`
          : `Peak inverse voltage: each diode must stand PIV = Vm = ${n(piv)} V when it is off`,
    },
    {
      id: 'freq',
      text: full ? `Ripple frequency: both half-cycles reach the load, so it is 2 × ${n(frequency)} = ${n(rippleFrequency)} Hz` : `Ripple frequency: one pulse per cycle, so it is the supply frequency, ${n(rippleFrequency)} Hz`,
    },
  ];
  return { input, vm, vp, vdc, vrmsOut, idc, pdc, ripple, efficiency, piv, rippleFrequency, answer: `Vdc = ${n(vdc)} V, Idc = ${current}, ripple factor ${n(ripple)}`, lines };
}
