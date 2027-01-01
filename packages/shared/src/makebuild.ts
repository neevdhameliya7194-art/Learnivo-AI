/**
 * Incremental builds, as in make. Each rule names a target, the files it is made from and the
 * seconds the step takes. After some source files change, going through the targets in an order
 * where every input comes first:
 *   by time:     a target is built again when any of its inputs is newer, so the change spreads to
 *                everything that can be reached from it;
 *   by contents: the same, but a rebuilt file that comes out identical stops the spread.
 * The time on many processors is the longest chain of rebuilt steps. Deterministic, no AI.
 */

export const MAKEBUILD_LIMITS = { rules: 10, inputs: 6, seconds: 999 } as const;

export interface MakeBuildRule {
  target: string;
  inputs: string[];
  seconds: number;
}

export interface MakeBuildInput {
  /** In an order where every input comes before its target. */
  rules: MakeBuildRule[];
  sources: string[];
  changed: string[];
  /** Targets that come out identical when built again. */
  same: string[];
  by: 'time' | 'contents';
}

export interface MakeBuildStep {
  target: string;
  built: boolean;
  /** Inputs that are the reason for building. */
  because: string[];
  note: string;
}

export interface MakeBuildResult {
  input: MakeBuildInput;
  steps: MakeBuildStep[];
  built: string[];
  seconds: number;
  full: number;
  /** With as many processors as wanted: this build, and a full one. */
  chain: number;
  fullChain: number;
  /** The slowest chain of this build. */
  slowest: string[];
  /** Column of every file for the drawing: sources 0, targets one past their latest input. */
  level: Record<string, number>;
  answer: string;
}

export interface MakeBuildFields {
  rules: string;
  changed: string;
  same: string;
  by: 'time' | 'contents';
}

const RULES = 'main.o: main.c util.h (3)\nutil.o: util.c util.h (2)\nnet.o: net.c (6)\napp: main.o util.o net.o (1)\ntests: util.o test.c (4)';
export const MAKEBUILD_EXAMPLES: { label: string; fields: MakeBuildFields }[] = [
  { label: 'A shared header', fields: { rules: RULES, changed: 'util.h', same: '', by: 'time' } },
  { label: 'One source file', fields: { rules: RULES, changed: 'net.c', same: '', by: 'time' } },
  { label: 'Only a comment', fields: { rules: RULES, changed: 'util.c', same: 'util.o', by: 'contents' } },
];

const NAME = /^[A-Za-z][\w.-]{0,9}$/;

export function parseMakeBuild(f: MakeBuildFields): { values?: MakeBuildInput; error?: string } {
  const lines = f.rules.split(/[;\n]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 1 || lines.length > MAKEBUILD_LIMITS.rules) return { error: `Type 1 to ${MAKEBUILD_LIMITS.rules} rules, such as app: main.o util.o (2).` };
  const rules: MakeBuildRule[] = [];
  for (const l of lines) {
    const m = /^(\S+)\s*:\s*(.*?)\s*\((\d{1,3})\)$/.exec(l);
    const inputs = m ? [...new Set(m[2]!.split(/[\s,]+/).filter(Boolean))] : [];
    if (!m || Number(m[3]) < 1 || !inputs.length) return { error: `"${l}" is not a rule. Write a target, a colon, what it is made from, and the seconds in brackets.` };
    if (inputs.length > MAKEBUILD_LIMITS.inputs) return { error: `${m[1]} has too many inputs; use at most ${MAKEBUILD_LIMITS.inputs}.` };
    for (const n of [m[1]!, ...inputs]) if (!NAME.test(n)) return { error: `"${n}" is not a file name. Use up to 10 letters, digits, dots and dashes.` };
    if (rules.some((r) => r.target === m[1])) return { error: `There are two rules for ${m[1]}.` };
    rules.push({ target: m[1]!, inputs, seconds: Number(m[3]) });
  }
  const targets = new Set(rules.map((r) => r.target));
  // Take a rule as soon as everything it needs is there.
  const order: MakeBuildRule[] = [];
  const left = rules.slice();
  while (left.length) {
    const at = left.findIndex((r) => r.inputs.every((i) => !targets.has(i) || order.some((o) => o.target === i)));
    if (at < 0) return { error: `These rules go round in a circle: ${left.map((r) => r.target).join(', ')}. No order can build them.` };
    order.push(...left.splice(at, 1));
  }
  const sources = [...new Set(rules.flatMap((r) => r.inputs))].filter((n) => !targets.has(n));
  const words = (s: string) => [...new Set(s.split(/[\s,;]+/).filter(Boolean))];
  const changed = words(f.changed);
  if (!changed.length) return { error: 'Name at least one file that was changed.' };
  for (const n of changed) if (!sources.includes(n)) return { error: targets.has(n) ? `${n} is built by a rule. Change a source file instead.` : `No rule uses a file called ${n}.` };
  const same = f.by === 'contents' ? words(f.same) : [];
  for (const n of same) if (!targets.has(n)) return { error: `No rule builds a file called ${n}.` };
  return { values: { rules: order, sources, changed, same, by: f.by } };
}

export function solveMakeBuild(input: MakeBuildInput): MakeBuildResult {
  const { rules, sources, changed, same, by } = input;
  const fresh = new Set(changed);
  const steps: MakeBuildStep[] = [];
  const level: Record<string, number> = Object.fromEntries(sources.map((s) => [s, 0]));
  // Finishing times with unlimited processors, and the input each one waited for.
  const done = new Map<string, { t: number; path: string[] }>();
  const all = new Map<string, number>();
  for (const { target, inputs, seconds } of rules) {
    level[target] = 1 + Math.max(...inputs.map((i) => level[i]!));
    all.set(target, seconds + Math.max(...inputs.map((i) => all.get(i) ?? 0)));
    const because = inputs.filter((i) => fresh.has(i));
    const built = because.length > 0;
    const list = because.join(' and ');
    const stays = built && same.includes(target);
    if (built) {
      const before = inputs.map((i) => done.get(i) ?? { t: 0, path: [] }).reduce((a, b) => (b.t > a.t ? b : a));
      done.set(target, { t: before.t + seconds, path: [...before.path, target] });
      if (!stays) fresh.add(target);
    }
    steps.push({
      target,
      built,
      because,
      note: built
        ? `${target}: ${list} ${by === 'time' ? `${because.length > 1 ? 'are' : 'is'} newer` : 'changed'}, so it is built again (${seconds} s).${stays ? ' It comes out exactly as before, so nothing after it is disturbed.' : ''}`
        : `${target}: ${by === 'time' ? 'nothing it is made from is newer' : 'nothing it is made from has changed'}. Skipped.`,
    });
  }
  const built = steps.filter((s) => s.built).map((s) => s.target);
  const sum = (v: MakeBuildRule[]) => v.reduce((s, r) => s + r.seconds, 0);
  const seconds = sum(rules.filter((r) => built.includes(r.target)));
  const full = sum(rules);
  const last = [...done.values()].reduce((a, b) => (b.t > a.t ? b : a), { t: 0, path: [] as string[] });
  const answer = `${built.length} of ${rules.length} ${rules.length === 1 ? 'target' : 'targets'} ${built.length === 1 ? 'is' : 'are'} built again, in ${seconds} s instead of ${full} s. With enough processors it takes ${last.t} s.`;
  return { input, steps, built, seconds, full, chain: last.t, fullChain: Math.max(...all.values()), slowest: last.path, level, answer };
}
