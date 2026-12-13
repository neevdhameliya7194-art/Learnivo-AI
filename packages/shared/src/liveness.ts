/**
 * Live-variable analysis on three-address code, one statement per line. A variable is live at a
 * point if some path from there uses it before redefining it. Backward data flow, solved by
 * iteration: IN[n] = use[n] ∪ (OUT[n] − def[n]), OUT[n] = ∪ IN[s] over the successors s.
 * Deterministic, no AI.
 */

export const LIVENESS_LIMITS = { maxLines: 16, maxPasses: 40 } as const;

export interface LivenessStmt {
  line: number;
  text: string;
  def: string[];
  use: string[];
  succ: number[];
}

export interface LivenessInput {
  stmts: LivenessStmt[];
  /** Variables live after the program ends (e.g. results used later). */
  exitLive: string[];
}

export interface LivenessPass {
  pass: number;
  in: string[][];
  out: string[][];
  /** Lines whose IN or OUT changed in this pass. */
  changed: number[];
}

export interface LivenessResult {
  input: LivenessInput;
  vars: string[];
  passes: LivenessPass[];
  in: string[][];
  out: string[][];
  /** Assignments whose target is not live afterwards. */
  dead: { line: number; variable: string }[];
  maxLive: number;
  maxLine: number;
  answer: string;
}

const ID = '[A-Za-z_][A-Za-z0-9_]*';
const OPND = `(?:${ID}|-?\\d+(?:\\.\\d+)?)`;
const isVar = (s: string) => new RegExp(`^${ID}$`).test(s);
const uniq = (xs: string[]) => [...new Set(xs)];
const sorted = (xs: Iterable<string>) => [...xs].sort();
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const KEYWORDS = new Set(['if', 'goto', 'return', 'ifFalse']);

export function parseLiveness(code: string, exitText: string): { values?: LivenessInput; error?: string } {
  const lines = code
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type some three-address code, one statement per line, like a = b + c.' };
  if (lines.length > LIVENESS_LIMITS.maxLines) return { error: `Use at most ${LIVENESS_LIMITS.maxLines} statements.` };
  const n = lines.length;
  const stmts: LivenessStmt[] = [];
  const target = (t: string) => {
    const k = Number(t);
    return Number.isInteger(k) && k >= 1 && k <= n ? k : null;
  };
  for (let i = 0; i < n; i++) {
    const text = lines[i]!.replace(/;$/, '').replace(/\s+/g, ' ');
    const line = i + 1;
    const fall = line < n ? [line + 1] : [];
    let m: RegExpMatchArray | null;
    const operands = (xs: (string | undefined)[]) => uniq(xs.filter((x): x is string => !!x && isVar(x)));
    if ((m = text.match(/^goto (\S+)$/i))) {
      const t = target(m[1]!);
      if (t === null) return { error: `Line ${line}: "goto ${m[1]}" must name a line number from 1 to ${n}.` };
      stmts.push({ line, text, def: [], use: [], succ: [t] });
    } else if ((m = text.match(new RegExp(`^if (${OPND})(?: ?(<=|>=|==|!=|<|>) ?(${OPND}))? goto (\\S+)$`, 'i')))) {
      const t = target(m[4]!);
      if (t === null) return { error: `Line ${line}: "goto ${m[4]}" must name a line number from 1 to ${n}.` };
      stmts.push({ line, text, def: [], use: operands([m[1], m[3]]), succ: [...new Set([...fall, t])] });
    } else if ((m = text.match(new RegExp(`^return(?: (${OPND}))?$`, 'i')))) {
      stmts.push({ line, text, def: [], use: operands([m[1]]), succ: [] });
    } else if ((m = text.match(new RegExp(`^(${ID}) ?= ?(${OPND})(?: ?([-+*/%]) ?(${OPND}))?$`)))) {
      if (KEYWORDS.has(m[1]!)) return { error: `Line ${line}: "${m[1]}" is a keyword, not a variable.` };
      stmts.push({ line, text, def: [m[1]!], use: operands([m[2], m[4]]), succ: fall });
    } else if ((m = text.match(new RegExp(`^(${ID}) ?= ?- ?(${ID})$`)))) {
      stmts.push({ line, text, def: [m[1]!], use: [m[2]!], succ: fall });
    } else {
      return { error: `Line ${line}: "${text}" is not understood. Use x = y op z, x = y, goto N, if x < y goto N or return x.` };
    }
  }
  const exitLive: string[] = [];
  for (const p of exitText.split(/[\s,;]+/).filter(Boolean)) {
    if (!isVar(p)) return { error: `"${p}" is not a variable name, so it cannot be live at the end.` };
    exitLive.push(p);
  }
  return { values: { stmts, exitLive: uniq(exitLive) } };
}

export function solveLiveness(input: LivenessInput): LivenessResult {
  const { stmts, exitLive } = input;
  const n = stmts.length;
  const vars = sorted(new Set([...stmts.flatMap((s) => [...s.def, ...s.use]), ...exitLive]));
  const ins: Set<string>[] = stmts.map(() => new Set());
  const outs: Set<string>[] = stmts.map(() => new Set());
  const passes: LivenessPass[] = [];
  // Statements with no successor (last line or return) flow to the exit.
  const atExit = (s: LivenessStmt) => s.succ.length === 0;
  for (let pass = 1; pass <= LIVENESS_LIMITS.maxPasses; pass++) {
    const changed: number[] = [];
    // Backward problem: visit lines from last to first so most information arrives in one pass.
    for (let i = n - 1; i >= 0; i--) {
      const s = stmts[i]!;
      const out = new Set<string>(atExit(s) ? exitLive : []);
      for (const t of s.succ) for (const v of ins[t - 1]!) out.add(v);
      const inn = new Set<string>(s.use);
      for (const v of out) if (!s.def.includes(v)) inn.add(v);
      if (out.size !== outs[i]!.size || inn.size !== ins[i]!.size) changed.push(s.line);
      outs[i] = out;
      ins[i] = inn;
    }
    passes.push({ pass, in: ins.map(sorted), out: outs.map(sorted), changed: changed.reverse() });
    if (!changed.length) break;
  }
  const dead = stmts.filter((s, i) => s.def.length && !outs[i]!.has(s.def[0]!)).map((s) => ({ line: s.line, variable: s.def[0]! }));
  let maxLive = 0;
  let maxLine = 1;
  stmts.forEach((s, i) => {
    const k = Math.max(ins[i]!.size, outs[i]!.size);
    if (k > maxLive) {
      maxLive = k;
      maxLine = s.line;
    }
  });
  const work = passes.length - 1;
  return {
    input,
    vars,
    passes,
    in: ins.map(sorted),
    out: outs.map(sorted),
    dead,
    maxLive,
    maxLine,
    answer: `IN and OUT settle after ${work} ${work === 1 ? 'pass' : 'passes'} (pass ${passes.length} changes nothing). At most ${plural(maxLive, 'variable')} ${maxLive === 1 ? 'is' : 'are'} live at once (first at line ${maxLine}), so keeping them all in registers needs ${maxLive}. ${dead.length ? `Dead assignment${dead.length === 1 ? '' : 's'}: ${dead.map((d) => `line ${d.line} (${d.variable})`).join(', ')}.` : 'No assignment is dead.'}`,
  };
}
