import { describe, expect, it } from 'vitest';
import { decTableTestCase, parseDecisionTable, showDecTableRule, solveDecisionTable, type DecTableInput } from '../src/dtable';
import { evaluate, parseFormula } from '../src/proplogic';

const run = (c: string, a: string) => {
  const p = parseDecisionTable(c, a);
  if (!p.values) throw new Error(p.error);
  return solveDecisionTable(p.values);
};
const ATM = ['c: card valid?\np: PIN correct?\nb: balance enough?\nl: within daily limit?', 'Reject card: ~c\nAsk PIN again: c & ~p\nDispense cash: c & p & b & l\nRefuse amount: c & p & (~b | ~l)'] as const;

/** Independent check: the fewest uniform patterns, by trying every set of patterns of size k. */
function fewest(n: number, acts: string[]): number {
  const pats: number[][] = [];
  for (let code = 0; code < 3 ** n; code++) {
    const vals = Array.from({ length: n }, (_, i) => Math.floor(code / 3 ** i) % 3);
    const cells = Array.from({ length: 2 ** n }, (_, k) => k).filter((k) => vals.every((v, i) => v === 2 || v === ((k >> (n - 1 - i)) & 1)));
    if (cells.every((k) => acts[k] === acts[cells[0]!])) pats.push(cells);
  }
  for (let size = 1; ; size++) {
    const pick = (start: number, left: number, used: Set<number>): boolean => {
      if (!left) return used.size === 2 ** n;
      for (let i = start; i < pats.length; i++) {
        if (pats[i]!.some((k) => used.has(k))) continue;
        if (pick(i + 1, left - 1, new Set([...used, ...pats[i]!]))) return true;
      }
      return false;
    };
    if (pick(0, size, new Set())) return size;
  }
}

/** Independent check: every combination matches exactly one collapsed rule, with the right actions. */
function checkPartition(inp: DecTableInput, rules: { values: (boolean | null)[]; actions: boolean[] }[]) {
  const n = inp.conditions.length;
  const fs = inp.actions.map((a) => parseFormula(a.formula).formula!);
  for (let k = 0; k < 2 ** n; k++) {
    const vals = Array.from({ length: n }, (_, i) => ((k >> i) & 1) === 1);
    const env: Record<string, boolean> = {};
    inp.conditions.forEach((c, i) => (env[c.letter] = vals[i]!));
    const hits = rules.filter((r) => r.values.every((v, i) => v === null || v === vals[i]));
    expect(hits).toHaveLength(1);
    expect(hits[0]!.actions).toEqual(fs.map((f) => evaluate(f, env)));
  }
}

