/**
 * Fault tree analysis: AND, OR and k-out-of-n gates over independent basic events. Finds the
 * minimal cut sets, the exact chance of the top event (every combination of failures is tried)
 * and how much each event matters. Deterministic, no AI.
 */

export const FAULTTREE_LIMITS = { maxGates: 10, maxEvents: 10, maxRows: 30 } as const;

export interface FaultGate {
  name: string;
  kind: 'and' | 'or' | 'vote';
  /** How many inputs must fail: all for and, 1 for or. */
  k: number;
  inputs: string[];
}

export interface FaultTreeInput {
  /** The first gate is the top event. */
  gates: FaultGate[];
  events: { name: string; p: number }[];
}

export interface FaultCutSet {
  events: string[];
  p: number;
}

export interface FaultTreeRow {
  depth: number;
  name: string;
  /** null for a basic event. */
  gate: string | null;
  p: number;
}

export interface FaultTreeResult {
  input: FaultTreeInput;
  /** The tree from the top, one row for each box; an event used twice has two rows. */
  rows: FaultTreeRow[];
  cutSets: FaultCutSet[];
  /** Exact, for independent events. */
  top: number;
  /** The sum over the cut sets, the usual hand estimate; it is never too low. */
  rareEvent: number;
  /** Events that cause the top event alone. */
  single: string[];
  /** Largest effect first: without = chance of the top event if this one never happened. */
  importance: { name: string; p: number; without: number; birnbaum: number }[];
  lines: string[];
  answer: string;
}

export const showFaultTree = (x: number): string => {
  if (x === 0) return '0';
  // Round first, so that a product such as 0.02 × 0.05 is shown as 0.001.
  if (Number(x.toPrecision(4)) >= 0.001) return String(Number(x.toPrecision(4)));
  const [m, e] = x.toExponential(3).split('e');
  const sup = [...String(-Number(e))].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('');
  return `${Number(m)} × 10⁻${sup}`;
};
const s4 = showFaultTree;
const NAME = /^[A-Za-z][A-Za-z0-9_-]{0,11}$/;
const gateName = (g: FaultGate) => (g.kind === 'and' ? 'AND' : g.kind === 'or' ? 'OR' : `${g.k} of ${g.inputs.length}`);

export function parseFaultTree(f: { gates: string; events: string }): { values?: FaultTreeInput; error?: string } {
  const L = FAULTTREE_LIMITS;
  const gates: FaultGate[] = [];
  const lines = f.gates.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type at least one gate, such as Top = A & B.' };
  if (lines.length > L.maxGates) return { error: `Use at most ${L.maxGates} gates.` };
  for (const line of lines) {
    const cut = line.indexOf('=');
    const name = line.slice(0, Math.max(0, cut)).trim();
    const right = line.slice(cut + 1).trim();
    if (cut < 0 || !right) return { error: `"${line}" is not a gate. Write it like Top = A & B, Top = A | B or Top = 2 of A, B, C.` };
    if (!NAME.test(name)) return { error: `"${name}" is not a usable name. Start with a letter and use at most 12 letters, digits, - or _.` };
    if (gates.some((g) => g.name === name)) return { error: `${name} is defined twice.` };
    const vote = /^(\d+)\s+of\s+(.+)$/i.exec(right);
    const tidy = right.replace(/\s+and\s+/gi, ' & ').replace(/\s+or\s+/gi, ' | ');
    if (!vote && tidy.includes('&') && tidy.includes('|')) return { error: `${name} mixes & and |. Give each gate its own line.` };
    const inputs = (vote ? vote[2]!.split(',') : tidy.split(/[&|]/)).map((x) => x.trim());
    const wrong = inputs.find((x) => !NAME.test(x));
    if (wrong !== undefined) return { error: wrong ? `"${wrong}" in ${name} is not a usable name. Start with a letter and use at most 12 letters, digits, - or _.` : `${name} has an empty input.` };
    if (inputs.length < 2) return { error: `${name} needs at least 2 inputs.` };
    if (new Set(inputs).size !== inputs.length) return { error: `${name} has the same input twice.` };
    const k = vote ? Number(vote[1]) : tidy.includes('&') ? inputs.length : 1;
    if (vote && (k < 1 || k > inputs.length)) return { error: `${name} has ${inputs.length} inputs, so the number before "of" must be 1 to ${inputs.length}.` };
    gates.push({ name, kind: k === 1 ? 'or' : k === inputs.length ? 'and' : 'vote', k, inputs });
  }
  const events: FaultTreeInput['events'] = [];
  for (const part of f.events.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^(\S+)\s*[ =]\s*(\S+)$/.exec(part);
    const p = Number(m?.[2] ?? NaN);
    if (!m || !NAME.test(m[1]!) || !(p >= 0 && p <= 1)) return { error: `"${part}" is not readable. Write each event with its chance from 0 to 1, such as Pump 0.02.` };
    if (gates.some((g) => g.name === m[1])) return { error: `${m[1]} is a gate, so its chance is worked out, not typed.` };
    if (events.some((e) => e.name === m[1])) return { error: `${m[1]} has two chances.` };
    events.push({ name: m[1]!, p });
  }
  const used = new Set(gates.flatMap((g) => g.inputs));
  for (const name of used) if (!gates.some((g) => g.name === name) && !events.some((e) => e.name === name)) return { error: `Give a chance for ${name}, or define it as a gate.` };
  const idle = [...gates.slice(1), ...events].find((x) => !used.has(x.name));
  if (idle) return { error: `${idle.name} is not used by any gate. The first gate is the top event.` };
  if (events.length > L.maxEvents) return { error: `Use at most ${L.maxEvents} basic events.` };
  // Follow every path down: a gate met again on its own path is a loop.
  let rows = 0;
  const walk = (name: string, path: string[]): string | null => {
    if (path.includes(name)) return `${name} depends on itself. A fault tree has no loops.`;
    if (++rows > L.maxRows) return `Written out in full this tree has more than ${L.maxRows} boxes. Make it smaller.`;
    for (const x of gates.find((g) => g.name === name)?.inputs ?? []) {
      const bad = walk(x, [...path, name]);
      if (bad) return bad;
    }
    return null;
  };
  // Start everywhere, so that a loop cut off from the top is found too.
  for (const g of gates) {
    rows = 0;
    const bad = walk(g.name, []);
    if (bad) return { error: bad };
  }
  return { values: { gates, events } };
}

