import { describe, expect, it } from 'vitest';
import { parseBlockOpt, runBlock, showBlockInstr, solveBlockOpt } from '../src/blockopt';

const run = (code: string, liveOut: string) => {
  const p = parseBlockOpt({ code, liveOut });
  if (!p.values) throw new Error(p.error);
  return solveBlockOpt(p.values);
};

describe('Basic-block optimisation', () => {
  it('propagates, folds, simplifies and removes dead code in the textbook block', () => {
    const r = run('a = 4\nb = a * 2\nc = b + x\nd = c\ne = d * 1\nf = e - 0\ng = a + b\ny = f + g', 'y');
    expect(r.answer).toBe(
      'The block goes from 8 instructions to 2: c = 8 + x; y = c + 12. Changes: 5 constants propagated, 3 copies propagated, 2 constant folds, 2 algebraic simplifications, 6 dead assignments removed.',
    );
    expect(r.steps.map((s) => s.note)).toEqual([
      'The block as written: 8 instructions; live at exit: y.',
      'Line 2: b = a * 2 becomes b = 8 (a is 4; folded to 8).',
      'Line 3: c = b + x becomes c = 8 + x (b is 8).',
      'Line 5: e = d * 1 becomes e = c (d is a copy of c; x * 1 = x).',
      'Line 6: f = e − 0 becomes f = c (e is a copy of c; x − 0 = x).',
      'Line 7: g = a + b becomes g = 12 (a is 4; b is 8; folded to 12).',
      'Line 8: y = f + g becomes y = c + 12 (f is a copy of c; g is 12).',
      'Dead code: lines 1 (a = 4), 2 (b = 8), 4 (d = c), 5 (e = c), 6 (f = c), 7 (g = 12) are removed: the value is never used later and is not live at exit.',
    ]);
    expect(r.rounds).toBe(2);
    expect(r.removed).toBe(6);
  });

  it('stops a copy at a reassignment of its source', () => {
    const r = run('t1 = a\nt2 = t1 + b\na = 7\nt3 = t1 * a\nx = t2 - t3', 'x');
    expect(r.steps[2]!.note).toBe('Line 4: t3 = t1 * a becomes t3 = t1 * 7 (a is 7).');
    expect(r.final.map(showBlockInstr)).toEqual(['t2 = a + b', 't3 = a * 7', 'x = t2 − t3']);
    expect(r.rounds).toBe(3);
  });

  it('applies identities, including x − x, and keeps live variables', () => {
    const r = run('t = x * 0\nu = t + y\nv = u / 1\nw = v - v', 'v w');
    expect(r.final.map(showBlockInstr)).toEqual(['v = y', 'w = 0']);
    expect(r.counts['algebraic simplification']).toBe(4);
    expect(r.steps.find((s) => s.line === 3)!.note).toBe('Line 4: w = v − v becomes w = 0 (v is a copy of y; x − x = 0).');
  });

  it('never folds a division by zero and truncates division towards zero', () => {
    const r = run('a = 6\nb = 0\nc = a / b\nd = a - 10\ne = d / 4', 'c e');
    expect(r.final.map(showBlockInstr)).toEqual(['c = 6 / 0', 'e = −1']);
    expect(r.steps.filter((s) => s.note.includes('stays'))).toHaveLength(0);
    expect(run('a = 7\nb = a / 0', 'b').steps.at(-1)!.note).toBe('Dead code: line 1 (a = 7) is removed: the value is never used later and is not live at exit.');
    expect(run('a = 5\nb = a / 0', 'a b').steps[1]!.note).toBe('Line 2: b = a / 0 becomes b = 5 / 0 (a is 5; division by zero is left alone).');
  });

  it('leaves a block alone when there is nothing to do', () => {
    const r = run('a = b + c\nd = a', 'a d');
    expect(r.answer).toBe('Nothing to optimise: all 2 instructions stay as written.');
    expect(r.rounds).toBe(1);
  });

  it('keeps the values of the live variables on random blocks and inputs', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
    const vars = ['a', 'b', 'c', 'd', 'x', 'y'];
    const ops = ['+', '-', '*', '/'];
    const arg = () => (rnd() < 0.35 ? String(Math.floor(rnd() * 5) - (rnd() < 0.2 ? 2 : 0)) : vars[Math.floor(rnd() * vars.length)]!);
    for (let t = 0; t < 400; t++) {
      const n = 2 + Math.floor(rnd() * 8);
      const lines = Array.from({ length: n }, () => `${vars[Math.floor(rnd() * 4)]} = ${rnd() < 0.3 ? arg() : `${arg()} ${ops[Math.floor(rnd() * 4)]} ${arg()}`}`);
      const live = vars.filter(() => rnd() < 0.4);
      const r = run(lines.join('\n'), live.join(' '));
      expect(r.final.length).toBeLessThanOrEqual(n);
      for (let k = 0; k < 5; k++) {
        const env = Object.fromEntries(vars.map((v) => [v, Math.floor(rnd() * 21) - 10]));
        const before = runBlock(r.input.code, env);
        const after = runBlock(r.final, env);
        if (!before) continue;
        // Dead code may have contained the only division by zero, so only a crash-free original is compared.
        expect(after).not.toBeNull();
        for (const v of live) expect(after![v]! + 0, `${lines.join('; ')} | live ${live.join(' ')} | ${v}`).toBe(before[v]! + 0);
      }
    }
  });

  it('explains every mistake', () => {
    const e = (code: string, liveOut = '') => parseBlockOpt({ code, liveOut }).error;
    expect(e('')).toBe('Type the block, one instruction per line, such as t1 = a + 4.');
    expect(e(Array.from({ length: 21 }, (_, i) => `a = ${i}`).join('\n'))).toBe('Use at most 20 instructions.');
    expect(e('a = b + c + d')).toBe('Line 1: write x = y, or x = y op z with op one of + − * /, using names and whole numbers.');
    expect(e('a = b % c')).toBe('Line 1: write x = y, or x = y op z with op one of + − * /, using names and whole numbers.');
    expect(e('averylongname = 1')).toBe('Line 1: names are a letter or _, then up to 7 letters, digits or _.');
    expect(e('a = averylongname')).toBe('Line 1: names are a letter or _, then up to 7 letters, digits or _.');
    expect(e('a = 2000000')).toBe('Line 1: keep constants between −1000000 and 1000000.');
    expect(e('a = 1', 'a 9b')).toBe('“9b” is not a variable name: list the variables needed after the block, separated by spaces.');
    expect(e('a = 1', 'a a')).toBe('A variable is listed twice in “live at exit”.');
    expect(parseBlockOpt({ code: 'a = b − −3; c = a × 2', liveOut: 'c' }).values!.code.map(showBlockInstr)).toEqual(['a = b − −3', 'c = a * 2']);
  });
});
