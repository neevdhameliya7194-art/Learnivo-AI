/**
 * Engineering Visual Lab: DC resistor networks with one voltage source.
 *
 * The student writes the network as an expression: "+" joins in series and "||" (or ∥, //) in
 * parallel, with brackets; parallel binds tighter, as in circuit notation (10 + 20 || 30 means
 * 10 in series with the parallel pair). Values can use k and M (4.7k). Resistors are named R1, R2…
 * in the order written. Solving is plain arithmetic: reduce to one resistance, then split the
 * current and voltage back out with Ohm's law, Kirchhoff's laws and the divider rules.
 */

export const CIRCUIT_LIMITS = { maxResistors: 12, maxDepth: 6, minOhms: 0.001, maxOhms: 1e9, maxVolts: 1000 } as const;

export type Net = { kind: 'R'; id: string; ohms: number } | { kind: 'series' | 'parallel'; parts: Net[] };

export function parseCircuit(text: string): { net?: Net; error?: string } {
  const src = text.replace(/Ω|ohms?/gi, '').replace(/∥|\/\//g, '||').trim();
  if (!src) return { error: 'Type a network, like 10 + (20 || 30).' };
  let i = 0;
  let count = 0;
  const fail = (msg: string): never => {
    throw new Error(msg);
  };
  const skip = () => {
    while (src[i] === ' ') i++;
  };
  const atom = (depth: number): Net => {
    skip();
    if (src[i] === '(') {
      if (depth >= CIRCUIT_LIMITS.maxDepth) fail('Too many brackets inside each other.');
      i++;
      const inner = series(depth + 1);
      skip();
      if (src[i] !== ')') fail('A bracket is not closed.');
      i++;
      return inner;
    }
    const m = /^(\d+(?:\.\d+)?|\.\d+)\s*([kKmM]?)/.exec(src.slice(i));
    if (!m) fail(src[i] ? `Expected a resistance at “${src.slice(i, i + 8)}”.` : 'The network ends too early.');
    i += m![0].length;
    const ohms = Number(m![1]) * (m![2] === 'k' || m![2] === 'K' ? 1e3 : m![2] === 'M' ? 1e6 : m![2] === 'm' ? 1e-3 : 1);
    if (ohms < CIRCUIT_LIMITS.minOhms) fail('Each resistance must be above 0 Ω (a wire is not a resistor here).');
    if (ohms > CIRCUIT_LIMITS.maxOhms) fail('Keep resistances up to 1000 MΩ.');
    if (++count > CIRCUIT_LIMITS.maxResistors) fail(`Up to ${CIRCUIT_LIMITS.maxResistors} resistors, please.`);
    return { kind: 'R', id: `R${count}`, ohms };
  };
  const parallel = (depth: number): Net => {
    const parts = [atom(depth)];
    for (;;) {
      skip();
      if (src.startsWith('||', i)) {
        i += 2;
        parts.push(atom(depth));
      } else break;
    }
    return join('parallel', parts);
  };
  const series = (depth: number): Net => {
    const parts = [parallel(depth)];
    for (;;) {
      skip();
      if (src[i] === '+') {
        i++;
        parts.push(parallel(depth));
      } else break;
    }
    return join('series', parts);
  };
  try {
    const net = series(0);
    skip();
    if (i < src.length) fail(`Unexpected “${src.slice(i, i + 8)}”. Use + for series and || for parallel.`);
    return { net };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'That network could not be read.' };
  }
}

/** Joins parts, merging nested groups of the same kind: (a + b) + c is one series of three. */
function join(kind: 'series' | 'parallel', parts: Net[]): Net {
  if (parts.length === 1) return parts[0]!;
  return { kind, parts: parts.flatMap((p) => (p.kind === kind ? p.parts : [p])) };
}

export function resistors(net: Net): { id: string; ohms: number }[] {
  return net.kind === 'R' ? [{ id: net.id, ohms: net.ohms }] : net.parts.flatMap(resistors);
}

export function equivalent(net: Net): number {
  if (net.kind === 'R') return net.ohms;
  if (net.kind === 'series') return net.parts.reduce((s, p) => s + equivalent(p), 0);
  return 1 / net.parts.reduce((s, p) => s + 1 / equivalent(p), 0);
}

/** Short name used in the steps: R1, (R2 ∥ R3), R1 + (R2 ∥ R3)… */
export function describe(net: Net, top = true): string {
  if (net.kind === 'R') return net.id;
  const inner = net.parts.map((p) => describe(p, false)).join(net.kind === 'series' ? ' + ' : ' ∥ ');
  return top ? inner : `(${inner})`;
}

const PREFIX: [number, string][] = [
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
];

/** 3 significant figures with an SI prefix: 0.000545 A → "545 µA", 4700 Ω → "4.7 kΩ". */
export function si(value: number, unit: string): string {
  if (!Number.isFinite(value)) return `∞ ${unit}`;
  if (value === 0) return `0 ${unit}`;
  const abs = Math.abs(value);
  const [scale, p] = PREFIX.find(([s]) => abs >= s * 0.9995) ?? PREFIX[PREFIX.length - 1]!;
  const n = Number((value / scale).toPrecision(3));
  return `${n} ${p}${unit}`;
}

export interface ResistorResult {
  id: string;
  ohms: number;
  volts: number;
  amps: number;
  watts: number;
}

export interface CircuitFrame {
  /** Resistors this step is about. */
  focus: string[];
  /** Values worked out so far, per resistor. */
  known: Record<string, { volts?: number; amps?: number }>;
  note: string;
}

export interface CircuitSolution {
  totalOhms: number;
  totalAmps: number;
  results: ResistorResult[];
  frames: CircuitFrame[];
  /** Kirchhoff checks the student can verify. */
  checks: string[];
}

