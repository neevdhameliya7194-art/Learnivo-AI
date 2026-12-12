/**
 * Two-port network parameters for resistive networks: convert between impedance (Z), admittance (Y),
 * hybrid (h), inverse hybrid (g) and transmission (ABCD) parameters, test reciprocity and symmetry,
 * and find the input resistance and gains with a load RL on port 2.
 *
 * Conventions: both currents I1 and I2 flow into the network. Every set is written as a linear
 * relation K·[V1, I1, V2, I2] = 0 with two rows; converting to another set solves those two rows
 * for that set's dependent variables, which works whenever the target set exists:
 *   Z: V1 = z11·I1 + z12·I2,  V2 = z21·I1 + z22·I2
 *   Y: I1 = y11·V1 + y12·V2,  I2 = y21·V1 + y22·V2
 *   h: V1 = h11·I1 + h12·V2,  I2 = h21·I1 + h22·V2
 *   g: I1 = g11·V1 + g12·I2,  V2 = g21·V1 + g22·I2
 *   ABCD: V1 = A·V2 + B·(−I2),  I1 = C·V2 + D·(−I2)
 * Real (resistive) values only. Deterministic, no AI.
 */

export type TwoPortKind = 'z' | 'y' | 'h' | 'g' | 'abcd';

export const TWOPORT_KINDS: readonly TwoPortKind[] = ['z', 'y', 'h', 'g', 'abcd'];

export const TWOPORT_LIMITS = { maxValue: 1e6, maxLoad: 1e6 } as const;

export interface TwoPortInput {
  kind: TwoPortKind;
  /** p11, p12, p21, p22 (or A, B, C, D). */
  p: [number, number, number, number];
  /** Load resistance on port 2, in ohms. */
  rl: number;
}

export interface TwoPortSet {
  kind: TwoPortKind;
  /** null when this set does not exist for the network. */
  p: [number, number, number, number] | null;
  /** The two defining equations with the numbers put in, or why the set does not exist. */
  text: string;
}

export interface TwoPortResult {
  input: TwoPortInput;
  sets: TwoPortSet[];
  reciprocal: boolean;
  symmetric: boolean;
  /** Input resistance V1/I1 with RL on port 2; null when the network gives no unique value. */
  zin: number | null;
  /** V2/V1 and the current gain IL/I1 = −I2/I1 with RL on port 2. */
  av: number | null;
  ai: number | null;
  /** Elements of the equivalent T (series z11 − z12, z22 − z12, shunt z12) when reciprocal with Z. */
  tee: { za: number; zb: number; zc: number } | null;
  lines: string[];
  answer: string;
}

const NAME: Record<TwoPortKind, string> = { z: 'Z (impedance)', y: 'Y (admittance)', h: 'h (hybrid)', g: 'g (inverse hybrid)', abcd: 'ABCD (transmission)' };

export function twoPortName(k: TwoPortKind): string {
  return NAME[k];
}

const plain = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** 4 significant figures, as "2.5 × 10⁻⁴" below 0.001 or "2 × 10⁶" from a million up. */
export function twoPortFmt(x: number): string {
  const r = Math.abs(Number(x.toPrecision(4)));
  if (r === 0 || (r >= 1e-3 && r < 1e6)) return plain(x);
  let e = Math.floor(Math.log10(Math.abs(x)));
  let m = Number((x / 10 ** e).toPrecision(4));
  if (Math.abs(m) >= 10) {
    m /= 10;
    e += 1;
  }
  return `${plain(m)} × 10${String(e)
    .split('')
    .map((d) => SUP[d])
    .join('')}`;
}

const sig = twoPortFmt;

/** Units of each parameter, in the order 11, 12, 21, 22 (or A, B, C, D). */
const UNITS: Record<TwoPortKind, [string, string, string, string]> = {
  z: [' Ω', ' Ω', ' Ω', ' Ω'],
  y: [' S', ' S', ' S', ' S'],
  h: [' Ω', '', '', ' S'],
  g: [' S', '', '', ' Ω'],
  abcd: ['', ' Ω', ' S', ''],
};

