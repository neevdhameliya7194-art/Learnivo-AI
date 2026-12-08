import { describe, expect, it } from 'vitest';
import { parseTm, parseTmInput, runTm } from '../src/turing';

const INCREMENT = 'q0 0 -> q0 0 R\nq0 1 -> q0 1 R\nq0 _ -> q1 _ L\nq1 1 -> q1 0 L\nq1 0 -> qa 1 S\nq1 _ -> qa 1 S';
const ANBN = 'q0 0 -> q1 X R\nq0 Y -> q3 Y R\nq1 0 -> q1 0 R\nq1 Y -> q1 Y R\nq1 1 -> q2 Y L\nq2 0 -> q2 0 L\nq2 Y -> q2 Y L\nq2 X -> q0 X R\nq3 Y -> q3 Y R\nq3 _ -> qa _ S';
const LOOP = 'q0 0 -> q0 0 R\nq0 _ -> q0 _ R\nq0 1 -> qa 1 S';
const tm = (rules: string, accept = 'qa') => parseTm(rules, accept).machine!;

describe('Turing machine', () => {
  it('binary increment, move by move', () => {
    const r = runTm(tm(INCREMENT), '1011');
    expect(r.outcome).toBe('accept');
    expect(r.finalTape).toBe('1100');
    expect(r.moves).toBe(8);
    expect(r.steps).toHaveLength(9);
    expect(r.steps[0]).toEqual({ step: 0, state: 'q0', tape: '[1]011', id: 'q0 1011', rule: '(q0, 1) → (q0, 1, R)' });
    expect(r.steps[4]).toEqual({ step: 4, state: 'q0', tape: '1011[_]', id: '1011 q0 _', rule: '(q0, _) → (q1, _, L)' });
    expect(r.steps[5]!.tape).toBe('101[1]');
    expect(r.steps[8]).toEqual({ step: 8, state: 'qa', tape: '1[1]00', id: '1 qa 100', rule: null });
    expect(r.verdict).toBe('Accepted: the machine halts in the accepting state qa after 8 moves.');
    expect(runTm(tm(INCREMENT), '111').finalTape).toBe('1000');
    expect(runTm(tm(INCREMENT), '').finalTape).toBe('1');
    expect(runTm(tm(INCREMENT), '0').finalTape).toBe('1');
  });
  it('recognises 0ⁿ1ⁿ and rejects the rest with the reason', () => {
    const m = tm(ANBN);
    expect(runTm(m, '0011').outcome).toBe('accept');
    expect(runTm(m, '0011').finalTape).toBe('XXYY');
    expect(runTm(m, '01').outcome).toBe('accept');
    expect(runTm(m, '000111').outcome).toBe('accept');
    for (const bad of ['', '0', '1', '001', '011', '0101', '10']) expect(runTm(m, bad).outcome).toBe('reject');
    expect(runTm(m, '001').verdict).toBe('Rejected: in state q1 reading _ there is no rule, and q1 is not an accepting state (7 moves).');
    expect(runTm(m, '').verdict).toBe('Rejected: in state q0 reading _ there is no rule, and q0 is not an accepting state (0 moves).');
  });
  it('stops at the step limit and says it cannot decide', () => {
    const r = runTm(tm(LOOP), '00');
    expect(r.outcome).toBe('limit');
    expect(r.moves).toBe(300);
    expect(r.steps).toHaveLength(301);
    expect(r.verdict).toBe('Not decided: the machine is still running after 300 moves on 00. It may loop for ever, or it may only need more moves; no program can tell in general.');
    expect(runTm(tm(LOOP), '01').outcome).toBe('accept');
    expect(runTm(tm(LOOP), '', 10).verdict).toContain('after 10 moves on the empty string');
  });
  it('reads rules in several spellings and explains mistakes', () => {
    const m = parseTm('(q0, a) → (q1, □, R); q1 blank => halt b s', 'halt').machine!;
    expect(m.rules.map((r) => r.text)).toEqual(['(q0, a) → (q1, _, R)', '(q1, _) → (halt, b, S)']);
    expect(m.start).toBe('q0');
    expect(m.states).toEqual(['q0', 'q1', 'halt']);
    expect(m.inputSymbols).toEqual(['a']);
    expect(runTm(m, 'a').finalTape).toBe('b');
    expect(parseTm('', 'qa').error).toBe('Type the rules, one per line, like q0 1 -> q0 0 R.');
    expect(parseTm('q0 1 -> q0 0', 'qa').error).toBe('"q0 1 -> q0 0" is not a rule. Write it as state read -> state write move, like q0 1 -> q0 0 R.');
    expect(parseTm('q0 1 -> q0 0 X', 'q0').error).toBe('The move in "q0 1 -> q0 0 X" must be L, R or S.');
    expect(parseTm('q0 10 -> q0 0 R', 'q0').error).toBe('In "q0 10 -> q0 0 R" the symbols read and written must be single characters (use _ for the blank).');
    expect(parseTm('0q 1 -> q0 0 R', 'q0').error).toBe('State names in "0q 1 -> q0 0 R" must start with a letter and be short, like q0 or halt.');
    expect(parseTm('q0 1 -> q0 0 R\nq0 1 -> q1 1 L', 'q0').error).toBe('There are two rules for state q0 reading 1. A deterministic machine has at most one.');
    expect(parseTm('q0 1 -> q0 0 R', '').error).toBe('Name at least one accepting state, like qa.');
    expect(parseTm('q0 1 -> q0 0 R', 'qz').error).toBe('The accepting state qz does not appear in any rule.');
    const inc = tm(INCREMENT);
    expect(parseTmInput(' 10 1 ', inc).input).toBe('101');
    expect(parseTmInput('102', inc).error).toBe('No rule reads the symbol 2, so the machine would stop on it at once. Use only 0, 1.');
    expect(parseTmInput('1_1', inc).error).toBe('The input cannot contain the blank symbol _.');
    expect(parseTmInput('1111111111111', inc).error).toBe('Use an input of at most 12 symbols.');
  });
  it('every binary number up to 255 is incremented correctly, and 0ⁿ1ⁿ agrees with the definition on every string up to length 8', () => {
    const inc = tm(INCREMENT);
    for (let v = 0; v < 256; v++) {
      const r = runTm(inc, v.toString(2));
      expect(r.outcome).toBe('accept');
      expect(parseInt(r.finalTape, 2)).toBe(v + 1);
      // Each step's rule really applies to the configuration it is shown with.
      for (const s of r.steps.slice(0, -1)) expect(s.rule!.startsWith(`(${s.state}, ${/\[(.)\]/.exec(s.tape)![1]})`)).toBe(true);
    }
    const m = tm(ANBN);
    for (let len = 0; len <= 8; len++)
      for (let bits = 0; bits < 1 << len; bits++) {
        const s = bits.toString(2).padStart(len, '0').slice(0, len);
        const want = len > 0 && len % 2 === 0 && s === '0'.repeat(len / 2) + '1'.repeat(len / 2);
        expect(runTm(m, s).outcome).toBe(want ? 'accept' : 'reject');
      }
  });
});
