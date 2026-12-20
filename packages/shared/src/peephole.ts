/**
 * Peephole optimisation of simple target code, pass after pass until nothing changes.
 * Instructions (two-address, destination last): MOV s, d (d = s); ADD s, d (d = d + s); SUB s, d
 * (d = d − s); MUL s, d (d = d × s); JMP L; JZ x, L and JNZ x, L (jump if x is or is not 0); HALT;
 * and labels "L:". An operand is a register R0…R7, a variable name or an immediate #n.
 * Rules, applied in this order on each pass:
 *   1 redundant load/store: MOV a, b straight after MOV b, a (and not the target of a jump);
 *   2 self copy: MOV a, a;
 *   3 algebraic identity: ADD #0, x / SUB #0, x / MUL #1, x;
 *   4 strength reduction: MUL #2ᵏ, x becomes SHL #k, x (x shifted left k places);
 *   5 jump chaining: a jump to a label whose first instruction is JMP L2 goes straight to L2;
 *   6 jump to the next line: JMP L right before L:;
 *   7 unreachable code: lines after JMP or HALT up to the next label;
 *   8 unused label: a label no jump names.
 * Deterministic, no AI.
 */

export const PEEPHOLE_LIMITS = { maxLines: 40, maxPasses: 10 } as const;

export type PeepOp = 'MOV' | 'ADD' | 'SUB' | 'MUL' | 'SHL' | 'JMP' | 'JZ' | 'JNZ' | 'HALT' | 'LABEL';

export interface PeepLine {
  op: PeepOp;
  /** Operands: for MOV/ADD/SUB/MUL/SHL [src, dst]; JMP [label]; JZ/JNZ [x, label]; LABEL [name]. */
  args: string[];
}

export interface PeepChange {
  pass: number;
  rule: number;
  ruleName: string;
  /** The line as text before, and after (empty when deleted). */
  before: string;
  after: string;
  note: string;
}

export interface PeepPass {
  pass: number;
  code: string[];
  changes: number;
}

export interface PeepholeResult {
  input: PeepLine[];
  passes: PeepPass[];
  changes: PeepChange[];
  output: PeepLine[];
  /** Instructions (labels not counted) before and after. */
  before: number;
  after: number;
  answer: string;
}

export const PEEPHOLE_RULES = ['', 'redundant load/store', 'self copy', 'algebraic identity', 'strength reduction', 'jump chaining', 'jump to the next line', 'unreachable code', 'unused label'] as const;

export function peepText(l: PeepLine): string {
  if (l.op === 'LABEL') return `${l.args[0]}:`;
  if (l.op === 'HALT') return 'HALT';
  return `${l.op} ${l.args.join(', ')}`;
}

const isReg = (s: string) => /^R[0-7]$/.test(s);
const isImm = (s: string) => /^#-?\d+$/.test(s);
const isVar = (s: string) => /^[a-z_][a-z0-9_]*$/i.test(s) && !/^R\d+$/.test(s);
const isLabelName = (s: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);

