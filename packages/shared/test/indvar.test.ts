import { describe, expect, it } from 'vitest';
import { aptitudeRng } from '../src/aptitude';
import { IND_EXAMPLES, indForm, parseInd, solveInd } from '../src/indvar';

const base = IND_EXAMPLES[0]!;
const run = (t: Partial<typeof base>) => {
  const p = parseInd({ ...base, ...t });
  if (!p.values) throw new Error(p.error);
  return solveInd(p.values);
};

/** Runs a listing and returns the values seen at each “use” line, with the operations counted. */
function execute(code: string[]) {
  const env: Record<string, number> = {};
  const seen: number[][] = [];
  const ops = { mul: 0, add: 0 };
  const num = (s: string) => Number(s.replace('−', '-'));
  const val = (s: string) => (/^[−-]?\d/.test(s) ? num(s) : env[s]!);
  const w = code.findIndex((l) => l.startsWith('while'));
  const doLine = (l: string, count: boolean) => {
    const t = l.trim();
    if (t.startsWith('use ')) return void seen.push(t.slice(4).split(', ').map((n) => env[n]! + 0));
    const [name, rhs] = t.split(' = ') as [string, string];
    const parts = rhs.split(' ');
    let v = val(parts[0]!);
    for (let i = 1; i < parts.length; i += 2) {
      const b = val(parts[i + 1]!);
      if (parts[i] === '*') v *= b;
      else v += parts[i] === '+' ? b : -b;
      if (count) ops[parts[i] === '*' ? 'mul' : 'add']++;
    }
    env[name] = v;
  };
  code.slice(0, w).forEach((l) => doLine(l, false));
  const m = /^while (\w+) (<=|>=) (\S+):$/.exec(code[w]!)!;
  while (m[2] === '<=' ? env[m[1]!]! <= num(m[3]!) : env[m[1]!]! >= num(m[3]!)) {
    code.slice(w + 1).forEach((l) => doLine(l, true));
    if (seen.length > 100) throw new Error('endless');
  }
  return { seen, ops };
}

describe('induction variables', () => {
  it('array addresses: 4*i becomes +4', () => {
    const r = run({});
    expect(r.after).toEqual(['i = 0', 't = 0', 'u = 100', 'while i <= 9:', '  use t, u', '  t = t + 4', '  u = u + 4', '  i = i + 1']);
    expect(r.answer).toBe('10 multiplications become additions: the loop takes 30 cycles instead of 50.');
  });

  it('a chain is linear in i too', () => {
    const r = run(IND_EXAMPLES[1]!);
    expect(r.vars.map(indForm)).toEqual(['3·i + 2', '6·i + 3']);
    expect(r.vars.map((v) => v.inc)).toEqual([3, 6]);
  });

  it('random loops: all three listings give the same values, with the operations as counted', () => {
    const g = aptitudeRng(11);
    const int = (lo: number, hi: number) => lo + Math.floor(g() * (hi - lo + 1));
    for (let n = 0; n < 400; n++) {
      const names = ['t', 'u', 'v', 'w'].slice(0, int(1, 4));
      const code = names.map((name, i) => {
        const from = ['i', ...names.slice(0, i)][int(0, i)]!;
        const m = int(1, 9) * (g() < 0.4 ? -1 : 1);
        const b = int(-20, 20);
        return `${name} = ${g() < 0.7 ? `${m}*` : ''}${from}${b ? (b < 0 ? ` - ${-b}` : ` + ${b}`) : ''}`;
      });
      const start = int(-10, 10);
      const step = int(1, 4);
      const r = run({ start: String(start), last: String(start + int(0, 18)), step: String(step), code: code.join('\n') });
      const [a, b, c] = [execute(r.before), execute(r.after), execute(r.noI!)];
      expect(b.seen).toEqual(a.seen);
      expect(c.seen).toEqual(a.seen);
      expect(r.table.map((row) => row.slice(1))).toEqual(a.seen);
      expect(a.ops).toEqual({ mul: r.muls, add: r.addsBefore });
      expect(b.ops).toEqual({ mul: 0, add: r.addsAfter });
      expect(c.ops.add).toBe(r.addsAfter - r.rounds);
    }
  });

  it('says when there is nothing to gain', () => {
    expect(run({ code: 't = i + 4' }).answer).toBe('There is no multiplication to remove: the loop still takes 20 cycles.');
    expect(run({ code: 't = i' }).answer).toBe('There is no multiplication to remove: the loop would take 20 cycles instead of 10, so leave it as it is.');
    expect(run({ last: '0', code: 't = 2*i' }).answer).toContain('1 multiplication becomes additions');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<typeof base>) => parseInd({ ...base, ...t }).error;
    expect(bad({ start: 'x' })).toBe('The first value of i is a whole number from −100 to 100.');
    expect(bad({ last: '101' })).toBe('The last value of i is a whole number from −100 to 100.');
    expect(bad({ step: '0' })).toBe('The step is a whole number from 1 to 20.');
    expect(bad({ last: '-1' })).toBe('The loop never runs: the last value of i is below the first.');
    expect(bad({ last: '20' })).toBe('Keep the loop to 20 rounds or fewer.');
    expect(bad({ mulCost: '0' })).toBe('A multiplication takes 1 to 20 cycles.');
    expect(bad({ code: '' })).toBe('Write 1 to 4 lines, such as t = 4*i.');
    expect(bad({ code: 't = i*i' })).toBe('“t = i*i” should look like t = 4*i + 2.');
    expect(bad({ code: 'i = 2*i' })).toBe('The loop itself changes i, so a line may not set it.');
    expect(bad({ code: 't = 2*i\nt = 3*i' })).toBe('“t” is set twice. Use a new name.');
    expect(bad({ code: 't = 2*z' })).toBe('“z” is not i or a name from a line above.');
    expect(bad({ code: 't = 101*i' })).toBe('Multiply by at most 100 and add at most 1000.');
    expect(bad({ code: 't = 0*i' })).toBe('“t” multiplies by 0, so it never changes.');
  });
});