export function solveCircuit(net: Net, volts: number): CircuitSolution | { error: string } {
  if (!(volts > 0) || volts > CIRCUIT_LIMITS.maxVolts) return { error: `Use a source voltage above 0 and up to ${CIRCUIT_LIMITS.maxVolts} V.` };
  const frames: CircuitFrame[] = [];
  const known: CircuitFrame['known'] = {};
  const ids = (n: Net) => resistors(n).map((r) => r.id);
  const push = (focus: string[], note: string) => frames.push({ focus, known: JSON.parse(JSON.stringify(known)) as CircuitFrame['known'], note });

  // 1. Reduce, innermost groups first.
  const reduce = (n: Net) => {
    if (n.kind === 'R') return;
    n.parts.forEach(reduce);
    const vals = n.parts.map(equivalent);
    const names = n.parts.map((p) => describe(p, false));
    const r = equivalent(n);
    if (n.kind === 'series') {
      push(ids(n), `In series, resistances add: ${names.join(' + ')} = ${vals.map((v) => si(v, 'Ω')).join(' + ')} = ${si(r, 'Ω')}.`);
    } else if (n.parts.length === 2) {
      push(ids(n), `In parallel, two resistances combine as product over sum: ${names.join(' ∥ ')} = (${si(vals[0]!, 'Ω')} × ${si(vals[1]!, 'Ω')}) / (${si(vals[0]!, 'Ω')} + ${si(vals[1]!, 'Ω')}) = ${si(r, 'Ω')}.`);
    } else {
      push(ids(n), `In parallel, reciprocals add: 1/R = ${vals.map((v) => `1/${si(v, 'Ω')}`).join(' + ')}, so ${names.join(' ∥ ')} = ${si(r, 'Ω')}.`);
    }
  };
  reduce(net);
  const totalOhms = equivalent(net);
  const totalAmps = volts / totalOhms;
  push(ids(net), `Ohm’s law for the whole circuit: I = V / R = ${si(volts, 'V')} / ${si(totalOhms, 'Ω')} = ${si(totalAmps, 'A')} from the source.`);

  // 2. Split the current and voltage back out, outermost first.
  const spread = (n: Net, v: number, i: number) => {
    if (n.kind === 'R') {
      known[n.id] = { volts: v, amps: i };
      return;
    }
    if (n.kind === 'series') {
      for (const p of n.parts) {
        const vp = i * equivalent(p);
        if (p.kind === 'R') known[p.id] = { volts: vp, amps: i };
        push(ids(p), `${describe(p, false)} is in series, so it carries the same ${si(i, 'A')}: V = I × R = ${si(i, 'A')} × ${si(equivalent(p), 'Ω')} = ${si(vp, 'V')}.`);
        spread(p, vp, i);
      }
    } else {
      for (const p of n.parts) {
        const ip = v / equivalent(p);
        if (p.kind === 'R') known[p.id] = { volts: v, amps: ip };
        push(ids(p), `${describe(p, false)} is in parallel, so it has the same ${si(v, 'V')} across it: I = V / R = ${si(v, 'V')} / ${si(equivalent(p), 'Ω')} = ${si(ip, 'A')}.`);
        spread(p, v, ip);
      }
    }
  };
  spread(net, volts, totalAmps);

  const results = resistors(net).map((r) => {
    const k = known[r.id]!;
    return { id: r.id, ohms: r.ohms, volts: k.volts!, amps: k.amps!, watts: k.volts! * k.amps! };
  });
  const totalWatts = results.reduce((s, r) => s + r.watts, 0);
  push(
    results.map((r) => r.id),
    `Done. Power in each resistor is P = V × I; together ${si(totalWatts, 'W')}, the same as the source gives: ${si(volts, 'V')} × ${si(totalAmps, 'A')} = ${si(volts * totalAmps, 'W')}.`,
  );

  const checks: string[] = [];
  const kvl = (n: Net, v: number) => {
    if (n.kind === 'R') return;
    if (n.kind === 'series') {
      const parts = n.parts.map((p) => totalVolts(p));
      checks.push(`Voltages around ${describe(n)} add up: ${parts.map((x) => si(x, 'V')).join(' + ')} = ${si(v, 'V')} (Kirchhoff’s voltage law).`);
    } else {
      const parts = n.parts.map((p) => v / equivalent(p));
      checks.push(`Currents into ${describe(n)} add up: ${parts.map((x) => si(x, 'A')).join(' + ')} = ${si(v / equivalent(n), 'A')} (Kirchhoff’s current law).`);
    }
    n.parts.forEach((p) => kvl(p, totalVolts(p)));
  };
  const totalVolts = (p: Net): number => {
    if (p.kind === 'R') return known[p.id]!.volts!;
    // A group's voltage is the current through it times its equivalent resistance.
    return groupAmps(p) * equivalent(p);
  };
  const groupAmps = (p: Net): number => (p.kind === 'R' ? known[p.id]!.amps! : p.kind === 'series' ? groupAmps(p.parts[0]!) : p.parts.reduce((s, x) => s + groupAmps(x), 0));
  kvl(net, volts);
  return { totalOhms, totalAmps, results, frames, checks };
}

/** Example networks for the lab's chips. */
export const CIRCUIT_EXAMPLES = [
  { label: 'Series', text: '100 + 220 + 330', volts: 9 },
  { label: 'Parallel', text: '20 || 30 || 60', volts: 12 },
  { label: 'Mixed', text: '10 + (20 || 30)', volts: 12 },
  { label: 'Divider', text: '4.7k + 10k', volts: 5 },
  { label: 'Ladder', text: '100 + (220 || (100 + 330))', volts: 24 },
] as const;
