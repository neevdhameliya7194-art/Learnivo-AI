/**
 * Data dependences between instructions and register renaming.
 *   RAW (true): j reads a register that i wrote, i being the latest writer before j;
 *   WAR (anti): j writes a register that i read since that register was last written;
 *   WAW (output): j writes a register whose latest earlier writer is i.
 * Only the nearest dependences are listed: older ones follow from these through a chain.
 * Renaming gives every result a fresh register T1, T2… and points later reads at it, so WAR and
 * WAW (name dependences) disappear and only RAW is left. The longest dependence chain counts the
 * instructions on the longest path when each dependence forces one instruction after another.
 * The first register of an instruction is its destination, except for stores, branches and
 * compares, which only read. Deterministic, no AI.
 */

export const RENAMING_LIMITS = { maxInstructions: 12 } as const;

export type DepKind = 'RAW' | 'WAR' | 'WAW';

export interface RenInstr {
  /** The instruction as typed, tidied: "ADD F6, F0, F8". */
  text: string;
  op: string;
  dest: string | null;
  srcs: string[];
  operands: string[];
}

export interface RenInput {
  instrs: RenInstr[];
}

export interface RenDep {
  /** 1-based instruction numbers, from earlier to later. */
  from: number;
  to: number;
  reg: string;
  kind: DepKind;
}

export interface RenResult {
  input: RenInput;
  deps: RenDep[];
  counts: Record<DepKind, number>;
  /** The renamed code, one line per instruction. */
  renamed: string[];
  /** Where each register written by the code ends up: R1 → T3. */
  finalMap: { reg: string; to: string }[];
  /** Longest dependence chain (instructions) before renaming (all three kinds) and after (RAW only). */
  chainBefore: number;
  chainAfter: number;
  answer: string;
}

const NO_DEST = new Set(['SW', 'SD', 'SB', 'SH', 'ST', 'STR', 'STORE', 'S.D', 'S.S', 'FSW', 'FSD', 'BEQ', 'BNE', 'BEQZ', 'BNEZ', 'BLT', 'BGE', 'BGT', 'BLE', 'BLTZ', 'BGEZ', 'BGTZ', 'BLEZ', 'CMP', 'TST', 'JR', 'OUT', 'PUSH']);
const REG = /\b([RF]\d{1,2})\b/gi;

export function parseRenaming(codeText: string): { values?: RenInput; error?: string } {
  const lines = codeText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type at least one instruction, such as ADD R1, R2, R3.' };
  if (lines.length > RENAMING_LIMITS.maxInstructions) return { error: `Use at most ${RENAMING_LIMITS.maxInstructions} instructions.` };
  const instrs: RenInstr[] = [];
  for (const [i, line] of lines.entries()) {
    const m = /^([A-Za-z][A-Za-z0-9.]{0,7})(?:\s+(.*))?$/.exec(line);
    if (!m) return { error: `Line ${i + 1}: "${line.slice(0, 16)}" is not an instruction. Write it like ADD R1, R2, R3.` };
    const op = m[1]!.toUpperCase();
    const operands = (m[2] ?? '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const regsOf = (s: string) => [...s.matchAll(REG)].map((x) => x[1]!.toUpperCase());
    if (!operands.some((o) => regsOf(o).length)) return { error: `Line ${i + 1}: ${op} uses no register. Name registers R0 to R99 or F0 to F99.` };
    let dest: string | null = null;
    let srcOps = operands;
    if (!NO_DEST.has(op)) {
      if (!/^[RF]\d{1,2}$/.test(operands[0] ?? '')) return { error: `Line ${i + 1}: ${op} needs a destination register first, such as ${op} R1, R2, R3.` };
      dest = operands[0]!;
      srcOps = operands.slice(1);
    }
    const srcs = [...new Set(srcOps.flatMap(regsOf))];
    instrs.push({ text: `${op}${operands.length ? ' ' + operands.join(', ') : ''}`, op, dest, srcs, operands });
  }
  return { values: { instrs } };
}

function longestChain(n: number, edges: { from: number; to: number }[]): number {
  const level = Array.from({ length: n + 1 }, () => 1);
  for (let j = 1; j <= n; j++) for (const e of edges) if (e.to === j) level[j] = Math.max(level[j]!, level[e.from]! + 1);
  return n ? Math.max(...level.slice(1)) : 0;
}

export function solveRenaming(input: RenInput): RenResult {
  const { instrs } = input;
  const deps: RenDep[] = [];
  const lastWriter = new Map<string, number>();
  const readersSince = new Map<string, number[]>();
  for (const [k, ins] of instrs.entries()) {
    const j = k + 1;
    for (const r of ins.srcs) {
      const w = lastWriter.get(r);
      if (w !== undefined) deps.push({ from: w, to: j, reg: r, kind: 'RAW' });
    }
    if (ins.dest) {
      const r = ins.dest;
      for (const i of readersSince.get(r) ?? []) if (i !== j) deps.push({ from: i, to: j, reg: r, kind: 'WAR' });
      const w = lastWriter.get(r);
      if (w !== undefined) deps.push({ from: w, to: j, reg: r, kind: 'WAW' });
    }
    // Reads happen before the write of the same instruction.
    for (const r of ins.srcs) readersSince.set(r, [...(readersSince.get(r) ?? []), j]);
    if (ins.dest) {
      lastWriter.set(ins.dest, j);
      readersSince.set(ins.dest, []);
    }
  }
  const order: Record<DepKind, number> = { RAW: 0, WAR: 1, WAW: 2 };
  deps.sort((a, b) => a.from - b.from || a.to - b.to || order[a.kind] - order[b.kind] || a.reg.localeCompare(b.reg));
  const counts: Record<DepKind, number> = { RAW: 0, WAR: 0, WAW: 0 };
  for (const d of deps) counts[d.kind]++;

  const map = new Map<string, string>();
  let fresh = 0;
  const renamed = instrs.map((ins) => {
    const swap = (s: string) => s.replace(REG, (r) => map.get(r.toUpperCase()) ?? r.toUpperCase());
    if (!ins.dest) return `${ins.op} ${ins.operands.map(swap).join(', ')}`;
    const rest = ins.operands.slice(1).map(swap);
    const t = `T${++fresh}`;
    map.set(ins.dest, t);
    return `${ins.op} ${[t, ...rest].join(', ')}`;
  });
  const finalMap = [...map.entries()].map(([reg, to]) => ({ reg, to })).sort((a, b) => a.reg.localeCompare(b.reg, 'en', { numeric: true }));
  const n = instrs.length;
  const chainBefore = longestChain(n, deps);
  const chainAfter = longestChain(
    n,
    deps.filter((d) => d.kind === 'RAW'),
  );
  const pl = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const falseDeps = counts.WAR + counts.WAW;
  const answer = falseDeps
    ? `${counts.RAW} RAW, ${counts.WAR} WAR and ${counts.WAW} WAW. Renaming removes the ${falseDeps} name dependence${falseDeps === 1 ? '' : 's'}, ${chainAfter < chainBefore ? `cutting the longest chain from ${pl(chainBefore, 'instruction')} to ${chainAfter}` : `though the longest chain stays ${pl(chainBefore, 'instruction')}`}.`
    : `${counts.RAW} RAW and no WAR or WAW, so renaming changes no order: the longest chain stays ${pl(chainBefore, 'instruction')}.`;
  return { input, deps, counts, renamed, finalMap, chainBefore, chainAfter, answer };
}
