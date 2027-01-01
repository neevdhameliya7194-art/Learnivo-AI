import { describe, expect, it } from 'vitest';
import { parseTableFill, solveTableFill, type TableFillInput } from '../src/tablefill';

const run = (...a: Parameters<typeof parseTableFill>) => {
  const p = parseTableFill(...a);
  if (!p.values) throw new Error(p.error);
  return solveTableFill(p.values);
};

const accepts = (inp: TableFillInput, s: number, w: string) => {
  for (const ch of w === 'ε' ? '' : w) s = inp.next[s]![Number(ch)]!;
  return inp.accepting.includes(s);
};

describe('DFA minimisation by table filling', () => {
  it('the classic eight-state example: D unreachable, A = E and B = H', () => {
    const r = run('A: B F; B: G C; C: A C; D: C G; E: H F; F: C G; G: G E; H: G C', 'C');
    expect(r.unreachable).toEqual([3]);
    expect(r.classes.map((c) => c.map((i) => 'ABCDEFGH'[i]).join(''))).toEqual(['AE', 'BH', 'C', 'F', 'G']);
    expect(r.rounds.map((x) => x.marks.length)).toEqual([6, 11, 2, 0]);
    expect(r.minimal).toEqual([
      { name: 'AE', next: [1, 3], accepting: false, start: true },
      { name: 'BH', next: [4, 2], accepting: false, start: false },
      { name: 'C', next: [0, 2], accepting: true, start: false },
      { name: 'F', next: [2, 4], accepting: false, start: false },
      { name: 'G', next: [4, 0], accepting: false, start: false },
    ]);
    expect(r.answer).toBe('8 states → 5 in the minimal DFA. Unreachable state D is dropped first. Equivalent: A = E; B = H. Marks came in rounds 0 to 2.');
    expect(r.rounds[2]!.note).toBe('Round 2: {A, G} on 0 goes to {B, G}, marked; {E, G} on 0 goes to {H, G}, marked.');
    expect(r.marks.find((m) => m.p === 0 && m.q === 6)!.witness).toBe('01');
  });

  it('strings ending in 011 (five states, A = C) and a DFA that is already minimal', () => {
    const r = run('A: B C; B: B D; C: B C; D: B E; E: B C', 'E');
    expect(r.answer).toBe('5 states → 4 in the minimal DFA. Equivalent: A = C. Marks came in rounds 0 to 2.');
    const m = run('A: B A; B: A B', 'A');
    expect(m.answer).toBe('2 states → 2 in the minimal DFA. No two reachable states are equivalent. All marks came in round 0.');
    const all = run('A: B B; B: A A', 'A B');
    expect(all.classes).toEqual([[0, 1]]);
    expect(all.rounds[0]!.note).toBe('Round 0: mark each pair with one accepting and one non-accepting state (the empty string tells them apart): none.');
  });

  it('agrees with comparing every string up to length n, and each witness really tells the pair apart', () => {
    let seed = 17;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 200; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const states = Array.from({ length: n }, (_, i) => `S${i}`);
      const inp: TableFillInput = { states, next: states.map(() => [Math.floor(rnd() * n), Math.floor(rnd() * n)] as [number, number]), accepting: states.map((_, i) => i).filter(() => rnd() < 0.4) };
      if (!inp.accepting.length) inp.accepting = [n - 1];
      const r = solveTableFill(inp);
      const words: string[] = [''];
      for (let len = 1; len <= n; len++) for (let x = 0; x < 2 ** len; x++) words.push(x.toString(2).padStart(len, '0'));
      for (let a = 0; a < r.reachable.length; a++)
        for (let b = a + 1; b < r.reachable.length; b++) {
          const p = r.reachable[a]!;
          const q = r.reachable[b]!;
          const same = words.every((w) => accepts(inp, p, w) === accepts(inp, q, w));
          const isEqual = r.equal.some(([x, y]) => x === p && y === q);
          expect(isEqual).toBe(same);
          const mark = r.marks.find((m) => m.p === p && m.q === q);
          if (mark) {
            expect(accepts(inp, p, mark.witness)).not.toBe(accepts(inp, q, mark.witness));
            expect(mark.witness === 'ε' ? 0 : mark.witness.length).toBe(mark.round);
            // No shorter string tells them apart.
            for (const w of words) if (w.length < mark.round) expect(accepts(inp, p, w)).toBe(accepts(inp, q, w));
          }
        }
      // The minimal DFA accepts the same strings from its start.
      const startCls = r.minimal.findIndex((x) => x.start);
      for (const w of words.slice(0, 64)) {
        let c = startCls;
        for (const ch of w) c = r.minimal[c]!.next[Number(ch)]!;
        expect(r.minimal[c]!.accepting).toBe(accepts(inp, 0, w));
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseTableFill(' ', 'A').error).toBe('Type the DFA one state per part, such as A: B C; B: B A — the next state on 0, then on 1.');
    expect(parseTableFill('A: B', 'A').error).toBe('"A: B" should look like A: B C (state, then its next state on 0 and on 1).');
    expect(parseTableFill('ABCD: A A', 'A').error).toBe('"ABCD" is too long; use state names of up to 3 letters or digits.');
    expect(parseTableFill('A: A A; A: A A', 'A').error).toBe('State A is listed twice.');
    expect(parseTableFill('A: A A', 'A').error).toBe('Give from 2 to 8 states (you gave 1).');
    expect(parseTableFill('A: A B; B: C A', 'A').error).toBe('State B goes to C, which is not in the list.');
    expect(parseTableFill('A: A B; B: B A', '').error).toBe('Name the accepting states, such as C E.');
    expect(parseTableFill('A: A B; B: B A', 'Z').error).toBe('Accepting state Z is not in the table.');
  });
});
