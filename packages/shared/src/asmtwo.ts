/**
 * A two-pass assembler for the small teaching machine used in many system-programming courses:
 * every instruction and every data word takes one address.
 *   Pass 1: walk down the program with a location counter, building the symbol and literal tables.
 *   Pass 2: use the tables to write machine code as opcode, register, address.
 * Labels end with a colon (LOOP: ADD AREG, ONE). Deterministic, no AI.
 */

export const ASMTWO_LIMITS = { maxLines: 30, maxAddress: 999 } as const;

export const ASMTWO_OPCODES: Record<string, number> = { STOP: 0, ADD: 1, SUB: 2, MULT: 3, MOVER: 4, MOVEM: 5, COMP: 6, BC: 7, DIV: 8, READ: 9, PRINT: 10 };
export const ASMTWO_REGS: Record<string, number> = { AREG: 1, BREG: 2, CREG: 3, DREG: 4 };
export const ASMTWO_CONDS: Record<string, number> = { LT: 1, LE: 2, EQ: 3, GT: 4, GE: 5, ANY: 6 };
const DIRECTIVES = ['START', 'END', 'LTORG', 'DS', 'DC'];

export interface AsmLine {
  /** Line number as typed, from 1. */
  line: number;
  label: string;
  op: string;
  /** Register or condition, if any. */
  first: string;
  operand: string;
  text: string;
}

export interface AsmSymbol {
  name: string;
  address: number;
}

export interface AsmLiteral {
  value: number;
  address: number;
  pool: number;
}

export interface AsmStep {
  pass: 1 | 2;
  line: AsmLine;
  /** Location counter before the line; null for START. */
  lc: number | null;
  /** Machine code written by this line in pass 2. */
  code: string[];
  symbols: AsmSymbol[];
  literals: { value: number; address: number | null }[];
  note: string;
}

export interface AsmCode {
  address: number;
  code: string;
  from: string;
}

export interface AsmTwoResult {
  source: string;
  lines: AsmLine[];
  steps: AsmStep[];
  symbols: AsmSymbol[];
  literals: AsmLiteral[];
  code: AsmCode[];
  start: number;
  /** First address after the program. */
  end: number;
  /** Symbols used on an earlier line than the one that defines them. */
  forward: string[];
  answer: string;
}

export const ASMTWO_EXAMPLES = [
  { label: 'Add two numbers', source: 'START 100\nREAD A\nREAD B\nMOVER AREG, A\nADD AREG, B\nMOVEM AREG, SUM\nPRINT SUM\nSTOP\nA: DS 1\nB: DS 1\nSUM: DS 1\nEND' },
  { label: 'Loop with a branch', source: "START 200\nREAD N\nMOVER BREG, ='1'\nMOVEM BREG, I\nAGAIN: MULT BREG, I\nMOVER CREG, I\nADD CREG, ='1'\nMOVEM CREG, I\nCOMP CREG, N\nBC LE, AGAIN\nMOVEM BREG, RESULT\nPRINT RESULT\nSTOP\nN: DS 1\nRESULT: DS 1\nI: DS 1\nEND" },
  { label: 'Two literal pools', source: "START 300\nMOVER AREG, ='5'\nADD AREG, ='7'\nLTORG\nNEXT: SUB AREG, ='5'\nMOVEM AREG, OUT\nSTOP\nOUT: DS 3\nTEN: DC '10'\nEND" },
] as const;

const pad = (v: number, k: number) => String(v).padStart(k, '0');

export function asmWord(op: number, reg: number, address: number): string {
  return `${pad(op, 2)} ${reg} ${pad(address, 3)}`;
}

/** Whole number inside ='5' or '5', or null. */
function quoted(s: string): number | null {
  const m = /^['’‘](\d{1,3})['’‘]$/.exec(s);
  return m ? Number(m[1]) : null;
}

