/**
 * Nodal analysis of a small DC network typed as a netlist. Node 0 is the reference (ground); nodes
 * 1 to 4 are unknown. Elements: a resistor R a b ohms, a current source I a b amps (pushing current
 * from node a through the source into node b) and a practical voltage source V a b volts ohms
 * (EMF with + at node a in series with a resistance, turned into a current source E/R in parallel
 * with R). KCL at every node gives G·V = I, solved by Gaussian elimination. Deterministic, no AI.
 */

export const NODAL_LIMITS = { maxNodes: 4, maxElements: 12 } as const;

export type NodalKind = 'R' | 'I' | 'V';

export interface NodalElement {
  kind: NodalKind;
  /** Name such as R1, I2 or V1. */
  name: string;
  a: number;
  b: number;
  /** Ohms for R; amps for I; volts for V. */
  value: number;
  /** Series resistance of a V source (Ω); 0 otherwise. */
  rs: number;
}

export interface NodalInput {
  elements: NodalElement[];
  /** Number of unknown nodes (1 to 4). */
  nodes: number;
}

export interface NodalBranch {
  element: NodalElement;
  /** R: current from a to b. I: the source current from a to b. V: current leaving the + terminal into node a. */
  current: number;
  /** R: heat (W). I and V: power delivered by the ideal source (W; negative = absorbing). */
  power: number;
  text: string;
}

export interface NodalResult {
  input: NodalInput;
  g: number[][];
  rhs: number[];
  /** Node voltages V1..Vn (V). */
  volts: number[];
  equations: string[];
  branches: NodalBranch[];
  delivered: number;
  absorbed: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showNodal = s4;

const USAGE = 'One element per line: R a b ohms, I a b amps (into node b) or V a b volts ohms (+ at a, with its series resistance); node 0 is the reference.';

export function parseNodal(text: string): { values?: NodalInput; error?: string } {
  const rows = text
    .split(/[\n;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!rows.length) return { error: `Enter at least one element. ${USAGE}` };
  if (rows.length > NODAL_LIMITS.maxElements) return { error: `Use at most ${NODAL_LIMITS.maxElements} elements.` };
  const elements: NodalElement[] = [];
  const count: Record<NodalKind, number> = { R: 0, I: 0, V: 0 };
  for (let i = 0; i < rows.length; i++) {
    const at = `Line ${i + 1}`;
    const parts = rows[i]!.replace(/[,]/g, ' ').split(/\s+/);
    const kind = parts[0]!.toUpperCase().charAt(0) as NodalKind;
    if (!['R', 'I', 'V'].includes(kind)) return { error: `${at}: start with R, I or V, e.g. R 1 2 10.` };
    const nums = parts.slice(1).map((p) => Number(p.replace('−', '-')));
    const need = kind === 'V' ? 4 : 3;
    if (nums.length !== need || nums.some((n) => !Number.isFinite(n))) {
      return {
        error:
          kind === 'R'
            ? `${at}: R needs two nodes and a resistance, e.g. R 1 0 10.`
            : kind === 'I'
              ? `${at}: I needs two nodes and a current, e.g. I 0 1 2 for 2 A from node 0 into node 1.`
              : `${at}: V needs two nodes, a voltage and its series resistance, e.g. V 1 0 12 2.`,
      };
    }
    const [a, b, value, rs] = nums as [number, number, number, number?];
    if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= NODAL_LIMITS.maxNodes)) return { error: `${at}: nodes are whole numbers from 0 (the reference) to ${NODAL_LIMITS.maxNodes}.` };
    if (a === b) return { error: `${at}: an element must join two different nodes.` };
    if (kind === 'R' && (value <= 0 || value > 1e6)) return { error: `${at}: keep the resistance above 0 and at most 1000000 Ω.` };
    if (kind === 'I' && Math.abs(value) > 1000) return { error: `${at}: keep the current between −1000 and 1000 A.` };
    if (kind === 'V' && Math.abs(value) > 10000) return { error: `${at}: keep the voltage between −10000 and 10000 V.` };
    if (kind === 'V' && (rs! <= 0 || rs! > 1e6)) return { error: `${at}: a voltage source needs a series resistance above 0 Ω (an ideal source would need a supernode).` };
    count[kind]++;
    elements.push({ kind, name: `${kind}${count[kind]}`, a, b, value, rs: kind === 'V' ? rs! : 0 });
  }
  const used = new Set<number>();
  for (const e of elements) for (const n of [e.a, e.b]) if (n) used.add(n);
  const nodes = used.size ? Math.max(...used) : 0;
  if (!nodes) return { error: 'Connect at least one element to a node other than 0.' };
  for (let k = 1; k <= nodes; k++) if (!used.has(k)) return { error: `Number the nodes 1, 2, 3 … without gaps: node ${k} is missing.` };
  // Every node needs a resistive path to the reference, or its voltage is not fixed.
  const reach = new Set<number>([0]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of elements) {
      if (e.kind === 'I') continue;
      if (reach.has(e.a) !== reach.has(e.b)) {
        reach.add(e.a);
        reach.add(e.b);
        grew = true;
      }
    }
  }
  for (let k = 1; k <= nodes; k++) if (!reach.has(k)) return { error: `Node ${k} has no path of resistors to node 0, so its voltage is not fixed. Add a resistor.` };
  return { values: { elements, nodes } };
}

