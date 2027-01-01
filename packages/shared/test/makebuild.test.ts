import { describe, expect, it } from 'vitest';
import { MAKEBUILD_EXAMPLES, parseMakeBuild, solveMakeBuild, type MakeBuildFields } from '../src/makebuild';

const run = (f: MakeBuildFields) => {
  const p = parseMakeBuild(f);
  if (!p.values) throw new Error(p.error);
  return solveMakeBuild(p.values);
};
let seed = 31;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
/** Random rules, listed in a mixed-up order. */
const random = (by: 'time' | 'contents'): MakeBuildFields => {
  const files = ['s0', 's1', 's2', 's3'];
  const lines: string[] = [];
  const n = 3 + rnd(6);
  for (let i = 0; i < n; i++) {
    const inputs = [...new Set(Array.from({ length: 1 + rnd(3) }, () => files[rnd(files.length)]!))];
    lines.splice(rnd(lines.length + 1), 0, `t${i}: ${inputs.join(' ')} (${1 + rnd(9)})`);
    files.push(`t${i}`);
  }
  const used = files.slice(0, 4).filter((s) => lines.some((l) => l.includes(s)));
  return { rules: lines.join('\n'), changed: used.filter((_, i) => i === 0 || rnd(3) === 0).join(' '), same: Array.from({ length: n }, (_, i) => `t${i}`).filter(() => rnd(3) === 0).join(' '), by };
};

describe('Incremental builds', () => {
  it('a shared header', () => {
    const r = run(MAKEBUILD_EXAMPLES[0]!.fields);
    expect(r.built).toEqual(['main.o', 'util.o', 'app', 'tests']);
    expect([r.seconds, r.full, r.chain, r.fullChain]).toEqual([10, 16, 6, 7]);
    expect(r.slowest).toEqual(['util.o', 'tests']);
  });

  it('identical output stops the spread, but only when contents are compared', () => {
    const f = MAKEBUILD_EXAMPLES[2]!.fields;
    expect(run(f).built).toEqual(['util.o']);
    expect(run({ ...f, by: 'time' }).built).toEqual(['util.o', 'app', 'tests']);
  });

  it('by time: agrees with a simulation of real time stamps, and a second run does nothing', () => {
    for (let t = 0; t < 400; t++) {
      const f = random('time');
      const { rules, changed, sources } = parseMakeBuild(f).values!;
      let clock = 1;
      const stamp = new Map<string, number>(sources.map((s) => [s, 0]));
      for (const r of rules) stamp.set(r.target, clock++);
      for (const s of changed) stamp.set(s, clock++);
      const make = () => rules.filter((r) => {
        if (!r.inputs.some((i) => stamp.get(i)! > stamp.get(r.target)!)) return false;
        stamp.set(r.target, clock++);
        return true;
      }).map((r) => r.target);
      expect(run(f).built).toEqual(make());
      expect(make()).toEqual([]);
    }
  });

  it('by contents: a target is built exactly when a path from a change meets no identical file; times by listing every chain', () => {
    for (let t = 0; t < 400; t++) {
      const f = random('contents');
      const v = parseMakeBuild(f).values!;
      const r = solveMakeBuild(v);
      const rule = new Map(v.rules.map((q) => [q.target, q]));
      const touched = (name: string): boolean => (rule.has(name) ? !v.same.includes(name) && rule.get(name)!.inputs.some(touched) : v.changed.includes(name));
      const want = v.rules.filter((q) => q.inputs.some(touched)).map((q) => q.target);
      expect(r.built).toEqual(want);
      const chains = (name: string, only: (n: string) => boolean): number[] => {
        const q = rule.get(name);
        if (!q || !only(name)) return [0];
        return q.inputs.flatMap((i) => chains(i, only)).map((x) => x + q.seconds);
      };
      expect(r.chain).toBe(Math.max(0, ...want.flatMap((n) => chains(n, (x) => want.includes(x)))));
      expect(r.fullChain).toBe(Math.max(...v.rules.flatMap((q) => chains(q.target, () => true))));
      expect(r.slowest.reduce((s, n) => s + rule.get(n)!.seconds, 0)).toBe(r.chain);
    }
  });

  it('examples work and mistakes are explained', () => {
    for (const e of MAKEBUILD_EXAMPLES) expect(parseMakeBuild(e.fields).error).toBeUndefined();
    const f = MAKEBUILD_EXAMPLES[0]!.fields;
    const err = (x: Partial<MakeBuildFields>) => parseMakeBuild({ ...f, ...x }).error;
    expect(err({ rules: '' })).toBe('Type 1 to 10 rules, such as app: main.o util.o (2).');
    expect(err({ rules: 'app main.o' })).toBe('"app main.o" is not a rule. Write a target, a colon, what it is made from, and the seconds in brackets.');
    expect(err({ rules: 'app: a b c d e f g (1)' })).toBe('app has too many inputs; use at most 6.');
    expect(err({ rules: 'app: 9$ (1)' })).toBe('"9$" is not a file name. Use up to 10 letters, digits, dots and dashes.');
    expect(err({ rules: 'app: a (1); app: b (1)' })).toBe('There are two rules for app.');
    expect(err({ rules: 'a: b (1); b: a (1)' })).toBe('These rules go round in a circle: a, b. No order can build them.');
    expect(err({ changed: '' })).toBe('Name at least one file that was changed.');
    expect(err({ changed: 'util.o' })).toBe('util.o is built by a rule. Change a source file instead.');
    expect(err({ changed: 'x.c' })).toBe('No rule uses a file called x.c.');
    expect(err({ by: 'contents', same: 'x.o' })).toBe('No rule builds a file called x.o.');
  });
});