export function parsePeephole(text: string): { values?: PeepLine[]; error?: string } {
  const raw = text
    .split(/\n|;/)
    .map((s) => s.replace(/\/\/.*$/, '').trim())
    .filter(Boolean);
  if (!raw.length) return { error: 'Type some code, one instruction per line, such as MOV a, R0.' };
  const lines: PeepLine[] = [];
  for (const [i, s] of raw.entries()) {
    const n = i + 1;
    // "L1: MOV a, R0" puts a label and an instruction on one line.
    const lab = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(s);
    let body = s;
    if (lab) {
      lines.push({ op: 'LABEL', args: [lab[1]!] });
      body = lab[2]!;
      if (!body) continue;
    }
    const m = /^([A-Za-z]+)\s*(.*)$/.exec(body);
    const op = m?.[1]!.toUpperCase() as PeepOp | undefined;
    const args = m && m[2]!.trim() ? m[2]!.split(',').map((a) => a.trim()) : [];
    if (!op || !['MOV', 'ADD', 'SUB', 'MUL', 'SHL', 'JMP', 'JZ', 'JNZ', 'HALT'].includes(op)) return { error: `Line ${n}: "${body}" is not an instruction. Use MOV, ADD, SUB, MUL, JMP, JZ, JNZ, HALT or a label such as L1:.` };
    if (op === 'HALT') {
      if (args.length) return { error: `Line ${n}: HALT takes no operands.` };
    } else if (op === 'JMP') {
      if (args.length !== 1 || !isLabelName(args[0]!)) return { error: `Line ${n}: JMP needs one label, such as JMP L1.` };
    } else if (op === 'JZ' || op === 'JNZ') {
      if (args.length !== 2 || !(isReg(args[0]!) || isVar(args[0]!)) || !isLabelName(args[1]!)) return { error: `Line ${n}: ${op} needs a register or variable and a label, such as ${op} R0, L1.` };
    } else {
      if (args.length !== 2) return { error: `Line ${n}: ${op} needs a source and a destination, such as ${op} a, R0.` };
      const [src, dst] = args as [string, string];
      if (!(isReg(src) || isVar(src) || isImm(src))) return { error: `Line ${n}: "${src}" is not a register (R0 to R7), a variable or a number such as #4.` };
      if (!(isReg(dst) || isVar(dst))) return { error: `Line ${n}: the destination "${dst}" must be a register or a variable.` };
    }
    lines.push({ op, args });
  }
  const instr = lines.filter((l) => l.op !== 'LABEL').length;
  if (instr > PEEPHOLE_LIMITS.maxLines) return { error: `Use at most ${PEEPHOLE_LIMITS.maxLines} instructions.` };
  const labels = lines.filter((l) => l.op === 'LABEL').map((l) => l.args[0]!);
  const dup = labels.find((l, i) => labels.indexOf(l) !== i);
  if (dup) return { error: `The label ${dup} is defined twice.` };
  for (const l of lines) {
    const target = l.op === 'JMP' ? l.args[0] : l.op === 'JZ' || l.op === 'JNZ' ? l.args[1] : undefined;
    if (target && !labels.includes(target)) return { error: `There is a jump to ${target}, but no line is labelled ${target}:.` };
  }
  return { values: lines };
}

const target = (l: PeepLine) => (l.op === 'JMP' ? l.args[0] : l.op === 'JZ' || l.op === 'JNZ' ? l.args[1] : undefined);

/** One pass over the code; returns the new code and the changes made. */
function onePass(code: PeepLine[], pass: number): { code: PeepLine[]; changes: PeepChange[] } {
  const changes: PeepChange[] = [];
  const out: PeepLine[] = [];
  const add = (rule: number, before: PeepLine, after: PeepLine | null, note: string) => changes.push({ pass, rule, ruleName: PEEPHOLE_RULES[rule]!, before: peepText(before), after: after ? peepText(after) : '', note });
  // Where each label leads: its first instruction (skipping other labels).
  const firstAfter = (name: string): PeepLine | undefined => {
    const i = code.findIndex((l) => l.op === 'LABEL' && l.args[0] === name);
    for (let k = i + 1; k < code.length; k++) if (code[k]!.op !== 'LABEL') return code[k];
    return undefined;
  };
  let unreachable = false;
  for (let i = 0; i < code.length; i++) {
    const l = code[i]!;
    const prev = out[out.length - 1];
    if (l.op === 'LABEL') {
      unreachable = false;
      const used = code.some((x) => target(x) === l.args[0]);
      if (!used) {
        add(8, l, null, `No jump goes to ${l.args[0]}, so the label can go (which may let other rules apply).`);
        continue;
      }
      out.push(l);
      continue;
    }
    if (unreachable) {
      add(7, l, null, 'Nothing can reach this line: it follows a JMP or HALT and has no label.');
      continue;
    }
    if (l.op === 'MOV' && prev && prev.op === 'MOV' && prev.args[0] === l.args[1] && prev.args[1] === l.args[0]) {
      add(1, l, null, `After ${peepText(prev)}, ${l.args[0]} and ${l.args[1]} already hold the same value.`);
      continue;
    }
    if (l.op === 'MOV' && l.args[0] === l.args[1]) {
      add(2, l, null, 'Copying a value onto itself changes nothing.');
      continue;
    }
    if ((l.op === 'ADD' || l.op === 'SUB') && l.args[0] === '#0') {
      add(3, l, null, `${l.op === 'ADD' ? 'Adding' : 'Subtracting'} 0 changes nothing.`);
      continue;
    }
    if (l.op === 'MUL' && l.args[0] === '#1') {
      add(3, l, null, 'Multiplying by 1 changes nothing.');
      continue;
    }
    if (l.op === 'MUL' && isImm(l.args[0]!)) {
      const v = Number(l.args[0]!.slice(1));
      const k = Math.log2(v);
      if (v > 1 && Number.isInteger(k)) {
        const nl: PeepLine = { op: 'SHL', args: [`#${k}`, l.args[1]!] };
        add(4, l, nl, `Multiplying by ${v} = 2^${k} is a shift left by ${k}, which is cheaper.`);
        out.push(nl);
        continue;
      }
    }
    const t = target(l);
    if (t) {
      const first = firstAfter(t);
      if (first && first.op === 'JMP' && first.args[0] !== t) {
        const nl: PeepLine = l.op === 'JMP' ? { op: 'JMP', args: [first.args[0]!] } : { op: l.op, args: [l.args[0]!, first.args[0]!] };
        add(5, l, nl, `${t} only jumps on to ${first.args[0]}, so jump there directly.`);
        out.push(nl);
        if (l.op === 'JMP') unreachable = true;
        continue;
      }
      if (l.op === 'JMP') {
        // Jump to the very next line: only labels lie between.
        let k = i + 1;
        let next = false;
        while (k < code.length && code[k]!.op === 'LABEL') {
          if (code[k]!.args[0] === t) next = true;
          k++;
        }
        if (next) {
          add(6, l, null, `${t}: is the next line anyway.`);
          continue;
        }
      }
    }
    out.push(l);
    if (l.op === 'JMP' || l.op === 'HALT') unreachable = true;
  }
  return { code: out, changes };
}

