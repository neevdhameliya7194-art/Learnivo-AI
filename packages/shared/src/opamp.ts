/**
 * Ideal op-amp circuits with negative feedback: inverting, non-inverting, voltage follower,
 * inverting summer and difference amplifier. Gain, output voltage and currents from the two
 * golden rules, with the output limited by the supply. Resistances in kΩ, voltages in V,
 * currents in mA. Deterministic, no AI.
 */

export type OpampKind = 'inverting' | 'noninverting' | 'follower' | 'summing' | 'difference';
export type OpampField = 'r1' | 'r2' | 'r3' | 'rf' | 'v1' | 'v2' | 'v3';
export const OPAMP_KINDS: { id: OpampKind; label: string; fields: { key: OpampField; label: string }[] }[] = [
  {
    id: 'inverting',
    label: 'Inverting',
    fields: [
      { key: 'r1', label: 'Input resistor R1 (kΩ)' },
      { key: 'rf', label: 'Feedback resistor Rf (kΩ)' },
      { key: 'v1', label: 'Input Vin (V)' },
    ],
  },
  {
    id: 'noninverting',
    label: 'Non-inverting',
    fields: [
      { key: 'r1', label: 'R1, inverting input to ground (kΩ)' },
      { key: 'rf', label: 'Feedback resistor Rf (kΩ)' },
      { key: 'v1', label: 'Input Vin (V)' },
    ],
  },
  { id: 'follower', label: 'Follower', fields: [{ key: 'v1', label: 'Input Vin (V)' }] },
  {
    id: 'summing',
    label: 'Summing',
    fields: [
      { key: 'rf', label: 'Feedback resistor Rf (kΩ)' },
      { key: 'r1', label: 'R1 (kΩ)' },
      { key: 'v1', label: 'V1 (V)' },
      { key: 'r2', label: 'R2 (kΩ)' },
      { key: 'v2', label: 'V2 (V)' },
      { key: 'r3', label: 'R3 (kΩ), optional' },
      { key: 'v3', label: 'V3 (V), optional' },
    ],
  },
  {
    id: 'difference',
    label: 'Difference',
    fields: [
      { key: 'r1', label: 'R1, both input resistors (kΩ)' },
      { key: 'r2', label: 'R2, feedback and to ground (kΩ)' },
      { key: 'v1', label: 'V1, to the inverting side (V)' },
      { key: 'v2', label: 'V2, to the non-inverting side (V)' },
    ],
  },
];

export interface OpampResult {
  kind: OpampKind;
  title: string;
  /** The gain or the output formula with the numbers in. */
  lines: string[];
  /** Output from the ideal formulas, before the supply limit. */
  ideal: number;
  /** Output after the supply limit. */
  vout: number;
  saturated: boolean;
  outText: string;
  supply: number;
  note: string;
}

/** Up to 4 decimal places without trailing zeros, with a real minus sign. */
export function showVolts(x: number): string {
  const r = Math.round(x * 1e4) / 1e4;
  if (r === 0) return '0';
  return String(Math.abs(r) < 1e-3 ? r : Number(r.toFixed(4))).replace('-', '−');
}

type Values = Partial<Record<OpampField, string>>;
const NUM = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

