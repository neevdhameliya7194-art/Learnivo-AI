/**
 * Functional completeness: which sets of gates can build every Boolean function? Post's theorem
 * says: a set is complete exactly when none of five classes (keeps 0, keeps 1, self-dual, monotone,
 * linear) contains all of its functions. For two inputs the lab also finds a smallest formula for
 * NOT, AND and OR. Deterministic, no AI.
 */

export type PostClass = 'zero' | 'one' | 'dual' | 'mono' | 'linear';

export const POST_CLASSES: { id: PostClass; name: string; short: string }[] = [
  { id: 'zero', name: 'keeps 0', short: 'T0' },
  { id: 'one', name: 'keeps 1', short: 'T1' },
  { id: 'dual', name: 'self-dual', short: 'S' },
  { id: 'mono', name: 'monotone', short: 'M' },
  { id: 'linear', name: 'linear', short: 'L' },
];

export interface PostGate {
  name: string;
  /** Number of inputs, 0 to 3. */
  inputs: number;
  /** The truth table; the first input is the most significant one. */
  table: number[];
}

export interface PostRow {
  gate: PostGate;
  in: Record<PostClass, boolean>;
  why: Record<PostClass, string>;
}

export interface PostResult {
  gates: PostGate[];
  rows: PostRow[];
  complete: boolean;
  /** Classes that contain every gate of the set. */
  traps: PostClass[];
  /** Smallest formulas over the set for some well-known functions; null when there is none. */
  formulas: { name: string; formula: string | null; gates: number }[];
  /** How many of the 16 functions of x and y the set can build. */
  reach: number;
  lines: string[];
  answer: string;
}

const KNOWN: Record<string, string> = {
  '0': '0', '1': '1', NOT: '10', AND: '0001', OR: '0111', NAND: '1110', NOR: '1000', XOR: '0110', XNOR: '1001', IMPLIES: '1101', INHIBIT: '0010', MAJ: '00010111', MUX: '00110101',
};
export const POST_GATE_NAMES = Object.keys(KNOWN);

export function parsePost(text: string): { values?: PostGate[]; error?: string } {
  const words = text.trim().split(/[\s,;]+/).filter(Boolean);
  if (!words.length) return { error: 'Type at least one gate, such as NAND, or AND NOT.' };
  if (words.length > 6) return { error: 'Use at most 6 gates.' };
  const gates: PostGate[] = [];
  for (const w of words) {
    const up = w.toUpperCase();
    const known = KNOWN[up];
    if (known === undefined && !/^[01]+$/.test(w)) return { error: `"${w.slice(0, 12)}" is not a gate that the lab knows. Use ${POST_GATE_NAMES.slice(2).join(', ')}, 0, 1, or a truth table such as 0111.` };
    const table = known ?? w;
    if (![1, 2, 4, 8].includes(table.length)) return { error: `The truth table ${w.slice(0, 12)} has ${w.length} values. It must have 2, 4 or 8.` };
    if (gates.some((g) => g.table.join('') === table)) return { error: `${up} is there twice (the same truth table).` };
    gates.push({ name: known === undefined ? `f${w}` : up, inputs: Math.log2(table.length), table: table.split('').map(Number) });
  }
  return { values: gates };
}

/** Algebraic normal form: which products are in the XOR sum. Index bits stand for inputs. */
export function postAnf(table: number[]): number[] {
  const a = table.slice();
  for (let step = 1; step < a.length; step *= 2) for (let i = 0; i < a.length; i++) if (i & step) a[i]! ^= a[i ^ step]!;
  return a;
}

const LETTERS = ['a', 'b', 'c'];

