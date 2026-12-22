/**
 * Combustion stoichiometry: oxygen and air needed by a fuel given as a formula or as an ultimate
 * analysis by mass, excess air, and the wet and dry (Orsat) flue-gas analysis. Complete
 * combustion. Deterministic, no AI.
 */

/** Rounded atomic masses, as used in most thermal engineering courses. */
const MASS = { C: 12, H: 1, O: 16, S: 32, N: 14 } as const;
/** Air is taken as 21% oxygen and 79% nitrogen by volume. */
export const COMBUST_N2 = 79 / 21;
const AIR_PER_O2 = 32 + COMBUST_N2 * 28;

export type CombustElement = keyof typeof MASS;
export type CombustMode = 'formula' | 'mass';
export type CombustGas = 'CO₂' | 'H₂O' | 'SO₂' | 'O₂' | 'N₂';

export interface CombustInput {
  mode: CombustMode;
  /** Tidy formula, or "Fuel" for an analysis by mass. */
  name: string;
  /** Atoms in one molecule, for a formula. */
  atoms: Record<CombustElement, number> | null;
  /** Mass fractions; anything left over is ash. */
  mass: Record<CombustElement, number>;
  /** Excess air as a fraction of the theoretical air. */
  excess: number;
}

export interface CombustProduct {
  gas: CombustGas;
  /** kmol per kg of fuel. */
  mol: number;
  /** kg per kg of fuel. */
  kg: number;
  wet: number;
  /** Fraction of the dry gas; 0 for water vapour. */
  dry: number;
}

export interface CombustResult {
  input: CombustInput;
  /** kg per kg of fuel. */
  oxygen: number;
  theoreticalAir: number;
  actualAir: number;
  /** Equivalence ratio φ. */
  phi: number;
  products: CombustProduct[];
  ash: number;
  equation: string | null;
  lines: string[];
  answer: string;
}

export const showCombust = (x: number): string => String(Number(x.toPrecision(4)));
const SUBS = '₀₁₂₃₄₅₆₇₈₉';
const subs = (s: string) => s.replace(/\d/g, (d) => SUBS[Number(d)]!);

/** Reads formulas such as CH4, C8H18 or C2H5OH. */
export function parseFuelFormula(text: string): { name?: string; atoms?: Record<CombustElement, number>; error?: string } {
  const t = text.replace(/\s+/g, '').replace(/[₀-₉]/g, (d) => String(SUBS.indexOf(d))).toUpperCase();
  if (!t) return { error: 'Type a fuel formula, such as CH4 or C8H18.' };
  if (!/^([CHOSN]\d{0,3})+$/.test(t)) return { error: 'Use only C, H, O, S and N with numbers, such as C2H5OH.' };
  const atoms = { C: 0, H: 0, O: 0, S: 0, N: 0 };
  for (const [, el, n] of t.matchAll(/([CHOSN])(\d*)/g)) atoms[el as CombustElement] += n === '' ? 1 : Number(n);
  return { name: subs(t), atoms };
}

export function parseCombust(f: { mode: CombustMode; formula: string; c: string; h: string; o: string; s: string; n: string; excess: string }): { values?: CombustInput; error?: string } {
  let atoms: CombustInput['atoms'] = null;
  let name = 'Fuel';
  const mass = { C: 0, H: 0, O: 0, S: 0, N: 0 };
  const keys = Object.keys(MASS) as CombustElement[];
  if (f.mode === 'formula') {
    const p = parseFuelFormula(f.formula);
    if (!p.atoms) return { error: p.error! };
    atoms = p.atoms;
    name = p.name!;
    const m = keys.reduce((a, k) => a + atoms![k] * MASS[k], 0);
    if (!m) return { error: 'Type a fuel formula, such as CH4 or C8H18.' };
    for (const k of keys) mass[k] = (atoms[k] * MASS[k]) / m;
  } else {
    const text = { C: f.c, H: f.h, O: f.o, S: f.s, N: f.n };
    const label = { C: 'carbon', H: 'hydrogen', O: 'oxygen', S: 'sulphur', N: 'nitrogen' };
    for (const k of keys) {
      const v = text[k].trim() === '' ? 0 : Number(text[k].trim());
      if (!(v >= 0 && v <= 100)) return { error: `The percentage of ${label[k]} must be from 0 to 100.` };
      mass[k] = v / 100;
    }
    const sum = keys.reduce((a, k) => a + mass[k], 0) * 100;
    if (sum > 100 + 1e-9) return { error: `The percentages add up to ${showCombust(sum)}, more than 100.` };
  }
  if (8 * mass.H + (8 / 3) * mass.C + mass.S - mass.O <= 1e-9) return { error: 'This fuel needs no oxygen from the air: it has too little C, H or S to burn.' };
  const excess = f.excess.trim() === '' ? NaN : Number(f.excess.trim());
  if (!(excess >= 0 && excess <= 400)) return { error: 'Excess air must be from 0% to 400%. With less than the theoretical air, combustion is not complete.' };
  return { values: { mode: f.mode, name, atoms, mass, excess: excess / 100 } };
}

