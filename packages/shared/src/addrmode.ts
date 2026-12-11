/**
 * Addressing modes of a one-operand instruction such as LOAD AC, operand. From the address field A,
 * the program counter (already pointing at the next instruction), a register R1, an index
 * register XR and a few memory words, it works out the effective address and the operand for nine
 * textbook modes, and R1 afterwards for autoincrement and autodecrement. Memory words that are not
 * listed hold 0. Deterministic, no AI.
 */

export type AddrModeId = 'immediate' | 'direct' | 'indirect' | 'register' | 'regindirect' | 'autoinc' | 'autodec' | 'relative' | 'indexed';

export const ADDR_MODES: { id: AddrModeId; name: string; rule: string }[] = [
  { id: 'immediate', name: 'Immediate', rule: 'operand = A (in the instruction itself)' },
  { id: 'direct', name: 'Direct', rule: 'EA = A' },
  { id: 'indirect', name: 'Indirect', rule: 'EA = M[A]' },
  { id: 'register', name: 'Register', rule: 'operand = R1 (no memory access)' },
  { id: 'regindirect', name: 'Register indirect', rule: 'EA = R1' },
  { id: 'autoinc', name: 'Autoincrement', rule: 'EA = R1, then R1 = R1 + 1' },
  { id: 'autodec', name: 'Autodecrement', rule: 'R1 = R1 − 1, then EA = R1' },
  { id: 'relative', name: 'Relative', rule: 'EA = PC + A' },
  { id: 'indexed', name: 'Indexed', rule: 'EA = XR + A' },
];

export interface AddrModeInput {
  a: number;
  pc: number;
  r1: number;
  xr: number;
  memory: { addr: number; value: number }[];
  mode: AddrModeId;
}

export interface AddrModeRow {
  id: AddrModeId;
  name: string;
  rule: string;
  /** null when the operand is not in memory (immediate, register). */
  ea: number | null;
  operand: number;
  /** Memory words read to find the operand, in order. */
  reads: number[];
  r1After: number;
  working: string;
  /** The effective address is below 0, so this mode cannot be used with these values. */
  invalid: boolean;
}

export interface AddrModeResult {
  input: AddrModeInput;
  rows: AddrModeRow[];
  chosen: AddrModeRow;
  answer: string;
}

export const showAddr = (x: number) => String(x).replace('-', '−');

function int(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  if (!/^-?\d+$/.test(t)) return { error: `Enter ${what} as a whole number.` };
  const v = Number(t);
  if (v < lo || v > hi) return { error: `Keep ${what} between ${showAddr(lo)} and ${showAddr(hi)}.` };
  return { value: v };
}

export function parseAddrMode(a: string, pc: string, r1: string, xr: string, memory: string, mode: string): { values?: AddrModeInput; error?: string } {
  if (!ADDR_MODES.some((m) => m.id === mode)) return { error: 'Choose an addressing mode.' };
  const fa = int(a, 'the address field A', -9999, 65535);
  if (fa.error) return { error: fa.error };
  const fpc = int(pc, 'the PC', 0, 65535);
  if (fpc.error) return { error: fpc.error };
  const fr = int(r1, 'R1', 0, 65535);
  if (fr.error) return { error: fr.error };
  const fx = int(xr, 'XR', 0, 65535);
  if (fx.error) return { error: fx.error };
  const items = memory
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length > 12) return { error: 'List at most 12 memory words.' };
  const words: { addr: number; value: number }[] = [];
  for (const item of items) {
    const m = /^(\d+)\s*[:=]\s*(-?\d+)$/.exec(item.replace(/[−–]/g, '-'));
    if (!m) return { error: `"${item}" should be an address, a colon and a value, such as 500: 800.` };
    const addr = Number(m[1]);
    const value = Number(m[2]);
    if (addr > 65535 || value < -32768 || value > 65535) return { error: `Keep addresses up to 65535 and values between −32768 and 65535 ("${item}").` };
    if (words.some((w) => w.addr === addr)) return { error: `Address ${addr} is listed twice.` };
    words.push({ addr, value });
  }
  return { values: { a: fa.value!, pc: fpc.value!, r1: fr.value!, xr: fx.value!, memory: words, mode: mode as AddrModeId } };
}