/** Does this happen when the listed basic events happen? */
export function faultHappens(input: FaultTreeInput, name: string, failed: (event: string) => boolean): boolean {
  const g = input.gates.find((x) => x.name === name);
  if (!g) return failed(name);
  return g.inputs.filter((x) => faultHappens(input, x, failed)).length >= g.k;
}

export function solveFaultTree(input: FaultTreeInput): FaultTreeResult {
  const { gates, events } = input;
  const n = events.length;
  const topName = gates[0]!.name;
  const bit = new Map(events.map((e, i) => [e.name, 1 << i]));
  const size = 1 << n;
  const weight = (mask: number, skip = -1) => events.reduce((w, e, i) => (i === skip ? w : w * (mask & (1 << i) ? e.p : 1 - e.p)), 1);
  const chance = new Map<string, number>(events.map((e) => [e.name, e.p]));
  const happens = new Map<string, boolean[]>();
  for (const g of gates) {
    const table = Array.from({ length: size }, (_, mask) => faultHappens(input, g.name, (e) => (mask & bit.get(e)!) !== 0));
    happens.set(g.name, table);
    chance.set(g.name, table.reduce((sum, yes, mask) => (yes ? sum + weight(mask) : sum), 0));
  }
  const T = happens.get(topName)!;
  const count = (m: number) => events.filter((_, i) => m & (1 << i)).length;
  // The tree only has AND, OR and voting gates, so one more failure never repairs anything:
  // a set is minimal when taking out any one event stops the top event.
  const cutSets = Array.from({ length: size }, (_, m) => m)
    .filter((m) => T[m] && events.every((_, i) => !(m & (1 << i)) || !T[m ^ (1 << i)]))
    .sort((a, b) => count(a) - count(b) || a - b)
    .map((m) => {
      const inside = events.filter((_, i) => m & (1 << i));
      return { events: inside.map((e) => e.name), p: inside.reduce((w, e) => w * e.p, 1) };
    });
  const top = chance.get(topName)!;
  const rareEvent = cutSets.reduce((s, c) => s + c.p, 0);
  const importance = events
    .map((e, i) => {
      let [without, always] = [0, 0];
      T.forEach((yes, mask) => {
        if (!yes) return;
        if (mask & (1 << i)) always += weight(mask, i);
        else without += weight(mask, i);
      });
      return { name: e.name, p: e.p, without, birnbaum: always - without };
    })
    // Differences of rounding size are ties, settled by the larger Birnbaum measure.
    .sort((a, b) => (Math.abs(a.without - b.without) > 1e-12 ? a.without - b.without : b.birnbaum - a.birnbaum));
  const rows: FaultTreeRow[] = [];
  const list = (name: string, depth: number) => {
    const g = gates.find((x) => x.name === name);
    rows.push({ depth, name, gate: g ? gateName(g) : null, p: chance.get(name)! });
    g?.inputs.forEach((x) => list(x, depth + 1));
  };
  list(topName, 0);
  const single = cutSets.filter((c) => c.events.length === 1).map((c) => c.events[0]!);
  const best = importance[0]!;
  const tied = importance.filter((e) => Math.abs(e.without - best.without) <= 1e-12).map((e) => e.name);
  return {
    input,
    rows,
    cutSets,
    top,
    rareEvent,
    single,
    importance,
    lines: [
      `Minimal cut sets: ${cutSets.map((c) => `{${c.events.join(', ')}}`).join(', ')}.`,
      `Sum of their chances: ${cutSets.map((c) => s4(c.p)).join(' + ')} = ${s4(rareEvent)}. This hand estimate counts overlaps more than once${rareEvent > 1 ? ', and here it is above 1, so it is useless' : ''}.`,
      `Exact, adding up every combination of the ${n} basic events that causes ${topName}: ${s4(top)}.`,
      top > 0 && best.without < top * (1 - 1e-9)
        ? `Best single repair: if ${tied.join(' or ')} never happened, the chance of ${topName} would fall from ${s4(top)} to ${s4(best.without)}.`
        : `With these chances, removing any one basic event does not lower the chance of ${topName}.`,
    ],
    answer: `The chance of ${topName} is ${s4(top)}. It has ${cutSets.length} minimal cut set${cutSets.length === 1 ? '' : 's'}. ${single.length ? `Single point${single.length === 1 ? '' : 's'} of failure: ${single.join(', ')}.` : 'No single event can cause it alone.'}`,
  };
}