export function parseAsmTwo(source: string): { values?: AsmLine[]; error?: string } {
  const out: AsmLine[] = [];
  const raw = source.split('\n');
  const defined = new Map<string, number>();
  const uses: { name: string; line: number }[] = [];
  let lc = 0;
  let pending = new Set<number>();
  for (const [i, full] of raw.entries()) {
    let text = full.trim().toUpperCase();
    if (!text) continue;
    const at = `Line ${i + 1}: `;
    if (out.length >= ASMTWO_LIMITS.maxLines) return { error: `Use at most ${ASMTWO_LIMITS.maxLines} lines.` };
    if (out.at(-1)?.op === 'END') return { error: `${at}nothing may follow END.` };
    let label = '';
    const m = /^([^\s:]+)\s*:\s*(.*)$/.exec(text);
    if (m) {
      label = m[1]!;
      text = m[2]!;
      if (!/^[A-Z][A-Z0-9]{0,7}$/.test(label)) return { error: `${at}"${label}" is not a label. Use a letter, then up to 7 letters or digits.` };
      if (label in ASMTWO_OPCODES || label in ASMTWO_REGS || label in ASMTWO_CONDS || DIRECTIVES.includes(label)) return { error: `${at}"${label}" is a reserved word, so it cannot be a label.` };
      if (defined.has(label)) return { error: `${at}the label ${label} is already defined on line ${defined.get(label)}.` };
    }
    const [op = '', ...restParts] = text.split(/\s+/);
    const args = restParts
      .join(' ')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!op) return { error: `${at}the label ${label} needs an instruction after it.` };
    if (!out.length && op !== 'START') return { error: 'The first line is START and an address, such as START 100.' };
    const line: AsmLine = { line: i + 1, label, op, first: '', operand: '', text: '' };
    let size = 0;
    if (DIRECTIVES.includes(op)) {
      if (label && op !== 'DS' && op !== 'DC') return { error: `${at}${op} does not take a label.` };
      if (op === 'START') {
        if (out.length) return { error: `${at}START belongs only on the first line.` };
        if (args.length !== 1 || !/^\d{1,3}$/.test(args[0]!)) return { error: `${at}START needs an address from 0 to ${ASMTWO_LIMITS.maxAddress}.` };
        lc = Number(args[0]);
        line.operand = String(lc);
      } else if (op === 'DS' || op === 'DC') {
        if (!label) return { error: `${at}${op} needs a label, such as X: ${op} ${op === 'DS' ? '1' : "'5'"}.` };
        const v = op === 'DS' ? (/^\d{1,3}$/.test(args[0] ?? '') ? Number(args[0]) : null) : quoted(args[0] ?? '');
        if (args.length !== 1 || v === null || (op === 'DS' && v < 1)) return { error: op === 'DS' ? `${at}DS needs a number of words from 1 to 999.` : `${at}DC needs a value in quotes from '0' to '999'.` };
        size = op === 'DS' ? v : 1;
        line.operand = op === 'DS' ? String(v) : `'${v}'`;
      } else {
        if (args.length) return { error: `${at}${op} takes nothing after it.` };
        size = pending.size;
        pending = new Set();
      }
    } else if (op in ASMTWO_OPCODES) {
      size = 1;
      const want = op === 'STOP' ? 0 : op === 'READ' || op === 'PRINT' ? 1 : 2;
      if (args.length !== want) return { error: want === 0 ? `${at}STOP takes nothing after it.` : want === 1 ? `${at}${op} needs one name, such as ${op} X.` : `${at}${op} needs ${op === 'BC' ? 'a condition and a label, such as BC ANY, NEXT' : `a register and an operand, such as ${op} AREG, X`}.` };
      if (want === 2) {
        const table = op === 'BC' ? ASMTWO_CONDS : ASMTWO_REGS;
        if (!(args[0]! in table)) return { error: `${at}"${args[0]}" is not a ${op === 'BC' ? 'condition' : 'register'}. Use ${Object.keys(table).join(', ')}.` };
        line.first = args[0]!;
      }
      if (want > 0) {
        const operand = args[want - 1]!;
        if (operand.startsWith('=')) {
          const v = quoted(operand.slice(1).trim());
          if (v === null) return { error: `${at}a literal looks like ='5', with a value from 0 to 999.` };
          if (op === 'BC' || op === 'READ' || op === 'MOVEM') return { error: `${at}${op} cannot use a literal, because ${op === 'BC' ? 'a branch goes to a label' : 'it would overwrite a constant'}.` };
          pending.add(v);
          line.operand = `='${v}'`;
        } else {
          if (!/^[A-Z][A-Z0-9]{0,7}$/.test(operand)) return { error: `${at}"${operand}" is not a name or a literal.` };
          uses.push({ name: operand, line: i + 1 });
          line.operand = operand;
        }
      }
    } else return { error: `${at}"${op}" is not an instruction. ${text.includes(' ') ? 'Put a colon after a label. ' : ''}Use ${Object.keys(ASMTWO_OPCODES).join(', ')}, or ${DIRECTIVES.join(', ')}.` };
    if (label) defined.set(label, i + 1);
    lc += size;
    if (lc > ASMTWO_LIMITS.maxAddress + 1) return { error: `${at}the program runs past address ${ASMTWO_LIMITS.maxAddress}.` };
    const args2 = [line.first, line.operand].filter(Boolean).join(', ');
    line.text = `${label ? `${label}: ` : ''}${op}${args2 ? ` ${args2}` : ''}`;
    out.push(line);
  }
  if (!out.length) return { error: 'Type a program that begins with START and finishes with END.' };
  if (out.at(-1)!.op !== 'END') return { error: 'The last line must be END.' };
  const missing = uses.find((u) => !defined.has(u.name));
  if (missing) return { error: `Line ${missing.line}: ${missing.name} is used but never defined.` };
  return { values: out };
}

