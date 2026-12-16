import { describe, expect, it } from 'vitest';
import { parseMealyMoore, solveMealyMoore, type MmMachine } from '../src/mealymoore';

const run = (...a: Parameters<typeof parseMealyMoore>) => {
  const p = parseMealyMoore(...a);
  if (!p.values) throw new Error(p.error);
  return solveMealyMoore(p.values);
};

const show = (m: MmMachine) =>
  m.states.map((q, i) => (m.kind === 'moore' ? `${q}/${m.stateOut[i]}: ` : `${q}: `) + m.inputs.map((a, k) => `${a}>${m.states[m.next[i]![k]!]}${m.kind === 'mealy' ? `/${m.out[i]![k]}` : ''}`).join(' ')).join(' | ');

/** Output of a machine on a string (Moore: without its first output). */
const runOn = (m: MmMachine, w: string[]) => {
  let q = 0;
  return w
    .map((a) => {
      const k = m.inputs.indexOf(a);
      const o = m.kind === 'mealy' ? m.out[q]![k]! : '';
      q = m.next[q]![k]!;
      return m.kind === 'mealy' ? o : m.stateOut[q]!;
    })
    .join('');
};

describe('Mealy and Moore conversion', () => {
  it('splits states of the textbook Mealy machine into a 6-state Moore machine', () => {
    const r = run('toMoore', 'q1: 0>q3/0 1>q2/0\nq2: 0>q2/1 1>q4/0\nq3: 0>q2/1 1>q1/1\nq4: 0>q4/1 1>q3/0', '0110');
    expect(show(r.moore)).toBe('q1/1: 0>q3 1>q20 | q20/0: 0>q21 1>q40 | q21/1: 0>q21 1>q40 | q3/0: 0>q21 1>q1 | q40/0: 0>q41 1>q3 | q41/1: 0>q41 1>q3');
    expect(r.splits.map((s) => s.copies.join(','))).toEqual(['q1', 'q20,q21', 'q3', 'q40,q41']);
    expect(r.steps[1]).toBe('Transitions into q2 output 0 and 1, so q2 splits into q20, q21.');
    expect([r.mealyOutput, r.mooreOutput, r.agree]).toEqual(['0101', '10101', true]);
    expect(r.answer).toBe('The 4-state Mealy machine becomes a 6-state Moore machine; on 0110 the outputs are 0101 and 1·0101.');
  });

  it('labels each transition with the output of the state it enters (Moore → Mealy)', () => {
    const r = run('toMealy', 'A/0: 0>B 1>A\nB/1: 0>B 1>C\nC/0: 0>A 1>C', '0011');
    expect(show(r.mealy)).toBe('A: 0>B/1 1>A/0 | B: 0>B/1 1>C/0 | C: 0>A/0 1>C/0');
    expect(r.steps[1]).toBe('A: 0 → B outputs 1, 1 → A outputs 0.');
    expect(r.answer).toBe('The 3-state Moore machine becomes a 3-state Mealy machine; on 0011 the outputs are 0·1100 and 1100.');
    expect(run('toMealy', 'A/0: 0>B 1>A\nB/1: 0>B 1>C\nC/0: 0>A 1>C', '').answer).toBe('The 3-state Moore machine becomes a 3-state Mealy machine.');
  });

  it('keeps a state with no incoming transition as one copy', () => {
    const r = run('toMoore', 'S: a>X/y b>X/n\nX: a>X/y b>X/n', 'ab');
    expect(r.splits[0]!.note).toBe('S has no incoming transition, so it stays one state; it is given output y (any output would do).');
    expect(show(r.moore)).toBe('S/y: a>Xy b>Xn | Xy/y: a>Xy b>Xn | Xn/n: a>Xy b>Xn');
    expect(r.mooreOutput).toBe('yyn');
  });

  it('gives the same outputs after the conversion, both ways (random machines and strings)', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 5);
      const inputs = ['0', '1', '2'].slice(0, 1 + Math.floor(rnd() * 3));
      const outs = ['a', 'b', 'c'].slice(0, 1 + Math.floor(rnd() * 3));
      const names = ['P', 'Q', 'R', 'S', 'T'].slice(0, n);
      const table = names.map((q) => `${q}: ${inputs.map((a) => `${a}>${names[Math.floor(rnd() * n)]}/${outs[Math.floor(rnd() * outs.length)]}`).join(' ')}`).join('\n');
      const w = Array.from({ length: Math.floor(rnd() * 16) }, () => inputs[Math.floor(rnd() * inputs.length)]!);
      const r = run('toMoore', table, w.join(''));
      expect(r.agree).toBe(true);
      expect(r.moore.states.length).toBeLessThanOrEqual(n * outs.length + n);
      expect(runOn(r.moore, w)).toBe(runOn(r.mealy, w));
      // And back: Moore → Mealy gives the same outputs again (when the Moore machine fits the 8-state limit).
      if (r.moore.states.length > 8) continue;
      const mooreText = r.moore.states.map((q, i) => `${q}/${r.moore.stateOut[i]}: ${r.moore.inputs.map((a, k) => `${a}>${r.moore.states[r.moore.next[i]![k]!]}`).join(' ')}`).join('\n');
      const back = run('toMealy', mooreText, w.join(''));
      expect(runOn(back.mealy, w)).toBe(runOn(r.mealy, w));
      expect(back.agree).toBe(true);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseMealyMoore('sideways', 'A: 0>A/1', '').error).toBe('Choose Mealy → Moore or Moore → Mealy.');
    expect(parseMealyMoore('toMoore', ' ', '').error).toBe('Type the Mealy machine, one state per line, such as "q1: 0>q2/1 1>q1/0".');
    expect(parseMealyMoore('toMealy', '', '').error).toBe('Type the Moore machine, one state per line, such as "A/0: 0>B 1>A".');
    expect(parseMealyMoore('toMoore', 'ABCDEFGHI'.split('').map((q) => `${q}: 0>A/1`).join('\n'), '').error).toBe('Use at most 8 states.');
    expect(parseMealyMoore('toMoore', 'A 0>A/1', '').error).toBe('"A 0>A/1" needs a colon after the state, such as "q1: 0>q2/1".');
    expect(parseMealyMoore('toMealy', 'A: 0>A', '').error).toBe('"A" should be a state and its output, such as "A/0".');
    expect(parseMealyMoore('toMoore', '1q: 0>1q/1', '').error).toBe('"1q" is not a state name: use a letter then up to 3 letters or digits, such as q1 or A.');
    expect(parseMealyMoore('toMoore', 'A: 0>A/1\nA: 0>A/0', '').error).toBe('State A is listed twice.');
    expect(parseMealyMoore('toMoore', 'A: 0>A', '').error).toBe('"0>A" in state A is not a move: write input>next/output, such as 0>q2/1.');
    expect(parseMealyMoore('toMoore', 'A: 01>A/1', '').error).toBe('"01" in state A is not an input symbol: use one letter or digit.');
    expect(parseMealyMoore('toMoore', 'A: 0>A/1 0>A/0', '').error).toBe('State A has two moves on input 0; a machine must be deterministic.');
    expect(parseMealyMoore('toMoore', 'A: 0>B/1', '').error).toBe('State A moves to B on 0, but B has no line of its own.');
    expect(parseMealyMoore('toMoore', 'A: 0>A/10', '').error).toBe('"10" in state A is not an output symbol: use one letter or digit.');
    expect(parseMealyMoore('toMoore', 'A:', '').error).toBe('State A has no moves.');
    expect(parseMealyMoore('toMoore', 'A: 0>A/1 1>A/1 2>A/1 3>A/1', '').error).toBe('Use at most 3 input symbols.');
    expect(parseMealyMoore('toMoore', 'A: 0>B/1 1>A/1\nB: 0>A/0', '').error).toBe('State B has no move on input 1; every state needs a move on every input.');
    expect(parseMealyMoore('toMoore', 'A: 0>B/1\nB: 0>A/0 1>A/1', '').error).toBe('State B has a move on 1, which A does not; every state needs the same inputs.');
    expect(parseMealyMoore('toMoore', 'A: 0>A/1', '0'.repeat(17)).error).toBe('Use a test string of at most 16 symbols.');
    expect(parseMealyMoore('toMoore', 'A: 0>A/1 1>A/0', '012').error).toBe('The test string uses "2", which is not an input of the machine (0, 1).');
  });
});
