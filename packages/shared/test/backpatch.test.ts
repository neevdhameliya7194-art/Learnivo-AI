import { describe, expect, it } from 'vitest';
import { bpInstrText, parseBackpatch, solveBackpatch, type BpExpr, type BpInstr, type BpStmt } from '../src/backpatch';

const run = (text: string) => {
  const p = parseBackpatch(text);
  if (!p.values) throw new Error(p.error);
  return solveBackpatch(p.values);
};
const code = (text: string) => run(text).code.map((x, i) => `${100 + i}: ${bpInstrText(x)}`);

type Env = Record<string, number>;
const val = (x: string, env: Env) => (/^\d/.test(x) ? Number(x) : (env[x] ?? 0));
const calc = (a: number, op: string, b: number) => (op === '+' ? a + b : op === '-' ? a - b : op === '*' ? (a * b) % 1000 : b === 0 ? 0 : op === '/' ? Math.trunc(a / b) : a % b);
const rel = (a: number, op: string, b: number) => ({ '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b, '==': a === b, '!=': a !== b })[op]!;

/** Run the generated instructions; the trace records every comparison made. */
function machine(prog: BpInstr[], env: Env, limit: number) {
  const trace: string[] = [];
  let pc = 0;
  for (let n = 0; pc < prog.length; n++) {
    if (n > limit) return null;
    const x = prog[pc]!;
    const w = x.text.split(' ');
    if (!x.jump) {
      env[w[0]!] = w.length === 3 ? val(w[2]!, env) : calc(val(w[2]!, env), w[3]!, val(w[4]!, env));
      pc++;
    } else if (w[0] === 'if') {
      trace.push(x.text);
      pc = rel(val(w[1]!, env), w[2]!, val(w[3]!, env)) ? x.target! - 100 : pc + 1;
    } else pc = x.target! - 100;
  }
  return trace;
}

/** The same program followed directly on its tree, with short-circuit && and ||. */
function direct(program: BpStmt[], env: Env, limit: number) {
  const trace: string[] = [];
  let n = 0;
  const cond = (e: BpExpr): boolean => {
    if (e.k === 'const') return e.v;
    if (e.k === 'not') return !cond(e.a);
    if (e.k === 'rel') {
      trace.push(`if ${e.a} ${e.op} ${e.b} goto`);
      return rel(val(e.a, env), e.op, val(e.b, env));
    }
    return e.k === 'and' ? cond(e.a) && cond(e.b) : cond(e.a) || cond(e.b);
  };
  const go = (s: BpStmt): void => {
    if (++n > limit) throw new Error('limit');
    if (s.k === 'assign') env[s.to] = s.op ? calc(val(s.a, env), s.op, val(s.b!, env)) : val(s.a, env);
    else if (s.k === 'block') s.body.forEach(go);
    else if (s.k === 'if') {
      if (cond(s.cond)) go(s.then);
      else if (s.else) go(s.else);
    } else
      while (cond(s.cond)) {
        if (++n > limit) throw new Error('limit');
        go(s.body);
      }
  };
  try {
    program.forEach(go);
    return trace;
  } catch {
    return null;
  }
}

describe('Backpatching', () => {
  it('the dragon-book expression x < 100 || x > 200 && x != y', () => {
    expect(code('if (x < 100 || x > 200 && x != y) x = 0;')).toEqual([
      '100: if x < 100 goto 106',
      '101: goto 102',
      '102: if x > 200 goto 104',
      '103: goto 107',
      '104: if x != y goto 106',
      '105: goto 107',
      '106: x = 0',
    ]);
  });

  it('while with if–else inside', () => {
    expect(code('while (a < b) { if (c < d) x = y + z; else x = y - z; }')).toEqual([
      '100: if a < b goto 102',
      '101: goto 108',
      '102: if c < d goto 104',
      '103: goto 106',
      '104: x = y + z',
      '105: goto 100',
      '106: x = y - z',
      '107: goto 100',
    ]);
  });

  it('! swaps the lists and writes nothing; true and false need one jump', () => {
    expect(code('if (!(a < b)) x = 1;')).toEqual(['100: if a < b goto 103', '101: goto 102', '102: x = 1']);
    expect(code('while (true) x = x + 1;')).toEqual(['100: goto 101', '101: x = x + 1', '102: goto 100']);
  });

  it('steps start with empty targets and end with none empty', () => {
    const r = run('if (a < b && c < d) x = 1; y = 2;');
    expect(r.steps[0]!.code.map(bpInstrText)).toEqual(['if a < b goto _', 'goto _']);
    expect(r.steps[1]!.note).toBe('backpatch({100}, 102): if the left side of && is true, test the right side.');
    expect(r.steps.at(-1)!.code.every((x) => !x.jump || x.target !== null)).toBe(true);
    expect(r.answer).toBe('One pass gives 6 instructions, with 4 jump targets backpatched.');
  });

  it('random programs: the code does what the program says, testing the same conditions in the same order', () => {
    let seed = 77;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const v = () => 'abcd'[rnd(4)]!;
    const cond = (d: number): string => {
      const k = d ? rnd(5) : 0;
      if (k === 1) return `(${cond(d - 1)} && ${cond(d - 1)})`;
      if (k === 2) return `(${cond(d - 1)} || ${cond(d - 1)})`;
      if (k === 3) return `!(${cond(d - 1)})`;
      return rnd(12) ? `${v()} ${['<', '>', '<=', '>=', '==', '!='][rnd(6)]} ${rnd(2) ? v() : rnd(9)}` : rnd(2) ? 'true' : 'false';
    };
    const stmt = (d: number): string => {
      const k = d ? rnd(5) : 0;
      if (k === 1) return `if (${cond(2)}) ${stmt(d - 1)}`;
      if (k === 2) return `if (${cond(1)}) { ${stmt(d - 1)} } else ${stmt(d - 1)}`;
      if (k === 3) return `while (${cond(1)}) { ${stmt(d - 1)} ${v()} = ${v()} + 1; }`;
      if (k === 4) return `{ ${stmt(d - 1)} ${stmt(d - 1)} }`;
      return `${v()} = ${v()} ${'+-*/%'[rnd(5)]} ${1 + rnd(5)};`;
    };
    let compared = 0;
    for (let t = 0; t < 1500; t++) {
      const p = parseBackpatch(`${stmt(2)} ${stmt(1)}`);
      if (!p.values) continue;
      const r = solveBackpatch(p.values);
      expect(r.code.every((x) => !x.jump || (x.target! >= 100 && x.target! <= r.end))).toBe(true);
      const env = Object.fromEntries([...'abcd'].map((x) => [x, rnd(10)]));
      const e1 = { ...env };
      const e2 = { ...env };
      const a = direct(p.values.program, e1, 300);
      if (!a) continue;
      expect(machine(r.code, e2, 5000)).toEqual(a);
      expect(e2).toEqual(e1);
      compared++;
    }
    expect(compared).toBeGreaterThan(800);
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseBackpatch(t).error;
    expect(e('')).toBe('Type a statement, like if (a < b) x = 1;');
    expect(e('if a < b x = 1;')).toBe('"(" is missing after if, before "a".');
    expect(e('if (a < b) x = 1')).toBe('";" is missing after an assignment at the end.');
    expect(e('if (a) x = 1;')).toBe('Compare "a" with something, like a < 10.');
    expect(e('while (a < b) { x = 1;')).toBe('"}" is missing after a block at the end.');
    expect(e('x = a + b * c;')).toBe('Use at most one arithmetic operator in an assignment, like x = y + 1.');
    expect(e('x = 1; # y')).toBe('"#" is not understood here.');
    expect(e('if (a < ) x = 1;')).toBe('A name or a whole number is missing before ")".');
    expect(e('if (a < b)')).toBe('A statement is missing at the end. Use an assignment, if, while or { }.');
    expect(e('while (a < 1) { }')).toBe('Put at least one statement inside { }.');
    expect(e('x = 1; '.repeat(41))).toBe('This makes more than 40 instructions. Use a shorter program.');
  });
});