const LABELS: Record<TwoPortKind, [string, string, string, string]> = {
  z: ['z11', 'z12', 'z21', 'z22'],
  y: ['y11', 'y12', 'y21', 'y22'],
  h: ['h11', 'h12', 'h21', 'h22'],
  g: ['g11', 'g12', 'g21', 'g22'],
  abcd: ['A', 'B', 'C', 'D'],
};

export function twoPortLabels(k: TwoPortKind): [string, string, string, string] {
  return LABELS[k];
}

/** "z11 = 30 Ω, z12 = 20 Ω, …" */
export function twoPortValues(k: TwoPortKind, p: readonly number[]): string {
  return LABELS[k].map((l, i) => `${l} = ${sig(p[i]!)}${UNITS[k][i]}`).join(', ');
}

// Variable order: V1, I1, V2, I2.
const V1 = 0;
const I1 = 1;
const V2 = 2;
const I2 = 3;

/** Dependent and independent variables of each set; ABCD's second independent variable is −I2. */
const VARS: Record<TwoPortKind, { dep: [number, number]; ind: [number, number] }> = {
  z: { dep: [V1, V2], ind: [I1, I2] },
  y: { dep: [I1, I2], ind: [V1, V2] },
  h: { dep: [V1, I2], ind: [I1, V2] },
  g: { dep: [I1, V2], ind: [V1, I2] },
  abcd: { dep: [V1, I1], ind: [V2, I2] },
};

/** Two rows of K with K·[V1, I1, V2, I2] = 0. */
function relation(kind: TwoPortKind, p: readonly number[]): number[][] {
  const { dep, ind } = VARS[kind];
  const sgn = kind === 'abcd' ? -1 : 1; // ABCD uses −I2 as its second independent variable.
  return [0, 1].map((row) => {
    const k = [0, 0, 0, 0];
    k[dep[row]!] = 1;
    k[ind[0]!] = -p[2 * row]!;
    k[ind[1]!] = -sgn * p[2 * row + 1]!;
    return k;
  });
}

/** Solve K for the target set's dependent variables: M = −K_dep⁻¹·K_ind. */
function convert(K: number[][], target: TwoPortKind): [number, number, number, number] | null {
  const { dep, ind } = VARS[target];
  const a = K[0]![dep[0]!]!;
  const b = K[0]![dep[1]!]!;
  const c = K[1]![dep[0]!]!;
  const d = K[1]![dep[1]!]!;
  const det = a * d - b * c;
  const scale = Math.max(Math.abs(a * d), Math.abs(b * c), 1e-300);
  if (Math.abs(det) <= scale * 1e-12) return null;
  const inv = [
    [d / det, -b / det],
    [-c / det, a / det],
  ];
  const sgn = target === 'abcd' ? -1 : 1;
  const out: number[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      let v = 0;
      for (let j = 0; j < 2; j++) v += -inv[row]![j]! * K[j]![ind[col]!]!;
      if (col === 1) v *= sgn;
      out.push(Math.abs(v) < 1e-12 ? 0 : v);
    }
  }
  return out as [number, number, number, number];
}

const EQUATIONS: Record<TwoPortKind, (p: readonly string[]) => string> = {
  z: (p) => `V1 = ${p[0]}·I1 + ${p[1]}·I2;  V2 = ${p[2]}·I1 + ${p[3]}·I2`,
  y: (p) => `I1 = ${p[0]}·V1 + ${p[1]}·V2;  I2 = ${p[2]}·V1 + ${p[3]}·V2`,
  h: (p) => `V1 = ${p[0]}·I1 + ${p[1]}·V2;  I2 = ${p[2]}·I1 + ${p[3]}·V2`,
  g: (p) => `I1 = ${p[0]}·V1 + ${p[1]}·I2;  V2 = ${p[2]}·V1 + ${p[3]}·I2`,
  abcd: (p) => `V1 = ${p[0]}·V2 + ${p[1]}·(−I2);  I1 = ${p[2]}·V2 + ${p[3]}·(−I2)`,
};