export function solveOpamp(kind: OpampKind, values: Values, supplyText: string): { result?: OpampResult; error?: string } {
  const info = OPAMP_KINDS.find((k) => k.id === kind)!;
  const text = (key: OpampField) => (values[key] ?? '').trim().replace('−', '-');
  const name = (key: OpampField) => info.fields.find((f) => f.key === key)!.label.replace(', optional', '');
  const res = (key: OpampField): number | string => {
    const t = text(key);
    if (!NUM.test(t) || Number(t) <= 0) return `${name(key)}: type a resistance greater than 0, like 10.`;
    if (Number(t) > 1e6) return `${name(key)}: use at most 1,000,000 kΩ.`;
    return Number(t);
  };
  const volt = (key: OpampField): number | string => {
    const t = text(key);
    if (!NUM.test(t)) return `${name(key)}: type a voltage, like 0.5 or -2.`;
    if (Math.abs(Number(t)) > 1000) return `${name(key)}: use a voltage between −1000 and 1000.`;
    return Number(t);
  };
  const st = supplyText.trim();
  if (!NUM.test(st) || Number(st) <= 0 || Number(st) > 1000) return { error: 'Supply: type the supply voltage as a positive number, like 15 for ±15 V.' };
  const supply = Number(st);
  const n = showVolts;
  const got: Partial<Record<OpampField, number>> = {};
  const optional = kind === 'summing' && text('r3') === '' && text('v3') === '';
  for (const f of info.fields) {
    if (optional && (f.key === 'r3' || f.key === 'v3')) continue;
    const v = f.key.startsWith('r') ? res(f.key) : volt(f.key);
    if (typeof v === 'string') return { error: v };
    got[f.key] = v;
  }
  const { r1 = 0, r2 = 0, r3 = 0, rf = 0, v1 = 0, v2 = 0, v3 = 0 } = got;
  let ideal = 0;
  let title = '';
  let note = '';
  const lines: string[] = [];
  if (kind === 'inverting') {
    const g = -rf / r1;
    ideal = g * v1;
    title = 'Inverting amplifier';
    lines.push(`Gain = −Rf/R1 = −${n(rf)}/${n(r1)} = ${n(g)}`, `Vout = gain × Vin = ${n(g)} × ${n(v1)} = ${n(ideal)} V`, `The inverting input is a virtual ground (0 V), so the input current is Vin/R1 = ${n(v1)}/${n(r1)} = ${n(v1 / r1)} mA, and all of it flows through Rf.`);
    note = `The output is inverted (180° out of phase). The source sees an input resistance of R1 = ${n(r1)} kΩ.`;
  } else if (kind === 'noninverting') {
    const g = 1 + rf / r1;
    ideal = g * v1;
    title = 'Non-inverting amplifier';
    lines.push(`Gain = 1 + Rf/R1 = 1 + ${n(rf)}/${n(r1)} = ${n(g)}`, `Vout = gain × Vin = ${n(g)} × ${n(v1)} = ${n(ideal)} V`, `Both inputs sit at Vin (virtual short), so the current in R1 is Vin/R1 = ${n(v1)}/${n(r1)} = ${n(v1 / r1)} mA, and the same current flows through Rf.`);
    note = 'The output is in phase with the input and the gain is never below 1. The source sees a very high input resistance (ideally infinite).';
  } else if (kind === 'follower') {
    ideal = v1;
    title = 'Voltage follower (buffer)';
    lines.push('Gain = 1: the output is connected straight to the inverting input.', `Vout = Vin = ${n(v1)} V`);
    note = 'It gives no voltage gain. It is used as a buffer: it draws almost no current from the source and can drive a load.';
  } else if (kind === 'summing') {
    const terms = [
      { v: v1, r: r1, i: 1 },
      { v: v2, r: r2, i: 2 },
      ...(optional ? [] : [{ v: v3, r: r3, i: 3 }]),
    ];
    const sum = terms.reduce((acc, t) => acc + t.v / t.r, 0);
    ideal = -rf * sum;
    title = `Inverting summing amplifier, ${terms.length} inputs`;
    lines.push(
      `Vout = −Rf(${terms.map((t) => `V${t.i}/R${t.i}`).join(' + ')}) = −${n(rf)} × (${terms.map((t) => `${n(t.v)}/${n(t.r)}`).join(' + ')}) = −${n(rf)} × ${n(sum)} = ${n(ideal)} V`,
      `Input currents into the virtual ground: ${terms.map((t) => `I${t.i} = ${n(t.v / t.r)} mA`).join(', ')}. Their sum, ${n(sum)} mA, flows through Rf.`,
      `Gain for each input: ${terms.map((t) => `−Rf/R${t.i} = ${n(-rf / t.r)}`).join(', ')}.`,
    );
    note = terms.every((t) => t.r === terms[0]!.r) ? `With equal input resistors this is −(Rf/R)(${terms.map((t) => `V${t.i}`).join(' + ')}): an adder${rf === terms[0]!.r ? ' with gain −1' : ''}.` : 'Different input resistors give each input its own weight: a weighted adder, as in a digital-to-analogue converter.';
  } else {
    const g = r2 / r1;
    ideal = g * (v2 - v1);
    title = 'Difference amplifier';
    lines.push(
      `Vout = (R2/R1)(V2 − V1) = (${n(r2)}/${n(r1)}) × (${n(v2)} − ${n(v1)}) = ${n(g)} × ${n(v2 - v1)} = ${n(ideal)} V`,
      `The non-inverting input sits at V2 × R2/(R1 + R2) = ${n(v2)} × ${n(r2)}/${n(r1 + r2)} = ${n((v2 * r2) / (r1 + r2))} V, and the inverting input is held at the same voltage.`,
    );
    note = 'Only the difference of the inputs is amplified; a voltage common to both inputs is rejected. This needs the two resistor pairs to be matched.';
  }
  const saturated = Math.abs(ideal) > supply;
  const vout = saturated ? Math.sign(ideal) * supply : ideal;
  if (saturated) lines.push(`The ideal answer ${n(ideal)} V is beyond the ±${n(supply)} V supply, so the output saturates at about ${n(vout)} V and the formulas above no longer hold.`);
  return { result: { kind, title, lines, ideal, vout, saturated, outText: saturated ? `Vout ≈ ${n(vout)} V (saturated)` : `Vout = ${n(vout)} V`, supply, note } };
}