/** Solve A·x = b by Gaussian elimination with partial pivoting. */
function gauss(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[p]![col]!)) p = r;
    [m[col], m[p]] = [m[p]!, m[col]!];
    for (let r = col + 1; r < n; r++) {
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r]![n]!;
    for (let c = r + 1; c < n; c++) s -= m[r]![c]! * x[c]!;
    x[r] = s / m[r]![r]!;
  }
  return x;
}

const vn = (k: number) => (k ? `V${k}` : '0');

export function solveNodal(input: NodalInput): NodalResult {
  const { elements, nodes } = input;
  const g = Array.from({ length: nodes }, () => new Array<number>(nodes).fill(0));
  const rhs = new Array<number>(nodes).fill(0);
  const stamp = (a: number, b: number, cond: number) => {
    if (a) g[a - 1]![a - 1]! += cond;
    if (b) g[b - 1]![b - 1]! += cond;
    if (a && b) {
      g[a - 1]![b - 1]! -= cond;
      g[b - 1]![a - 1]! -= cond;
    }
  };
  const inject = (into: number, amps: number) => {
    if (into) rhs[into - 1]! += amps;
  };
  for (const e of elements) {
    if (e.kind === 'R') stamp(e.a, e.b, 1 / e.value);
    else if (e.kind === 'I') {
      inject(e.b, e.value);
      inject(e.a, -e.value);
    } else {
      // Source transformation: E in series with Rs = current E/Rs into the + node, in parallel with Rs.
      stamp(e.a, e.b, 1 / e.rs);
      inject(e.a, e.value / e.rs);
      inject(e.b, -e.value / e.rs);
    }
  }
  const volts = gauss(
    g.map((r) => [...r]),
    [...rhs],
  );
  const v = (k: number) => (k ? volts[k - 1]! : 0);

  // KCL written the way students do: currents leaving node k through each branch = source current entering.
  const equations: string[] = [];
  for (let k = 1; k <= nodes; k++) {
    const terms: string[] = [];
    let into = 0;
    for (const e of elements) {
      if (e.a !== k && e.b !== k) continue;
      const other = e.a === k ? e.b : e.a;
      const diff = other ? `(V${k} − ${vn(other)})` : `V${k}`;
      if (e.kind === 'R') terms.push(`${diff}/${s4(e.value)}`);
      else if (e.kind === 'I') into += e.b === k ? e.value : -e.value;
      else {
        // + terminal at a: the branch current leaving a is (Va − Vb − E)/Rs.
        const sign = e.a === k ? -e.value : e.value;
        const inner = other ? `V${k} − ${vn(other)}` : `V${k}`;
        terms.push(`(${inner} ${sign < 0 ? '−' : '+'} ${s4(Math.abs(sign))})/${s4(e.rs)}`);
      }
    }
    equations.push(`Node ${k}: ${terms.length ? terms.join(' + ') : '0'} = ${s4(into)}`);
  }

  const branches: NodalBranch[] = elements.map((e) => {
    const drop = v(e.a) - v(e.b);
    if (e.kind === 'R') {
      const i = drop / e.value;
      return { element: e, current: i, power: i * i * e.value, text: `${e.name} (${s4(e.value)} Ω, ${e.a}–${e.b}): ${s4(Math.abs(i))} A from node ${i >= 0 ? e.a : e.b} to node ${i >= 0 ? e.b : e.a}, ${s4(i * i * e.value)} W` };
    }
    if (e.kind === 'I') {
      // The source pushes current up from a to b, so it delivers I·(Vb − Va).
      const p = e.value * (v(e.b) - v(e.a));
      return { element: e, current: e.value, power: p, text: `${e.name} (${s4(e.value)} A into node ${e.b}): ${p >= 0 ? 'delivers' : 'absorbs'} ${s4(Math.abs(p))} W` };
    }
    const i = (e.value - drop) / e.rs;
    const p = e.value * i;
    return {
      element: e,
      current: i,
      power: p,
      text: `${e.name} (${s4(e.value)} V with ${s4(e.rs)} Ω): ${s4(Math.abs(i))} A ${i >= 0 ? 'out of' : 'into'} its + terminal, EMF ${p >= 0 ? 'delivers' : 'absorbs'} ${s4(Math.abs(p))} W, ${s4(i * i * e.rs)} W lost in its ${s4(e.rs)} Ω`,
    };
  });
  const delivered = branches.filter((b) => b.element.kind !== 'R').reduce((s, b) => s + b.power, 0);
  const absorbed = branches.reduce((s, b) => s + (b.element.kind === 'R' ? b.power : b.element.kind === 'V' ? b.current * b.current * b.element.rs : 0), 0);
  const hasV = elements.some((e) => e.kind === 'V');
  const row = (r: number[]) => `[${r.map(s4).join(', ')}]`;
  const lines = [
    `Node 0 is the reference at 0 V; ${nodes} unknown node voltage${nodes === 1 ? '' : 's'}. KCL at each node: current leaving through the branches = source current entering.`,
    ...equations,
    `${hasV ? 'Each voltage source with its series resistance becomes a current source E/R in parallel with R. ' : ''}In matrix form G·V = I with G = [${g.map(row).join(', ')}] S and I = ${row(rhs)} A`,
    `Solving: ${volts.map((x, i) => `V${i + 1} = ${s4(x)} V`).join(', ')}`,
    ...branches.map((b) => b.text),
    `Power balance: the sources deliver ${s4(delivered)} W and the resistors turn ${s4(absorbed)} W into heat`,
  ];
  const answer = `${volts.map((x, i) => `V${i + 1} = ${s4(x)} V`).join(', ')}.`;
  return { input, g, rhs, volts, equations, branches, delivered, absorbed, lines, answer };
}