const WHY_NOT: Record<TwoPortKind, string> = {
  z: 'Z parameters do not exist: the open-circuit equations cannot be solved for V1 and V2 (Δy = 0 or the ports are shorted).',
  y: 'Y parameters do not exist: the short-circuit equations cannot be solved for I1 and I2 (Δz = 0, for example a plain shunt resistor).',
  h: 'h parameters do not exist: V1 and I2 cannot be written from I1 and V2 here.',
  g: 'g parameters do not exist: I1 and V2 cannot be written from V1 and I2 here.',
  abcd: 'ABCD parameters do not exist: port 2 does not control port 1 (z21 = 0, so V2 and I2 cannot give V1 and I1).',
};

const shown = (x: number) => {
  const s = sig(x);
  return s.startsWith('−') ? `(${s})` : s;
};

export function parseTwoPort(kind: TwoPortKind, paramsText: string, loadText: string): { values?: TwoPortInput; error?: string } {
  const nums = paramsText.split(/[\s,;]+/).filter(Boolean);
  const order = kind === 'abcd' ? 'A B C D' : '11 12 21 22';
  if (nums.length !== 4) return { error: `Type the four parameters in the order ${order}, such as ${kind === 'abcd' ? '1.6 62 0.02 1.4' : '30 20 20 50'}.` };
  const p = nums.map(Number);
  if (!p.every(Number.isFinite)) return { error: 'All four parameters must be numbers.' };
  if (p.some((v) => Math.abs(v) > TWOPORT_LIMITS.maxValue)) return { error: 'Keep each parameter between −1,000,000 and 1,000,000.' };
  if (kind === 'abcd' && p.every((v) => v === 0)) return { error: 'A, B, C and D cannot all be 0: that is not a network.' };
  const t = loadText.trim();
  if (!t) return { error: 'Type the load resistance RL on port 2, in ohms.' };
  const rl = Number(t);
  if (!Number.isFinite(rl) || rl <= 0) return { error: 'The load resistance RL must be a number more than 0.' };
  if (rl > TWOPORT_LIMITS.maxLoad) return { error: 'Keep RL at or below 1,000,000 Ω.' };
  return { values: { kind, p: p as [number, number, number, number], rl } };
}

/** Solve a 3 × 3 system by Gaussian elimination with partial pivoting; null if singular. */
function solve3(a: number[][], b: number[]): number[] | null {
  const m = a.map((row, i) => [...row, b[i]!]);
  const scale = Math.max(...m.flat().map(Math.abs), 1e-300);
  for (let col = 0; col < 3; col++) {
    let best = col;
    for (let r = col + 1; r < 3; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[best]![col]!)) best = r;
    if (Math.abs(m[best]![col]!) <= scale * 1e-12) return null;
    [m[col], m[best]] = [m[best]!, m[col]!];
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c < 4; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  return m.map((row, i) => row[3]! / row[i]!);
}