export function solveAsmTwo(lines: AsmLine[]): AsmTwoResult {
  const symbols: AsmSymbol[] = [];
  const literals: { value: number; address: number | null; pool: number }[] = [];
  const steps: AsmStep[] = [];
  const at: number[] = [];
  let lc = 0;
  let pool = 1;
  const snap = () => ({ symbols: symbols.map((s) => ({ ...s })), literals: literals.map((l) => ({ value: l.value, address: l.address })) });
  for (const line of lines) {
    const { op, label, operand } = line;
    const notes: string[] = [];
    const before = lc;
    at.push(before);
    if (op === 'START') {
      lc = Number(operand);
      notes.push(`The location counter (LC) starts at ${lc}.`);
    } else {
      if (label) {
        symbols.push({ name: label, address: lc });
        notes.push(`${label} goes into the symbol table with address ${lc}.`);
      }
      if (op === 'LTORG' || op === 'END') {
        const waiting = literals.filter((l) => l.address === null);
        for (const l of waiting) l.address = lc++;
        notes.push(waiting.length ? `The waiting literals get addresses: ${waiting.map((l) => `='${l.value}' at ${l.address}`).join(', ')}.` : 'No literal is waiting for an address.');
        pool++;
      } else {
        if (operand.startsWith('=')) {
          const value = Number(operand.slice(2, -1));
          if (literals.some((l) => l.pool === pool && l.value === value)) notes.push(`${operand} is already in this literal pool.`);
          else {
            literals.push({ value, address: null, pool });
            notes.push(`${operand} joins the literal table, with no address yet.`);
          }
        }
        const size = op === 'DS' ? Number(operand) : 1;
        lc += size;
        notes.push(op === 'DS' ? `${size} word${size === 1 ? ' is' : 's are'} reserved, so LC becomes ${lc}.` : `One word, so LC becomes ${lc}.`);
      }
      if (op === 'END') notes.push('Pass 1 is finished: every name has an address.');
    }
    steps.push({ pass: 1, line, lc: op === 'START' ? null : before, code: [], ...snap(), note: notes.join(' ') });
  }
  const end = lc;
  const code: AsmCode[] = [];
  const address = new Map(symbols.map((s) => [s.name, s.address]));
  const done = snap();
  const forward: string[] = [];
  const definedAt = new Map(lines.filter((l) => l.label).map((l) => [l.label, l.line]));
  pool = 1;
  for (const [i, line] of lines.entries()) {
    const { op, first, operand } = line;
    const here = at[i]!;
    const mine: AsmCode[] = [];
    let note: string;
    if (op === 'START') note = 'START writes no code; it only says where the program is loaded.';
    else if (op === 'DS') note = `DS only reserves space, so nothing is written at ${here}${Number(operand) > 1 ? ` to ${here + Number(operand) - 1}` : ''}.`;
    else if (op === 'DC') {
      mine.push({ address: here, code: asmWord(0, 0, Number(operand.slice(1, -1))), from: line.text });
      note = `The constant ${operand.slice(1, -1)} is written at ${here}.`;
    } else if (op === 'LTORG' || op === 'END') {
      const own = literals.filter((l) => l.pool === pool);
      for (const l of own) mine.push({ address: l.address!, code: asmWord(0, 0, l.value), from: `='${l.value}'` });
      note = own.length ? `The literal pool is written here: ${own.map((l) => `${l.value} at ${l.address}`).join(', ')}.` : 'No literal is written here.';
      if (op === 'END') note += ' The machine code is complete.';
      pool++;
    } else {
      const reg = op === 'BC' ? ASMTWO_CONDS[first]! : (ASMTWO_REGS[first] ?? 0);
      const parts = [`${op} is opcode ${pad(ASMTWO_OPCODES[op]!, 2)}`];
      let target = 0;
      if (first) parts.push(`${first} is ${reg}`);
      if (operand) {
        target = operand.startsWith('=') ? literals.find((l) => l.pool === pool && l.value === Number(operand.slice(2, -1)))!.address! : address.get(operand)!;
        parts.push(`${operand} is at ${pad(target, 3)}`);
        if (!operand.startsWith('=') && definedAt.get(operand)! > line.line && !forward.includes(operand)) forward.push(operand);
      }
      const word = asmWord(ASMTWO_OPCODES[op]!, reg, target);
      mine.push({ address: here, code: word, from: line.text });
      note = `${parts.join(', ')}. The word at ${here} is ${word}.`;
    }
    code.push(...mine);
    steps.push({ pass: 2, line, lc: op === 'START' ? null : here, code: mine.map((x) => x.code), ...done, note });
  }
  const start = Number(lines[0]!.operand);
  const words = end - start;
  const names = `${symbols.length} symbol${symbols.length === 1 ? '' : 's'}`;
  const lits = literals.length ? ` and ${literals.length} literal${literals.length === 1 ? '' : 's'}` : '';
  const answer = words ? `The program fills addresses ${start} to ${end - 1} (${words} word${words === 1 ? '' : 's'}), with ${names}${lits}.` : 'The program is empty: it takes no memory.';
  return { source: lines.map((l) => l.text).join('\n'), lines, steps, symbols, literals: literals.map((l) => ({ value: l.value, address: l.address!, pool: l.pool })), code, start, end, forward, answer };
}

