/**
 * Barrel shifter: an n-bit word shifted by any amount 0 … n − 1 in one pass through log₂ n
 * stages of 2-to-1 multiplexers. Stage k shifts by 2^k when bit k of the shift amount is 1
 * and passes the word straight through when it is 0. Modes: logical left (= arithmetic left),
 * logical right (fill with 0), arithmetic right (fill with copies of the sign bit), and
 * rotate left or right (bits that leave one end come back at the other). Words of 4, 8 or 16
 * bits. Deterministic, no AI.
 */

export type BarrelMode = 'lsl' | 'lsr' | 'asr' | 'rol' | 'ror';

export const BARREL_MODES: { id: BarrelMode; name: string }[] = [
  { id: 'lsl', name: 'Logical left' },
  { id: 'lsr', name: 'Logical right' },
  { id: 'asr', name: 'Arithmetic right' },
  { id: 'rol', name: 'Rotate left' },
  { id: 'ror', name: 'Rotate right' },
];

export interface BarrelInput {
  /** Bits, most significant first. */
  bits: number[];
  amount: number;
  mode: BarrelMode;
}

export interface BarrelStage {
  /** Stage number k, shifting by 2^k. */
  k: number;
  by: number;
  /** Whether bit k of the amount is 1. */
  active: boolean;
  /** The word after this stage, most significant first. */
  out: number[];
  /** For each output position (MSB first): the input position it came from, or −1 for a fill bit. */
  from: number[];
  note: string;
}

export interface BarrelResult {
  input: BarrelInput;
  n: number;
  stages: BarrelStage[];
  out: number[];
  unsignedIn: number;
  signedIn: number;
  unsignedOut: number;
  signedOut: number;
  /** 2-to-1 multiplexers: n per stage. */
  muxes: number;
  /** Bits shifted out of the word (for shifts, not rotates). */
  lost: number[];
  /** What the shift means arithmetically, if anything. */
  meaning: string;
  answer: string;
}

export function parseBarrel(f: { word: string; amount: string; mode: BarrelMode }): { values?: BarrelInput; error?: string } {
  const w = f.word.replace(/[\s_]/g, '');
  if (!w) return { error: 'Type the word in binary, such as 10110011.' };
  if (!/^[01]+$/.test(w)) return { error: 'The word may contain only 0s and 1s.' };
  if (![4, 8, 16].includes(w.length)) return { error: `Use a word of 4, 8 or 16 bits (this one has ${w.length}).` };
  const a = f.amount.trim();
  if (!/^\d+$/.test(a)) return { error: 'The shift amount must be a whole number.' };
  const amount = Number(a);
  if (amount > w.length - 1) return { error: `A ${w.length}-bit barrel shifter shifts by 0 to ${w.length - 1}.` };
  return { values: { bits: [...w].map(Number), amount, mode: f.mode } };
}

const str = (b: number[]) => b.join('');
const toUnsigned = (b: number[]) => b.reduce((v, x) => v * 2 + x, 0);
const toSigned = (b: number[]) => toUnsigned(b) - (b[0] ? 2 ** b.length : 0);
const minus = (v: number) => (v < 0 ? `−${-v}` : String(v));

/** One stage: shift or rotate by s; returns the new word and where each bit came from. */
function shiftOnce(bits: number[], s: number, mode: BarrelMode): { out: number[]; from: number[] } {
  const n = bits.length;
  const from = bits.map((_, i) => {
    if (mode === 'lsl') return i + s < n ? i + s : -1;
    if (mode === 'rol') return (i + s) % n;
    if (mode === 'ror') return (i - s + n) % n;
    return i - s >= 0 ? i - s : -1;
  });
  const fill = mode === 'asr' ? bits[0]! : 0;
  return { out: from.map((j) => (j < 0 ? fill : bits[j]!)), from };
}

