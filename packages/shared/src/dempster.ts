/**
 * Dempster–Shafer evidence: a source spreads its belief (mass) over sets of answers, and whatever
 * it does not commit stays on the whole frame Θ. Dempster's rule multiplies the masses of two
 * sources, puts each product on the intersection, and divides by 1 − K, where K is the mass that
 * fell on the empty set (the conflict). Sets are bit masks. Deterministic, no AI.
 */

export const DEMPSTER_LIMITS = { minAnswers: 2, maxAnswers: 4, maxSets: 5 } as const;

export interface DsMass {
  /** Bit i is set when answer i is in the set. */
  set: number;
  m: number;
}

export interface DsInput {
  frame: string[];
  one: DsMass[];
  two: DsMass[];
}

export interface DsCell {
  row: number;
  col: number;
  set: number;
  m: number;
}

export interface DsResult {
  input: DsInput;
  cells: DsCell[];
  conflict: number;
  /** Combined masses, largest first. */
  masses: DsMass[];
  /** For each single answer. */
  single: { name: string; belief: number; plausibility: number; one: [number, number]; two: [number, number] }[];
  top: number[];
  answer: string;
}

export const DEMPSTER_EXAMPLES = [
  { label: 'Two doctors', frame: 'F C M', one: 'F 0.6\nFC 0.3', two: 'F 0.5\nCM 0.2' },
  { label: 'Vague sources', frame: 'A B C D', one: 'AB 0.7', two: 'BC 0.6' },
  { label: 'Zadeh’s warning', frame: 'M C T', one: 'M 0.99\nT 0.01', two: 'C 0.99\nT 0.01' },
] as const;

export function fmtMass(v: number): string {
  return Math.abs(v) < 1e-12 ? '0' : String(Number(v.toPrecision(4)));
}

/** A set in braces, or Θ for the whole frame. */
export function dsName(set: number, frame: readonly string[]): string {
  if (set === 0) return '∅';
  if (set === 2 ** frame.length - 1) return 'Θ';
  return `{${frame.filter((_, i) => set & (1 << i)).join(', ')}}`;
}

export function dsCombine(one: readonly DsMass[], two: readonly DsMass[]): { cells: DsCell[]; conflict: number; masses: DsMass[] } {
  const cells = one.flatMap((p, row) => two.map((q, col) => ({ row, col, set: p.set & q.set, m: p.m * q.m })));
  const conflict = cells.reduce((s, c) => s + (c.set ? 0 : c.m), 0);
  const kept = cells.reduce((s, c) => s + (c.set ? c.m : 0), 0);
  const sum = new Map<number, number>();
  for (const c of cells) if (c.set) sum.set(c.set, (sum.get(c.set) ?? 0) + c.m);
  const masses = [...sum].map(([set, m]) => ({ set, m: m / kept })).sort((p, q) => q.m - p.m || p.set - q.set);
  return { cells, conflict, masses };
}

/** [belief, plausibility] of a set: the mass that must be in it, and the mass that could be. */
export function dsInterval(set: number, masses: readonly DsMass[]): [number, number] {
  let [bel, pl] = [0, 0];
  for (const x of masses) {
    if ((x.set & ~set) === 0) bel += x.m;
    if (x.set & set) pl += x.m;
  }
  return [Math.min(1, bel), Math.min(1, pl)];
}

export function parseDempster(frameText: string, oneText: string, twoText: string): { values?: DsInput; error?: string } {
  const L = DEMPSTER_LIMITS;
  const frame = frameText.toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (frame.length < L.minAnswers || frame.length > L.maxAnswers) return { error: `Give ${L.minAnswers} to ${L.maxAnswers} possible answers, one letter each.` };
  const bad = frame.find((x) => !/^[A-Z]$/.test(x));
  if (bad) return { error: `“${bad}” should be a single letter.` };
  if (new Set(frame).size < frame.length) return { error: 'Each letter can stand for only one answer.' };
  const theta = 2 ** frame.length - 1;
  const read = (text: string, who: string): { list?: DsMass[]; error?: string } => {
    const list: DsMass[] = [];
    for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
      const m = /^([A-Za-z]+)\s*[:=]?\s*(\d+\.?\d*|\.\d+)$/.exec(line);
      if (!m) return { error: `${who}: “${line}” should be letters and a mass, such as ${frame[0]}${frame[1]} 0.3.` };
      let set = 0;
      for (const ch of m[1]!.toUpperCase()) {
        const i = frame.indexOf(ch);
        if (i < 0) return { error: `${who}: ${ch} is not one of the possible answers.` };
        set |= 1 << i;
      }
      const v = Number(m[2]);
      if (!(v > 0 && v <= 1)) return { error: `${who}: every mass is above 0 and at most 1.` };
      if (list.some((x) => x.set === set)) return { error: `${who}: ${dsName(set, frame)} is listed twice.` };
      list.push({ set, m: v });
    }
    if (list.length > L.maxSets) return { error: `${who}: use at most ${L.maxSets} sets.` };
    const sum = list.reduce((s, x) => s + x.m, 0);
    if (sum > 1 + 1e-9) return { error: `${who}: the masses add up to ${fmtMass(sum)}, more than 1.` };
    const rest = 1 - sum;
    if (rest > 1e-9) {
      const whole = list.find((x) => x.set === theta);
      if (whole) whole.m += rest;
      else list.push({ set: theta, m: Number(rest.toPrecision(12)) });
    }
    return { list };
  };
  const one = read(oneText, 'Source 1');
  if (!one.list) return { error: one.error };
  const two = read(twoText, 'Source 2');
  if (!two.list) return { error: two.error };
  if (one.list.every((p) => two.list!.every((q) => (p.set & q.set) === 0))) return { error: 'The sources contradict each other completely (K = 1), so the rule cannot combine them.' };
  return { values: { frame, one: one.list, two: two.list } };
}

export function solveDempster(input: DsInput): DsResult {
  const { frame, one, two } = input;
  const { cells, conflict, masses } = dsCombine(one, two);
  const single = frame.map((name, i) => {
    const [belief, plausibility] = dsInterval(1 << i, masses);
    return { name, belief, plausibility, one: dsInterval(1 << i, one), two: dsInterval(1 << i, two) };
  });
  const best = Math.max(...single.map((s) => s.belief));
  const top = best < 1e-12 ? [] : single.flatMap((s, i) => (best - s.belief < 1e-9 ? [i] : []));
  const lead = top.length === 1 ? single[top[0]!]! : null;
  const answer = lead
    ? `${lead.name} has the most support: belief ${fmtMass(lead.belief)}, plausibility ${fmtMass(lead.plausibility)}. Conflict K = ${fmtMass(conflict)}.`
    : top.length
      ? `${top.map((i) => single[i]!.name).join(' and ')} tie with belief ${fmtMass(best)}. Conflict K = ${fmtMass(conflict)}.`
      : `No single answer has any belief yet. Conflict K = ${fmtMass(conflict)}.`;
  return { input, cells, conflict, masses, single, top, answer };
}