export function solveTwoPort(input: TwoPortInput): TwoPortResult {
  const K = relation(input.kind, input.p);
  const sets: TwoPortSet[] = TWOPORT_KINDS.map((k) => {
    const p = k === input.kind ? ([...input.p] as [number, number, number, number]) : convert(K, k);
    if (!p) return { kind: k, p: null, text: WHY_NOT[k] };
    const lbl = k === 'abcd' ? ['A', 'B', 'C', 'D'] : LABELS[k];
    return { kind: k, p, text: `${NAME[k]}: ${EQUATIONS[k](lbl)}, with ${twoPortValues(k, p)}.` };
  });
  const get = (k: TwoPortKind) => sets.find((s) => s.kind === k)!.p;
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

  // Reciprocity and symmetry from whichever set exists (every network has at least one).
  let reciprocal = false;
  let symmetric = false;
  const z = get('z');
  const y = get('y');
  const h = get('h');
  const g = get('g');
  const t = get('abcd');
  if (z) {
    reciprocal = near(z[1], z[2]);
    symmetric = reciprocal && near(z[0], z[3]);
  } else if (y) {
    reciprocal = near(y[1], y[2]);
    symmetric = reciprocal && near(y[0], y[3]);
  } else if (t) {
    reciprocal = near(t[0] * t[3] - t[1] * t[2], 1);
    symmetric = reciprocal && near(t[0], t[3]);
  } else if (h) {
    reciprocal = near(h[1], -h[2]);
    symmetric = reciprocal && near(h[0] * h[3] - h[1] * h[2], 1);
  } else if (g) {
    reciprocal = near(g[1], -g[2]);
    symmetric = reciprocal && near(g[0] * g[3] - g[1] * g[2], 1);
  }

  // Load RL on port 2: V2 = −RL·I2. Drive I1 = 1 A and solve for V1, V2, I2.
  const rl = input.rl;
  const A = [
    [K[0]![V1]!, K[0]![V2]!, K[0]![I2]!],
    [K[1]![V1]!, K[1]![V2]!, K[1]![I2]!],
    [0, 1, rl],
  ];
  const sol = solve3(A, [-K[0]![I1]!, -K[1]![I1]!, 0]);
  let zin: number | null = null;
  let av: number | null = null;
  let ai: number | null = null;
  if (sol) {
    const [v1, v2, i2] = sol as [number, number, number];
    zin = v1;
    ai = -i2;
    av = Math.abs(v1) > 1e-12 ? v2 / v1 : null;
  }
  const tee = z && reciprocal ? { za: z[0] - z[1], zb: z[3] - z[1], zc: z[1] } : null;

  const lines: string[] = [];
  lines.push(`Given ${NAME[input.kind]}: ${twoPortValues(input.kind, input.p)}.`);
  if (z) lines.push(`Δz = z11·z22 − z12·z21 = ${shown(z[0])}·${shown(z[3])} − ${shown(z[1])}·${shown(z[2])} = ${sig(z[0] * z[3] - z[1] * z[2])} Ω².`);
  lines.push(
    reciprocal
      ? `Reciprocal: ${z ? 'z12 = z21' : y ? 'y12 = y21' : 'AD − BC = 1'}, as for any network of resistors alone.${symmetric ? ` Symmetric too: ${z ? 'z11 = z22' : y ? 'y11 = y22' : 'A = D'}, so the ports can be swapped.` : ' Not symmetric: the two ports behave differently.'}`
      : `Not reciprocal: ${z ? `z12 = ${sig(z[1])} Ω but z21 = ${sig(z[2])} Ω` : y ? `y12 ≠ y21` : 'AD − BC ≠ 1'}, so the network contains a dependent (controlled) source.`,
  );
  if (tee) lines.push(`Equivalent T: series arms z11 − z12 = ${sig(tee.za)} Ω and z22 − z12 = ${sig(tee.zb)} Ω, shunt arm z12 = ${sig(tee.zc)} Ω.`);
  if (zin !== null) {
    lines.push(
      z
        ? `With RL = ${sig(rl)} Ω on port 2: Zin = z11 − z12·z21 / (z22 + RL) = ${shown(z[0])} − ${shown(z[1])}·${shown(z[2])} / (${shown(z[3])} + ${sig(rl)}) = ${sig(zin)} Ω.`
        : `With RL = ${sig(rl)} Ω on port 2: Zin = V1/I1 = ${sig(zin)} Ω.`,
    );
    lines.push(`Voltage gain V2/V1 = ${av === null ? 'not defined (V1 = 0)' : sig(av)}; current gain IL/I1 = −I2/I1 = ${sig(ai!)}.`);
  } else {
    lines.push(`With RL = ${sig(rl)} Ω on port 2 the input resistance is not defined: port 1 forces I1 = 0 or the equations have no unique solution.`);
  }

  const kindWord = reciprocal ? (symmetric ? 'Reciprocal and symmetric' : 'Reciprocal, not symmetric') : 'Not reciprocal';
  const answer =
    zin === null
      ? `${kindWord}; with RL = ${sig(rl)} Ω the input resistance is not defined.`
      : `${kindWord}; with RL = ${sig(rl)} Ω the input resistance is ${sig(zin)} Ω and V2/V1 = ${av === null ? 'not defined' : sig(av)}.`;
  return { input, sets, reciprocal, symmetric, zin, av, ai, tee, lines, answer };
}