export function postRow(gate: PostGate): PostRow {
  const { table, inputs, name } = gate;
  const top = table.length - 1;
  const call = (i: number) => `${name}(${i.toString(2).padStart(inputs, '0').split('').join(', ')})`;
  const say = (i: number) => (inputs ? `${call(i)} = ${table[i]}` : `The constant ${name} is always ${table[i]}`);
  const dual = table.findIndex((v, i) => v === table[top - i]);
  let mono: [number, number] | null = null;
  for (let i = 0; i <= top && !mono; i++) for (let k = 0; k < inputs; k++) if (!(i & (1 << k)) && table[i]! > table[i | (1 << k)]!) { mono = [i, i | (1 << k)]; break; }
  const anf = postAnf(table);
  const term = (i: number) => (i === 0 ? '1' : LETTERS.slice(0, inputs).filter((_, k) => i & (1 << (inputs - 1 - k))).join(''));
  const order = anf.map((v, i) => ({ v, i })).filter((x) => x.v).sort((p, q) => term(p.i).length - term(q.i).length || term(p.i).localeCompare(term(q.i)));
  const sum = order.map((x) => term(x.i)).join(' ⊕ ') || '0';
  const product = order.find((x) => x.i & (x.i - 1));
  return {
    gate,
    in: { zero: table[0] === 0, one: table[top] === 1, dual: dual < 0, mono: !mono, linear: !product },
    why: {
      zero: `${say(0)}, so it ${table[0] ? 'does not keep' : 'keeps'} 0.`,
      one: `${say(top)}, so it ${table[top] ? 'keeps' : 'does not keep'} 1.`,
      dual: dual < 0 ? 'Turning all inputs round always turns the output round: self-dual.' : inputs ? `${say(dual)} and ${say(top - dual)}: all inputs turned round, but the output stays. Not self-dual.` : 'A constant stays the same, so it is not self-dual.',
      mono: mono ? `${say(mono[0])}, but ${say(mono[1])}: an input goes up and the output goes down. Not monotone.` : 'No output ever goes from 1 to 0 when an input goes up: monotone.',
      linear: !inputs ? 'A constant has no product of inputs, so it is linear.' : `${name} = ${sum}. ${product ? `It has the product ${term(product.i)}, so it is not linear.` : 'There is no product, so it is linear.'}`,
    },
  };
}

/** Fewest gates to build each function of x and y from the set, counted as a tree. */
export function postBuild(gates: PostGate[]): Map<number, { cost: number; formula: string }> {
  // A function of (x, y) is a number from 0 to 15; the bit at place 2x + y is the value.
  const best = new Map<number, { cost: number; formula: string }>([[0b1100, { cost: 0, formula: 'x' }], [0b1010, { cost: 0, formula: 'y' }]]);
  for (let changed = true; changed; ) {
    changed = false;
    const have = [...best.entries()];
    for (const g of gates) {
      const pickArgs = (args: [number, { cost: number; formula: string }][]) => {
        if (args.length < g.inputs) {
          for (const h of have) pickArgs([...args, h]);
          return;
        }
        let f = 0;
        for (let p = 0; p < 4; p++) f |= g.table[args.reduce((a, [v]) => a * 2 + ((v >> p) & 1), 0)]! << p;
        const cost = 1 + args.reduce((a, [, h]) => a + h.cost, 0);
        const old = best.get(f);
        if (old && old.cost <= cost) return;
        best.set(f, { cost, formula: g.inputs ? `${g.name}(${args.map(([, h]) => h.formula).join(', ')})` : g.name });
        changed = true;
      };
      pickArgs([]);
    }
  }
  return best;
}

const TRAP_TEXT: Record<PostClass, string> = {
  zero: 'gives 0 when all inputs are 0, so a function such as NOT, which gives 1 there, can never be built',
  one: 'gives 1 when all inputs are 1, so a function such as NOT, which gives 0 there, can never be built',
  dual: 'is self-dual, so a function such as AND, which is not, can never be built',
  mono: 'is monotone, so NOT can never be built',
  linear: 'is linear (an XOR of inputs), so AND can never be built',
};

export function solvePost(gates: PostGate[]): PostResult {
  const rows = gates.map(postRow);
  const traps = POST_CLASSES.map((c) => c.id).filter((c) => rows.every((r) => r.in[c]));
  const complete = !traps.length;
  const best = postBuild(gates);
  const formulas = ([['NOT x', 0b0011], ['x AND y', 0b1000], ['x OR y', 0b1110], ['x XOR y', 0b0110]] as const).map(([name, f]) => ({ name, formula: best.get(f)?.formula ?? null, gates: best.get(f)?.cost ?? 0 }));
  const set = `{${gates.map((g) => g.name).join(', ')}}`;
  const lines = POST_CLASSES.map((c) => {
    const out = rows.find((r) => !r.in[c.id]);
    return out ? `${c.short} (${c.name}): ${out.gate.name} is not in it. ${out.why[c.id]}` : `${c.short} (${c.name}): ${rows.length === 1 ? `${rows[0]!.gate.name} is` : 'all gates are'} in it, so nothing outside this class can ever be built.`;
  });
  const answer = complete ? `Yes, ${set} is functionally complete: it can build every Boolean function.` : `No, ${set} is not functionally complete: ${gates.length === 1 ? 'the gate' : 'every gate'} ${TRAP_TEXT[traps[0]!]}.`;
  return { gates, rows, complete, traps, formulas, reach: best.size, lines, answer };
}
