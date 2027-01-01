/**
 * A two-pass macro processor. Pass 1 takes the definitions out of the program: each macro gets a
 * row in the macro name table (MNT) and its body goes into the macro definition table (MDT), with
 * the parameters replaced by their numbers #1, #2, … and closed by MEND. Pass 2 copies the rest and
 * replaces each call by the body, filling the numbers from the argument list array (ALA). A body may
 * call other macros; a macro that leads back to itself would never end and is refused.
 * Deterministic, no AI.
 */

export const MACROPROC_LIMITS = { lines: 40, macros: 5, params: 4, output: 60, width: 30 } as const;

export interface MacroDef {
  name: string;
  params: { name: string; preset: string | null }[];
  /** Body with #1, #2, … in place of the parameters. */
  body: string[];
  /** First line of the body in the MDT, from 1. */
  start: number;
}

export interface MacroProcInput {
  macros: MacroDef[];
  program: string[];
}

export interface MacroProcFields {
  text: string;
}

export interface MacroCall {
  line: string;
  macro: string;
  /** 1 for a call in the program, 2 for a call inside that macro, … */
  depth: number;
  args: string[];
  /** Lines of the output that this call made: from (included) to (not included). */
  from: number;
  to: number;
  note: string;
}

export interface MacroProcResult {
  input: MacroProcInput;
  /** MDT, one line after another. */
  mdt: string[];
  calls: MacroCall[];
  output: { text: string; depth: number }[];
  answer: string;
}

export const MACROPROC_EXAMPLES: { label: string; fields: MacroProcFields }[] = [
  { label: 'Swap', fields: { text: 'MACRO\nSWAP &A, &B\nMOV AX, &A\nMOV BX, &B\nMOV &A, BX\nMOV &B, AX\nMEND\nSWAP P, Q\nADD P, 1\nSWAP Q, R\nHLT' } },
  { label: 'Default value', fields: { text: 'MACRO\nINCR &X, &BY=1\nMOV AX, &X\nADD AX, &BY\nMOV &X, AX\nMEND\nINCR N\nINCR M, 5\nINCR K, BY=2\nHLT' } },
  { label: 'Macro in a macro', fields: { text: 'MACRO\nSAVE &R\nPUSH &R\nMEND\nMACRO\nENTER &P, &Q\nSAVE &P\nSAVE &Q\nMOV BP, SP\nMEND\nENTER AX, BX\nCALL SORT\nSAVE CX\nHLT' } },
];

const WORD = /^[A-Za-z][A-Za-z0-9_]*$/;
const head = (line: string) => line.split(/\s+/)[0]!;
const pieces = (line: string) => {
  const rest = line.slice(head(line).length).trim();
  return rest ? rest.split(',').map((a) => a.trim()) : [];
};

/** Fills the argument list of a call, or says what is wrong with it. */
function bind(m: MacroDef, line: string): { args?: string[]; error?: string } {
  const args: (string | null)[] = m.params.map((p) => p.preset);
  let place = 0;
  for (const a of pieces(line)) {
    const key = /^([A-Za-z][A-Za-z0-9_]*)=(.*)$/.exec(a);
    if (key) {
      const i = m.params.findIndex((p) => p.name === key[1]);
      if (i < 0) return { error: `"${line}": ${m.name} has no parameter &${key[1]}.` };
      if (key[2]) args[i] = key[2];
      continue;
    }
    if (place >= args.length) return { error: `"${line}" gives more arguments than ${m.name} has parameters (${args.length}).` };
    if (a) args[place] = a;
    place++;
  }
  const missing = args.findIndex((a) => a === null);
  if (missing >= 0) return { error: `"${line}" gives no value for &${m.params[missing]!.name}, and it has no default.` };
  return { args: args as string[] };
}

