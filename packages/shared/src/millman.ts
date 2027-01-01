/**
 * Millman's theorem (the parallel generator theorem).
 * Branches joined between the same two bus lines, each an EMF E in series with a resistance R
 * (E = 0 for a plain resistor), share one voltage:
 *   V = (E₁/R₁ + E₂/R₂ + …) ÷ (1/R₁ + 1/R₂ + …) = ΣE·G ÷ ΣG
 * Each branch then feeds I = (E − V)/R into the positive bus; the currents add up to zero (KCL).
 * Seen from the bus the whole set is one source V behind 1/ΣG (its Thévenin equivalent).
 * Deterministic, no AI.
 */

export const MILLMAN_LIMITS = { minBranches: 2, maxBranches: 6, maxEmf: 500, maxResistance: 10000 } as const;

export interface MillmanBranchInput {
  /** EMF in volts, positive when its + terminal faces the top bus; 0 for a plain resistor. */
  emf: number;
  /** Series resistance in ohms. */
  resistance: number;
}

export interface MillmanInput {
  branches: MillmanBranchInput[];
}

export interface MillmanBranch extends MillmanBranchInput {
  /** 1/R in siemens. */
  conductance: number;
  /** E/R in amperes: what the branch would push into a short circuit. */
  shortCurrent: number;
  /** Current fed into the top bus in amperes; negative when the branch takes current. */
  current: number;
  /** Power the EMF delivers, E × I, in watts; negative when it is being charged. */
  emfPower: number;
  /** Heat in the resistance, I²R, in watts. */
  heat: number;
  /** A phrase such as "feeds 2 A into the bus". */
  role: string;
  /** One line of working for this branch. */
  line: string;
}

export interface MillmanResult {
  input: MillmanInput;
  branches: MillmanBranch[];
  sumConductance: number;
  sumShortCurrent: number;
  /** The common voltage of the top bus above the bottom bus. */
  voltage: number;
  /** 1/ΣG: the resistance of the equivalent single source. */
  equivalentResistance: number;
  /** Total power delivered by the EMFs (equals the total heat). */
  emfPower: number;
  heat: number;
  steps: string[];
  answer: string;
}

/** Rounding noise such as 0.30000000000000004 removed. */
function tidy(v: number): number {
  const r = Number(v.toFixed(9));
  return r === 0 ? 0 : r;
}

/** 4 significant figures with a proper minus sign. */
export function millmanShow(v: number): string {
  const t = tidy(v);
  const n = Number.isInteger(t) ? t : Number(t.toPrecision(4));
  return String(n).replace('-', '−');
}

const NUMBER = /^[-−]?(\d+\.?\d*|\.\d+)$/;

export function parseMillman(text: string): { values?: MillmanInput; error?: string } {
  const L = MILLMAN_LIMITS;
  const tokens = text
    .split(/[,;\n]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length < L.minBranches || tokens.length > L.maxBranches) return { error: `Type ${L.minBranches} to ${L.maxBranches} branches as EMF/resistance separated by commas, such as 12/2, 6/3, 0/6. Use 0 for the EMF of a plain resistor.` };
  const branches: MillmanBranchInput[] = [];
  for (const t of tokens) {
    const parts = t.split('/').map((p) => p.trim());
    if (parts.length !== 2 || !NUMBER.test(parts[0]!) || !NUMBER.test(parts[1]!)) return { error: `"${t}" is not a branch. Write each branch as EMF/resistance, such as 12/2 or −6/3.` };
    const emf = Number(parts[0]!.replace('−', '-'));
    const resistance = Number(parts[1]!.replace('−', '-'));
    if (Math.abs(emf) > L.maxEmf) return { error: `Keep every EMF between −${L.maxEmf} and ${L.maxEmf} V.` };
    if (!(resistance > 0) || resistance > L.maxResistance) return { error: `Every branch needs a resistance above 0 and up to ${L.maxResistance} Ω. An ideal source with no resistance would fix the bus voltage on its own.` };
    branches.push({ emf: emf === 0 ? 0 : emf, resistance });
  }
  if (branches.every((b) => b.emf === 0)) return { error: 'At least one branch needs an EMF, or nothing drives the circuit.' };
  return { values: { branches } };
}