export function solveBarrel(input: BarrelInput): BarrelResult {
  const { bits, amount, mode } = input;
  const n = bits.length;
  const stagesN = Math.log2(n);
  const modeName = BARREL_MODES.find((m) => m.id === mode)!.name.toLowerCase();
  const stages: BarrelStage[] = [];
  let cur = bits;
  for (let k = 0; k < stagesN; k++) {
    const by = 2 ** k;
    const active = ((amount >> k) & 1) === 1;
    const { out, from } = active ? shiftOnce(cur, by, mode) : { out: cur, from: cur.map((_, i) => i) };
    const fill = mode === 'asr' ? `copies of the sign bit ${cur[0]}` : '0s';
    const note = active
      ? `Stage ${k + 1} (by ${by}): amount bit ${k} is 1, so every multiplexer takes the input ${by} place${by === 1 ? '' : 's'} away${mode === 'rol' || mode === 'ror' ? ', wrapping round' : `, filling with ${fill}`}: ${str(cur)} → ${str(out)}.`
      : `Stage ${k + 1} (by ${by}): amount bit ${k} is 0, so the word passes straight through: ${str(out)}.`;
    stages.push({ k, by, active, out, from, note });
    cur = out;
  }
  const out = cur;
  const lost = mode === 'lsl' ? bits.slice(0, amount) : mode === 'lsr' || mode === 'asr' ? bits.slice(n - amount) : [];
  const ui = toUnsigned(bits);
  const si = toSigned(bits);
  const uo = toUnsigned(out);
  const so = toSigned(out);
  const p = 2 ** amount;
  let meaning: string;
  if (amount === 0) meaning = 'A shift by 0 leaves the word unchanged.';
  else if (mode === 'lsl') {
    const fits = ui * p < 2 ** n;
    meaning = fits ? `Unsigned: ${ui} × ${p} = ${uo}, multiplying by 2^${amount}.` : `Unsigned: ${ui} × ${p} = ${ui * p} does not fit in ${n} bits, so the result is ${ui * p} mod ${2 ** n} = ${uo}.`;
  } else if (mode === 'lsr') meaning = `Unsigned: ${ui} ÷ ${p} = ${uo}, rounded down.`;
  else if (mode === 'asr') meaning = `Signed (two’s complement): ${minus(si)} ÷ ${p} = ${minus(so)}, rounded down (towards −∞${si < 0 && si % p !== 0 ? ', not towards 0' : ''}).`;
  else meaning = 'A rotation keeps every bit, so it is not a multiplication or a division.';
  const used = stages.filter((s) => s.active).map((s) => s.by);
  const bin = amount.toString(2).padStart(stagesN, '0');
  const answer = `${modeName[0]!.toUpperCase()}${modeName.slice(1)} by ${amount} (${bin} in binary${used.length === 1 ? `, so only the stage shifting by ${used[0]} is used` : used.length ? `, so the stages shifting by ${used.join(' and ')} are used` : ', so no stage shifts'}): ${str(bits)} → ${str(out)}. ${n === 8 ? 'An' : 'A'} ${n}-bit barrel shifter needs ${stagesN} stages of ${n} two-input multiplexers, ${n * stagesN} in all, and every shift passes through ${stagesN} multiplexer levels.`;
  return { input, n, stages, out, unsignedIn: ui, signedIn: si, unsignedOut: uo, signedOut: so, muxes: n * stagesN, lost, meaning, answer };
}

/** The shift done directly on integers (for tests and checks). */
export function barrelDirect(bits: number[], amount: number, mode: BarrelMode): number[] {
  const n = bits.length;
  const v = toUnsigned(bits);
  const mask = 2 ** n - 1;
  let r: number;
  if (mode === 'lsl') r = (v * 2 ** amount) % 2 ** n;
  else if (mode === 'lsr') r = Math.floor(v / 2 ** amount);
  else if (mode === 'asr') r = (Math.floor(toSigned(bits) / 2 ** amount) + 2 ** n) % 2 ** n;
  else if (mode === 'rol') r = ((v * 2 ** amount) % 2 ** n) + Math.floor(v / 2 ** (n - amount));
  else r = Math.floor(v / 2 ** amount) + ((v * 2 ** (n - amount)) % 2 ** n);
  r &= mask;
  return Array.from({ length: n }, (_, i) => Math.floor(r / 2 ** (n - 1 - i)) % 2);
}