export function parseMacroProc(f: MacroProcFields): { values?: MacroProcInput; error?: string } {
  const L = MACROPROC_LIMITS;
  const lines = f.text.split(/\n/).map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (!lines.length) return { error: 'Type a program.' };
  if (lines.length > L.lines) return { error: `Use at most ${L.lines} lines.` };
  const long = lines.find((l) => l.length > L.width);
  if (long) return { error: `"${long.slice(0, 16)}…" is longer than ${L.width} characters.` };
  const macros: MacroDef[] = [];
  const program: string[] = [];
  let start = 1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === 'MEND') return { error: 'There is a MEND without a MACRO before it.' };
    if (lines[i] !== 'MACRO') {
      if (lines[i]!.includes('&')) return { error: `"${lines[i]}": a parameter with & can only be used inside a macro.` };
      program.push(lines[i]!);
      continue;
    }
    const end = lines.indexOf('MEND', i);
    if (end < 0) return { error: 'A MACRO has no MEND to close it.' };
    const inside = lines.slice(i + 1, end);
    if (inside.includes('MACRO')) return { error: 'A macro cannot be defined inside another one here. Close the first with MEND.' };
    if (inside.length < 2) return { error: 'A macro needs a line with its name and at least one line of body.' };
    const name = head(inside[0]!);
    if (!WORD.test(name)) return { error: `"${name}" is not a name for a macro.` };
    if (macros.some((m) => m.name === name)) return { error: `${name} is defined twice.` };
    const params: MacroDef['params'] = [];
    for (const p of pieces(inside[0]!)) {
      const q = /^&([A-Za-z][A-Za-z0-9_]*)(?:=(.*))?$/.exec(p);
      if (!q) return { error: `${name}: write each parameter like &X or &X=1, with commas between them.` };
      if (params.some((o) => o.name === q[1])) return { error: `${name}: the parameter &${q[1]} is there twice.` };
      params.push({ name: q[1]!, preset: q[2] || null });
    }
    if (params.length > L.params) return { error: `${name}: use at most ${L.params} parameters.` };
    let wrong = '';
    const body = inside.slice(1).map((l) => l.replace(/&([A-Za-z][A-Za-z0-9_]*)/g, (all, w: string) => {
      const k = params.findIndex((p) => p.name === w);
      if (k < 0) wrong = all;
      return `#${k + 1}`;
    }));
    if (wrong) return { error: `${name}: ${wrong} is used in the body, but it is not a parameter.` };
    macros.push({ name, params, body, start });
    start += body.length + 1;
    i = end;
  }
  if (macros.length > L.macros) return { error: `Use at most ${L.macros} macros.` };
  if (!macros.length) return { error: 'Define a macro: MACRO, a line with its name, the body, MEND.' };
  if (!program.length) return { error: 'After the macros, type a program that uses them.' };
  const find = (l: string) => macros.find((m) => m.name === head(l));
  // Every call must fit, and no macro may lead back to itself.
  for (const [lines, owner] of [[program, null] as const, ...macros.map((m) => [m.body, m] as const)]) {
    for (const l of lines) {
      const m = find(l);
      const bad = m && bind(m, l).error;
      if (bad) return { error: owner ? bad.replace(/#(\d)/g, (_, k: string) => `&${owner.params[Number(k) - 1]!.name}`) : bad };
    }
  }
  const sizes = new Map<string, number>();
  const open: string[] = [];
  let loop = '';
  const size = (m: MacroDef): number => {
    if (open.includes(m.name)) {
      loop = m.name;
      return 0;
    }
    const known = sizes.get(m.name);
    if (known !== undefined) return known;
    open.push(m.name);
    const s = m.body.reduce((n, l) => n + (find(l) ? size(find(l)!) : 1), 0);
    open.pop();
    sizes.set(m.name, s);
    return s;
  };
  macros.forEach(size);
  if (loop) return { error: `${loop} leads back to itself, so the expansion would never end.` };
  if (program.reduce((n, l) => n + (find(l) ? size(find(l)!) : 1), 0) > L.output) return { error: `The expanded program is longer than ${L.output} lines.` };
  return { values: { macros, program } };
}

export function solveMacroProc(input: MacroProcInput): MacroProcResult {
  const { macros, program } = input;
  const mdt = macros.flatMap((m) => [...m.body, 'MEND']);
  const output: MacroProcResult['output'] = [];
  const calls: MacroCall[] = [];
  const put = (line: string, depth: number) => {
    const m = macros.find((q) => q.name === head(line));
    if (!m) {
      output.push({ text: line, depth });
      return;
    }
    const args = bind(m, line).args!;
    const call: MacroCall = { line, macro: m.name, depth: depth + 1, args, from: output.length, to: 0, note: '' };
    calls.push(call);
    for (const l of m.body) put(l.replace(/#(\d)/g, (_, k: string) => args[Number(k) - 1]!), depth + 1);
    call.to = output.length;
    const list = args.length ? `ALA: ${args.map((a, i) => `#${i + 1} = ${a}`).join(', ')}.` : 'It has no arguments.';
    const made = call.to - call.from;
    call.note = `${line}${depth ? ' (inside another macro)' : ''}: the MNT sends us to MDT line ${m.start}. ${list} It becomes ${made} line${made === 1 ? '' : 's'}.`;
  };
  program.forEach((l) => put(l, 0));
  const answer = calls.length
    ? `${calls.length} macro call${calls.length === 1 ? '' : 's'}: the program goes from ${program.length} line${program.length === 1 ? '' : 's'} to ${output.length}. The MDT holds ${mdt.length} lines.`
    : `No macro is called, so the program keeps its ${program.length} line${program.length === 1 ? '' : 's'}. The MDT holds ${mdt.length} lines.`;
  return { input, mdt, calls, output, answer };
}
