/**
 * Vector processor timing (Hennessy and Patterson's model): vector instructions grouped into
 * convoys, one chime per convoy, chaining, start-up times and strip mining. In-order issue;
 * no code is executed. Deterministic, no AI.
 */

export const VECTORPROC_LIMITS = { maxCode: 12, maxLength: 100000 } as const;

export type VectorUnit = 'mem' | 'add' | 'mul' | 'div';
export const VECTOR_UNITS: Record<VectorUnit, { name: string; startup: number }> = {
  mem: { name: 'load/store', startup: 12 },
  add: { name: 'add', startup: 6 },
  mul: { name: 'multiply', startup: 7 },
  div: { name: 'divide', startup: 20 },
};
const OPS: Record<string, VectorUnit> = { LV: 'mem', SV: 'mem', ADDVV: 'add', ADDVS: 'add', SUBVV: 'add', SUBVS: 'add', MULVV: 'mul', MULVS: 'mul', DIVVV: 'div', DIVVS: 'div' };

export interface VectorInstr {
  text: string;
  unit: VectorUnit;
  dest: string | null;
  reads: string[];
}

export interface VectorInput {
  code: VectorInstr[];
  /** Elements to process. */
  n: number;
  /** Longest vector a register holds. */
  mvl: number;
  /** Loop overhead for each strip, in cycles. */
  overhead: number;
  memPorts: number;
  chaining: boolean;
}

export interface VectorTiming {
  instr: VectorInstr;
  convoy: number;
  /** Cycles after the convoy begins at which this instruction starts. */
  offset: number;
}

export interface VectorResult {
  input: VectorInput;
  convoys: { items: number[]; startup: number; why: string }[];
  timing: VectorTiming[];
  startup: number;
  strips: number;
  cycles: number;
  lines: string[];
  answer: string;
}

export function parseVector(f: { code: string; n: string; mvl: string; overhead: string; memPorts: number; chaining: boolean }): { values?: VectorInput; error?: string } {
  const L = VECTORPROC_LIMITS;
  const lines = f.code.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length || lines.length > L.maxCode) return { error: `Type 1 to ${L.maxCode} vector instructions, one on each line, such as LV V1, Rx.` };
  const code: VectorInstr[] = [];
  for (const [i, line] of lines.entries()) {
    const [op = '', ...args] = line.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
    const name = op.toUpperCase().replace('.D', '').replace('.', '');
    const unit = Object.hasOwn(OPS, name) ? OPS[name]! : null;
    if (!unit) return { error: `Line ${i + 1}: "${op}" is not known. Use LV, SV, ADDVV, ADDVS, SUBVV, SUBVS, MULVV, MULVS, DIVVV or DIVVS.` };
    const want = unit === 'mem' ? 2 : 3;
    if (args.length !== want) return { error: `Line ${i + 1}: ${name} needs ${want} operands, like ${unit === 'mem' ? `${name} V1, Rx` : name.endsWith('VV') ? `${name} V3, V1, V2` : `${name} V2, V1, F0`}.` };
    const regs = args.map((a) => (/^v[0-7]$/i.test(a) ? a.toUpperCase() : null));
    // SV is written both ways round in textbooks: SV Ry, V4 and SV V4, Ry.
    const vectors = unit === 'mem' ? (name === 'SV' ? (regs[0] ? [0] : [1]) : [0]) : name.endsWith('VV') ? [0, 1, 2] : [0, 1];
    if (args.some((_, k) => vectors.includes(k) !== (regs[k] !== null))) return { error: `Line ${i + 1}: ${name} needs ${name === 'SV' ? 'one vector register and one address' : name === 'LV' ? 'a vector register and then an address' : name.endsWith('VV') ? 'three vector registers' : 'two vector registers and then a scalar'}. Vector registers are V0 to V7.` };
    const used = vectors.map((k) => regs[k]!);
    code.push({ text: `${name} ${args.map((a, k) => regs[k] ?? a).join(', ')}`, unit, dest: name === 'SV' ? null : used[0]!, reads: name === 'SV' ? used : used.slice(1) });
  }
  const whole = (s: string) => (/^\d{1,7}$/.test(s.trim()) ? Number(s) : NaN);
  const [n, mvl, overhead] = [whole(f.n), whole(f.mvl), whole(f.overhead)];
  if (!(n >= 1 && n <= L.maxLength)) return { error: `The vector length must be a whole number from 1 to ${L.maxLength}.` };
  if (!(mvl >= 1 && mvl <= 4096)) return { error: 'The longest vector a register holds must be a whole number from 1 to 4096.' };
  if (!(overhead >= 0 && overhead <= 1000)) return { error: 'The loop overhead must be a whole number from 0 to 1000 cycles.' };
  return { values: { code, n, mvl, overhead, memPorts: f.memPorts, chaining: f.chaining } };
}

