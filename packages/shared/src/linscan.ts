/**
 * Linear-scan register allocation (Poletto and Sarkar, 1999), used in fast just-in-time compilers.
 * Each variable has one live interval. Intervals are visited by start point; registers of
 * intervals that have ended are freed; when none is free, the interval that ends furthest away is
 * spilled to memory. An interval still holds its register at its end point, so another variable
 * can reuse it only from the next instruction. Deterministic, no AI.
 */

export const LIN_SCAN_LIMITS = { maxVars: 12, maxTime: 99, maxRegs: 6 } as const;

export interface LinScanVar {
  name: string;
  start: number;
  end: number;
}

export interface LinScanInput {
  vars: LinScanVar[];
  regs: number;
}

export interface LinScanStep {
  v: LinScanVar;
  /** Variables whose registers were freed before this one was placed. */
  expired: string[];
  /** Variable spilled at this step, if any. */
  spilled?: string;
  /** Register contents after the step (index 0 is R1); null when free. */
  held: (string | null)[];
  note: string;
}

export interface LinScanResult {
  input: LinScanInput;
  steps: LinScanStep[];
  /** Final place of each variable, in the order typed: a register number from 1, or 0 for memory. */
  place: number[];
  /** Step at which a spilled variable was sent to memory. */
  spillStep: Record<string, number>;
  spilled: string[];
  /** Most variables live at one instruction, and the first such instruction. */
  pressure: number;
  pressureAt: number;
  answer: string;
}

export function parseLinScan(varsText: string, regsText: string): { values?: LinScanInput; error?: string } {
  const L = LIN_SCAN_LIMITS;
  const parts = varsText.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type each variable with its live interval, such as a:1-5 b:2-9.' };
  if (parts.length > L.maxVars) return { error: `Use at most ${L.maxVars} variables.` };
  const vars: LinScanVar[] = [];
  for (const p of parts) {
    const m = /^([A-Za-z_]\w{0,4}):(\d+)[-–−](\d+)$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 16)}" should look like a:1-5 (a short name, a colon, first-last instruction).` };
    const v = { name: m[1]!, start: Number(m[2]), end: Number(m[3]) };
    if (v.end > L.maxTime) return { error: `Instructions are numbered from 0 to ${L.maxTime}.` };
    if (v.end < v.start) return { error: `${v.name} ends before it starts.` };
    if (vars.some((x) => x.name === v.name)) return { error: `The name ${v.name} is used twice.` };
    vars.push(v);
  }
  const regs = Number(regsText.trim());
  if (!regsText.trim() || !Number.isInteger(regs) || regs < 1 || regs > L.maxRegs) return { error: `Registers must be a whole number from 1 to ${L.maxRegs}.` };
  return { values: { vars, regs } };
}

export function solveLinScan(input: LinScanInput): LinScanResult {
  const { vars, regs } = input;
  const order = [...vars].sort((a, b) => a.start - b.start || a.end - b.end);
  const held: (LinScanVar | null)[] = Array(regs).fill(null);
  const where = new Map<string, number>();
  const spillStep: Record<string, number> = {};
  const steps: LinScanStep[] = order.map((v, i) => {
    const expired: string[] = [];
    const freed: string[] = [];
    held.forEach((x, r) => {
      if (x && x.end < v.start) {
        expired.push(x.name);
        freed.push(`${x.name} ended at ${x.end}, so R${r + 1} is free`);
        held[r] = null;
      }
    });
    const pre = freed.length ? `${freed.join('; ')}. ` : '';
    const who = `${v.name} (${v.start} to ${v.end})`;
    const r = held.indexOf(null);
    let spilled: string | undefined;
    let note: string;
    if (r >= 0) {
      held[r] = v;
      where.set(v.name, r + 1);
      note = `${pre}${who} takes R${r + 1}.`;
    } else {
      // The interval that ends last among those in registers; on a tie the new one is spilled.
      let far = 0;
      held.forEach((x, k) => {
        if (x!.end > held[far]!.end) far = k;
      });
      const f = held[far]!;
      if (f.end > v.end) {
        spilled = f.name;
        where.set(f.name, 0);
        where.set(v.name, far + 1);
        held[far] = v;
        note = `${pre}No register is free for ${who}. ${f.name} ends furthest away, at ${f.end}: spill ${f.name} to memory and give R${far + 1} to ${v.name}.`;
      } else {
        spilled = v.name;
        where.set(v.name, 0);
        note = `${pre}No register is free for ${who}, and nothing in a register ends later than ${v.end}: spill ${v.name} itself.`;
      }
      spillStep[spilled] = i;
    }
    return { v, expired, ...(spilled ? { spilled } : {}), held: held.map((x) => x?.name ?? null), note };
  });
  let pressure = 0;
  let pressureAt = 0;
  for (const v of order) {
    const n = vars.filter((x) => x.start <= v.start && x.end >= v.start).length;
    if (n > pressure) [pressure, pressureAt] = [n, v.start];
  }
  const place = vars.map((v) => where.get(v.name)!);
  const spilled = vars.filter((v) => where.get(v.name) === 0).map((v) => v.name);
  const reg = `${regs} register${regs === 1 ? '' : 's'}`;
  const answer = spilled.length
    ? `With ${reg}, ${spilled.length} of ${vars.length} variables ${spilled.length === 1 ? 'is' : 'are'} spilled to memory: ${spilled.join(', ')}. Holding all of them would need ${pressure}.`
    : `With ${reg}, every variable gets a register. At most ${pressure} ${pressure === 1 ? 'is' : 'are'} live at once.`;
  return { input, steps, place, spillStep, spilled, pressure, pressureAt, answer };
}