export function solveAddrMode(input: AddrModeInput): AddrModeResult {
  const { a, pc, r1, xr } = input;
  const mem = new Map(input.memory.map((w) => [w.addr, w.value]));
  const M = (x: number) => mem.get(x) ?? 0;
  const s = showAddr;
  const raw = ADDR_MODES.map((m): Omit<AddrModeRow, 'invalid'> => {
    const base = { id: m.id, name: m.name, rule: m.rule, r1After: r1 };
    switch (m.id) {
      case 'immediate':
        return { ...base, ea: null, operand: a, reads: [], working: `The operand is the address field itself: ${s(a)}` };
      case 'direct':
        return { ...base, ea: a, operand: M(a), reads: [a], working: `EA = ${s(a)}; operand = M[${s(a)}] = ${s(M(a))}` };
      case 'indirect': {
        const ea = M(a);
        return { ...base, ea, operand: M(ea), reads: [a, ea], working: `EA = M[${s(a)}] = ${s(ea)}; operand = M[${s(ea)}] = ${s(M(ea))}` };
      }
      case 'register':
        return { ...base, ea: null, operand: r1, reads: [], working: `The operand is in R1: ${s(r1)}` };
      case 'regindirect':
        return { ...base, ea: r1, operand: M(r1), reads: [r1], working: `EA = R1 = ${s(r1)}; operand = M[${s(r1)}] = ${s(M(r1))}` };
      case 'autoinc':
        return { ...base, ea: r1, operand: M(r1), reads: [r1], r1After: r1 + 1, working: `EA = R1 = ${s(r1)}; operand = M[${s(r1)}] = ${s(M(r1))}; then R1 = ${s(r1 + 1)}` };
      case 'autodec':
        return { ...base, ea: r1 - 1, operand: M(r1 - 1), reads: [r1 - 1], r1After: r1 - 1, working: `R1 = ${s(r1)} − 1 = ${s(r1 - 1)} first; EA = ${s(r1 - 1)}; operand = M[${s(r1 - 1)}] = ${s(M(r1 - 1))}` };
      case 'relative':
        return { ...base, ea: pc + a, operand: M(pc + a), reads: [pc + a], working: `EA = PC + A = ${s(pc)} + ${s(a)} = ${s(pc + a)}; operand = M[${s(pc + a)}] = ${s(M(pc + a))}` };
      case 'indexed':
        return { ...base, ea: xr + a, operand: M(xr + a), reads: [xr + a], working: `EA = XR + A = ${s(xr)} + ${s(a)} = ${s(xr + a)}; operand = M[${s(xr + a)}] = ${s(M(xr + a))}` };
    }
  });
  // An address below 0 (or a pointer read from below 0) does not exist.
  const rows: AddrModeRow[] = raw.map((x) => {
    const bad = x.reads.find((addr) => addr < 0);
    if (bad === undefined) return { ...x, invalid: false };
    return { ...x, operand: 0, invalid: true, working: `EA = ${s(bad)} is below 0, which is not a memory address, so this mode cannot be used with these values` };
  });
  const chosen = rows.find((x) => x.id === input.mode)!;
  const answer = chosen.invalid ? `${chosen.name}: the effective address would be ${s(chosen.reads.find((x) => x < 0)!)}, which is not a memory address.` : `${chosen.name}: ${chosen.ea === null ? 'no memory access' : `effective address ${s(chosen.ea)}`}, operand ${s(chosen.operand)}${chosen.r1After !== r1 ? `, and R1 becomes ${s(chosen.r1After)}` : ''}.`;
  return { input, rows, chosen, answer };
}