/** "12 V, 2 Ω" for a source branch, "6 Ω" for a plain resistor. */
export function millmanLabel(b: MillmanBranchInput): string {
  return b.emf === 0 ? `${millmanShow(b.resistance)} Ω` : `${millmanShow(b.emf)} V, ${millmanShow(b.resistance)} Ω`;
}

export function solveMillman(input: MillmanInput): MillmanResult {
  const sumConductance = input.branches.reduce((s, b) => s + 1 / b.resistance, 0);
  const sumShortCurrent = input.branches.reduce((s, b) => s + b.emf / b.resistance, 0);
  const voltage = tidy(sumShortCurrent / sumConductance);
  const equivalentResistance = tidy(1 / sumConductance);
  const show = millmanShow;
  const branches: MillmanBranch[] = input.branches.map((b, i) => {
    const current = tidy((b.emf - voltage) / b.resistance);
    const emfPower = tidy(b.emf * current);
    const heat = tidy(current * current * b.resistance);
    const role = current > 0 ? `feeds ${show(current)} A into the bus` : current < 0 ? `takes ${show(-current)} A from the bus${b.emf > 0 ? ' (it is being charged)' : ''}` : 'carries no current';
    const sub = voltage < 0 ? `(${show(voltage)})` : show(voltage);
    const power = b.emf === 0 ? `heat ${show(heat)} W` : `EMF power ${show(emfPower)} W, heat ${show(heat)} W`;
    const line = `Branch ${i + 1} (${millmanLabel(b)}): I = (${show(b.emf)} − ${sub})/${show(b.resistance)} = ${show(current)} A, so it ${role}; ${power}.`;
    return { ...b, conductance: 1 / b.resistance, shortCurrent: b.emf / b.resistance, current, emfPower, heat, role, line };
  });
  const emfPower = tidy(branches.reduce((s, b) => s + b.emfPower, 0));
  const heat = tidy(branches.reduce((s, b) => s + b.heat, 0));
  const steps = [
    `Conductances G = 1/R: ${branches.map((b) => show(b.conductance)).join(', ')} S; ΣG = ${show(sumConductance)} S.`,
    `Short-circuit currents E/R: ${branches.map((b) => show(b.shortCurrent)).join(', ')} A; ΣE/R = ${show(sumShortCurrent)} A.`,
    `Millman: V = ΣE/R ÷ ΣG = ${show(sumShortCurrent)} ÷ ${show(sumConductance)} = ${show(voltage)} V.`,
    `Equivalent resistance = 1/ΣG = ${show(equivalentResistance)} Ω, so the bus behaves as ${show(voltage)} V behind ${show(equivalentResistance)} Ω.`,
    `Branch currents I = (E − V)/R: ${branches.map((b) => show(b.current)).join(', ')} A; they add up to 0 (KCL).`,
    `Power check: the EMFs deliver ${show(emfPower)} W in total and the resistances turn ${show(heat)} W into heat.`,
  ];
  const answer = `The common voltage is V = ΣE/R ÷ ΣG = ${show(sumShortCurrent)} A ÷ ${show(sumConductance)} S = ${show(voltage)} V. ${branches.map((b, i) => `${i === 0 ? 'Branch' : 'branch'} ${i + 1} (${millmanLabel(b)}) ${b.role}`).join('; ')}. Seen from the bus, the whole set equals one ${show(voltage)} V source behind ${show(equivalentResistance)} Ω.`;
  return { input, branches, sumConductance, sumShortCurrent, voltage, equivalentResistance, emfPower, heat, steps, answer };
}