export function solvePeephole(input: PeepLine[]): PeepholeResult {
  let code = input;
  const passes: PeepPass[] = [];
  const changes: PeepChange[] = [];
  for (let p = 1; p <= PEEPHOLE_LIMITS.maxPasses; p++) {
    const r = onePass(code, p);
    if (!r.changes.length) break;
    code = r.code;
    changes.push(...r.changes);
    passes.push({ pass: p, code: code.map(peepText), changes: r.changes.length });
  }
  const count = (c: PeepLine[]) => c.filter((l) => l.op !== 'LABEL').length;
  const before = count(input);
  const after = count(code);
  const byRule = PEEPHOLE_RULES.map((name, i) => ({ name, n: changes.filter((c) => c.rule === i).length })).filter((x) => x.n);
  const answer = changes.length
    ? `${changes.length} change${changes.length === 1 ? '' : 's'} in ${passes.length} pass${passes.length === 1 ? '' : 'es'} (${byRule.map((x) => `${x.name} × ${x.n}`).join(', ')}) ${changes.length === 1 ? 'takes' : 'take'} the code from ${before} to ${after} instruction${after === 1 ? '' : 's'}.`
    : `No rule applies: the ${before} instruction${before === 1 ? '' : 's'} are already as short as these peephole rules can make them.`;
  return { input, passes, changes, output: code, before, after, answer };
}

/** Run code on an initial state (for checking); returns the final variables or undefined if it runs too long. */
export function runPeephole(code: PeepLine[], init: Record<string, number>, maxSteps = 2000): Record<string, number> | undefined {
  const st: Record<string, number> = { ...init };
  const val = (a: string) => (isImm(a) ? Number(a.slice(1)) : (st[a] ?? 0));
  const where = new Map<string, number>();
  code.forEach((l, i) => l.op === 'LABEL' && where.set(l.args[0]!, i));
  let pc = 0;
  for (let steps = 0; steps < maxSteps; steps++) {
    if (pc >= code.length) return st;
    const l = code[pc]!;
    pc++;
    const [a, b] = l.args as [string, string];
    switch (l.op) {
      case 'MOV':
        st[b] = val(a);
        break;
      case 'ADD':
        st[b] = val(b) + val(a);
        break;
      case 'SUB':
        st[b] = val(b) - val(a);
        break;
      case 'MUL':
        st[b] = val(b) * val(a);
        break;
      case 'SHL':
        st[b] = val(b) * 2 ** val(a);
        break;
      case 'JMP':
        pc = where.get(a)!;
        break;
      case 'JZ':
        if (val(a) === 0) pc = where.get(b)!;
        break;
      case 'JNZ':
        if (val(a) !== 0) pc = where.get(b)!;
        break;
      case 'HALT':
        return st;
      default:
        break;
    }
  }
  return undefined;
}