export function solveVector(input: VectorInput): VectorResult {
  const { code, n, mvl, overhead, memPorts, chaining } = input;
  const convoys: VectorResult['convoys'] = [];
  const timing: VectorTiming[] = [];
  code.forEach((instr, i) => {
    const now = convoys[convoys.length - 1];
    const peers = now ? now.items.map((k) => code[k]!) : [];
    const raw = peers.find((p) => p.dest && instr.reads.includes(p.dest));
    const busy = peers.filter((p) => p.unit === instr.unit).length >= (instr.unit === 'mem' ? memPorts : 1);
    const name = peers.some((p) => instr.dest && (p.dest === instr.dest || p.reads.includes(instr.dest)));
    let why = '';
    if (!now) why = 'the first instruction';
    else if (busy) why = instr.unit === 'mem' && memPorts > 1 ? `all ${memPorts} load/store units are busy` : `the ${VECTOR_UNITS[instr.unit].name} unit is busy`;
    else if (name) why = `${instr.dest} is still in use`;
    else if (raw && !chaining) why = `it needs ${raw.dest}, and there is no chaining`;
    if (why) convoys.push({ items: [], startup: 0, why });
    const convoy = convoys[convoys.length - 1]!;
    // A chained instruction starts when the first element of what it reads comes out.
    const offset = Math.max(0, ...convoy.items.filter((k) => code[k]!.dest && instr.reads.includes(code[k]!.dest!)).map((k) => timing[k]!.offset + VECTOR_UNITS[code[k]!.unit].startup));
    convoy.items.push(i);
    convoy.startup = Math.max(convoy.startup, offset + VECTOR_UNITS[instr.unit].startup);
    timing.push({ instr, convoy: convoys.length - 1, offset });
  });
  const startup = convoys.reduce((s, c) => s + c.startup, 0);
  const strips = Math.ceil(n / mvl);
  const chimes = convoys.length;
  const cycles = strips * (overhead + startup) + n * chimes;
  const per = String(Number((cycles / n).toFixed(2)));
  return {
    input,
    convoys,
    timing,
    startup,
    strips,
    cycles,
    lines: [
      ...convoys.map((c, i) => `Convoy ${i + 1}: ${c.items.map((k) => code[k]!.text).join('; ')}. ${i ? `It starts here because ${c.why}. ` : ''}Start-up ${c.startup} cycles.`),
      `${chimes} convoy${chimes === 1 ? '' : 's'} = ${chimes} chime${chimes === 1 ? '' : 's'}, so about ${chimes} cycle${chimes === 1 ? '' : 's'} for each element. ${chimes === 1 ? `Start-up ${startup}.` : `Start-up together: ${convoys.map((c) => c.startup).join(' + ')} = ${startup}.`}`,
      `Strip mining: ⌈${n}/${mvl}⌉ = ${strips} strip${strips === 1 ? '' : 's'}.`,
      `T = ${strips} × (${overhead} + ${startup}) + ${n} × ${chimes} = ${cycles} cycles, or ${per} an element.`,
    ],
    answer: `${chimes} convoy${chimes === 1 ? '' : 's'}. ${n} elements take ${cycles} cycles, ${per} for each element.`,
  };
}