export function combustProducts(mass: Record<CombustElement, number>, excess: number): CombustProduct[] {
  const n = { C: mass.C / 12, H: mass.H, O: mass.O / 16, S: mass.S / 32, N: mass.N / 14 };
  const o2 = n.C + n.H / 4 + n.S - n.O / 2;
  const mols: [CombustGas, number, number][] = [
    ['CO₂', n.C, 44],
    ['H₂O', n.H / 2, 18],
    ['SO₂', n.S, 64],
    ['O₂', o2 * excess, 32],
    ['N₂', o2 * (1 + excess) * COMBUST_N2 + n.N / 2, 28],
  ];
  const wet = mols.reduce((a, m) => a + m[1], 0);
  const dry = wet - n.H / 2;
  return mols.map(([gas, mol, m]) => ({ gas, mol, kg: mol * m, wet: mol / wet, dry: gas === 'H₂O' ? 0 : mol / dry }));
}

export function solveCombust(input: CombustInput): CombustResult {
  const { mass, excess, atoms, name } = input;
  const s = showCombust;
  const oxygen = (8 / 3) * mass.C + 8 * mass.H + mass.S - mass.O;
  const theoreticalAir = (oxygen / 32) * AIR_PER_O2;
  const actualAir = theoreticalAir * (1 + excess);
  const products = combustProducts(mass, excess);
  const by = (g: CombustGas) => products.find((p) => p.gas === g)!;
  let equation: string | null = null;
  if (atoms) {
    const a = atoms.C + atoms.H / 4 + atoms.S - atoms.O / 2;
    const term = (k: number, g: string) => (k < 1e-9 ? '' : `${s(k) === '1' ? '' : s(k)}${g}`);
    const right = [term(atoms.C, 'CO₂'), term(atoms.H / 2, 'H₂O'), term(atoms.S, 'SO₂'), term(a * excess, 'O₂'), term(a * (1 + excess) * COMBUST_N2 + atoms.N / 2, 'N₂')].filter(Boolean);
    equation = `${name} + ${s(a * (1 + excess))}(O₂ + ${s(COMBUST_N2)}N₂) → ${right.join(' + ')}`;
  }
  const phi = 1 / (1 + excess);
  return {
    input,
    oxygen,
    theoreticalAir,
    actualAir,
    phi,
    products,
    ash: Math.max(0, 1 - (Object.keys(MASS) as CombustElement[]).reduce((t, k) => t + mass[k], 0)),
    equation,
    lines: [
      `Oxygen needed = (8/3)C + 8H + S − O = (8/3) × ${s(mass.C)} + 8 × ${s(mass.H)} + ${s(mass.S)} − ${s(mass.O)} = ${s(oxygen)} kg for 1 kg of fuel.`,
      `Air is ${s((32 / AIR_PER_O2) * 100)}% oxygen by mass, so theoretical air = ${s(oxygen)} ÷ ${s(32 / AIR_PER_O2)} = ${s(theoreticalAir)} kg.`,
      `With ${s(excess * 100)}% excess air: ${s(theoreticalAir)} × ${s(1 + excess)} = ${s(actualAir)} kg. Equivalence ratio φ = ${s(phi)}.`,
      `Dry flue gas by volume (Orsat): CO₂ ${s(by('CO₂').dry * 100)}%, ${by('SO₂').mol > 0 ? `SO₂ ${s(by('SO₂').dry * 100)}%, ` : ''}O₂ ${s(by('O₂').dry * 100)}%, N₂ ${s(by('N₂').dry * 100)}%.`,
    ],
    answer: `Air–fuel ratio = ${s(actualAir)} kg of air per kg of ${atoms ? name : 'fuel'}${excess > 0 ? ` (theoretical ${s(theoreticalAir)})` : ', the theoretical amount'}.`,
  };
}