describe('decision-table testing', () => {
  it('the ATM table: 16 rules collapse to 5 test cases', () => {
    const r = run(...ATM);
    expect(r.full).toHaveLength(16);
    expect(r.collapsed.map((x) => showDecTableRule(x, r.input))).toEqual([
      'c=T p=T b=T l=T → Dispense cash',
      'c=T p=T b=− l=F → Refuse amount',
      'c=T p=T b=F l=T → Refuse amount',
      'c=T p=F b=− l=− → Ask PIN again',
      'c=F p=− b=− l=− → Reject card',
    ]);
    expect(r.collapsed.map((x) => x.covers.length)).toEqual([1, 2, 1, 4, 8]);
    expect(r.merges).toEqual([
      'R2 + R4: the same actions whatever b is, so b = −',
      'R5 + R6 + R7 + R8: the same actions whatever b and l are, so b, l = −',
      'R9 + R10 + R11 + R12 + R13 + R14 + R15 + R16: the same actions whatever p and b and l are, so p, b, l = −',
    ]);
    expect(r.answer).toBe('16 rules in the full table collapse to 5, so 5 test cases cover every combination.');
    expect(decTableTestCase(r.collapsed[3]!, r.input)).toBe('c=T, p=F, b=T, l=T');
    checkPartition(r.input, r.collapsed);
  });

  it('the shop discount: two merges and one gap', () => {
    const r = run('m: member?\nb: bill at least 1000?\nc: has a coupon?', '10% off: m & b\n5% off: (m & ~b) | (~m & c)\nFree delivery: b');
    expect(r.full.map((x) => x.values.map((v) => (v ? 'T' : 'F')).join(''))).toEqual(['TTT', 'TTF', 'TFT', 'TFF', 'FTT', 'FTF', 'FFT', 'FFF']);
    expect(r.noAction).toEqual([8]);
    expect(r.collapsed).toHaveLength(6);
    expect(r.answer).toBe('8 rules in the full table collapse to 6, so 6 test cases cover every combination; 1 rule has no action (R8).');
  });

  it('a gap where the specification says nothing', () => {
    const r = run('u: username valid?\np: password valid?', 'Show home page: u & p\nWrong password message: u & ~p');
    expect(r.noAction).toEqual([3, 4]);
    expect(showDecTableRule(r.collapsed[2]!, r.input)).toBe('u=F p=− → no action');
    expect(r.answer).toBe('4 rules in the full table collapse to 3, so 3 test cases cover every combination; 2 rules have no action (R3, R4).');
  });

  it('one condition, and an action that always happens', () => {
    const r = run('a: adult?', 'Admit: a | ~a');
    expect(r.collapsed).toHaveLength(1);
    expect(r.collapsed[0]!.values).toEqual([null]);
    expect(r.answer).toBe('2 rules in the full table collapse to 1, so 1 test case covers every combination.');
  });

  it('random tables: the collapsed rules cover every combination exactly once, and are the fewest possible', () => {
    let seed = 9;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const letters = ['a', 'b', 'c', 'd'];
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 4);
      const ls = letters.slice(0, n);
      const lit = () => `${rnd() < 0.5 ? '~' : ''}${ls[Math.floor(rnd() * n)]}`;
      const acts = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => `A${i + 1}: ${lit()} ${rnd() < 0.5 ? '&' : '|'} ${lit()}`);
      const r = run(ls.map((l) => `${l}: q`).join('\n'), acts.join('\n'));
      checkPartition(r.input, r.collapsed);
      if (n <= 3 || t % 30 === 0) expect(r.collapsed).toHaveLength(fewest(n, r.full.map((x) => x.actions.join())));
      expect(r.collapsed.reduce((s, x) => s + x.covers.length, 0)).toBe(2 ** n);
      r.collapsed.forEach((x) => expect(x.covers).toHaveLength(2 ** x.values.filter((v) => v === null).length));
    }
  }, 20000); // About 1 s alone; slower when the whole check runs in parallel.

  it('clear mistakes', () => {
    expect(parseDecisionTable('', 'A: a').error).toBe('Type one condition per line: a letter, a colon and the question, such as "m: member?".');
    expect(parseDecisionTable('a: 1\nb: 2\nc: 3\nd: 4\ne: 5', 'A: a').error).toBe('Use at most 4 conditions (16 rules).');
    expect(parseDecisionTable('member?', 'A: a').error).toBe('"member?" should be a letter, a colon and the condition, such as "m: member?".');
    expect(parseDecisionTable('t: tall?', 'A: t').error).toBe('The letters t and f mean true and false; pick another letter.');
    expect(parseDecisionTable('a: x\nA: y', 'A: a').error).toBe('The letter a is used for two conditions.');
    expect(parseDecisionTable('a: x', '').error).toBe('Type one action per line: its name, a colon and when it happens, such as "Discount: m & b".');
    expect(parseDecisionTable('a: x', 'A: a\nB: a\nC: a\nD: a\nE: a\nF: a').error).toBe('Use at most 5 actions.');
    expect(parseDecisionTable('a: x', 'Discount').error).toBe('"Discount" should be an action name, a colon and a formula, such as "Discount: m & b".');
    expect(parseDecisionTable('a: x', 'Discount: a & b').error).toBe('Discount uses b, which is not one of the conditions.');
    expect(parseDecisionTable('a: x', 'Discount: a &').error).toMatch(/^Discount: /);
  });
});