/** Runs machine words on the teaching machine (used to check the assembler). Returns what is printed. */
export function runAsmTwo(r: AsmTwoResult, input: number[], maxSteps = 5000): number[] {
  const mem = new Map(r.code.map((x) => [x.address, x.code.split(' ').map(Number) as [number, number, number]]));
  const get = (a: number) => mem.get(a)?.[2] ?? 0;
  const reg = [0, 0, 0, 0, 0];
  const out: number[] = [];
  const queue = input.slice();
  let cmp = 0;
  let pc = r.start;
  for (let n = 0; n < maxSteps; n++) {
    const [op, x, a] = mem.get(pc) ?? [0, 0, 0];
    pc++;
    if (op === 0) return out;
    if (op === 1) reg[x]! += get(a);
    else if (op === 2) reg[x]! -= get(a);
    else if (op === 3) reg[x]! *= get(a);
    else if (op === 4) reg[x] = get(a);
    else if (op === 5) mem.set(a, [0, 0, reg[x]!]);
    else if (op === 6) cmp = Math.sign(reg[x]! - get(a));
    else if (op === 7) {
      if ([false, cmp < 0, cmp <= 0, cmp === 0, cmp > 0, cmp >= 0, true][x]) pc = a;
    } else if (op === 8) reg[x] = Math.trunc(reg[x]! / get(a));
    else if (op === 9) mem.set(a, [0, 0, queue.shift() ?? 0]);
    else out.push(get(a));
  }
  return out;
}
