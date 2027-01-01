import { describe, expect, it } from 'vitest';
import { parseChaining, solveChaining } from '../src/chaining';

const RN = 'P -> Q\nL & M -> P\nB & L -> M\nA & P -> L\nA & B -> L\nA\nB';
const run = (...a: Parameters<typeof parseChaining>) => {
  const p = parseChaining(...a);
  if (!p.values) throw new Error(p.error);
  return solveChaining(p.values);
};

describe('Forward and backward chaining', () => {
  it('the Russell and Norvig Horn KB entails Q both ways', () => {
    const r = run(RN, 'Q');
    expect(r.known).toEqual(['A', 'B', 'L', 'M', 'P', 'Q']);
    expect(r.fc[0]!.note).toBe('A is now known. rule 4 count 1; rule 5 count 1.');
    expect(r.fc[1]!.note).toBe('B is now known. rule 3 count 1; rule 5 (A ∧ B → L) count 0, add L.');
    expect(r.fc[6]!.note).toBe('L is already known; nothing to do.');
    expect([r.fcEntails, r.fcFoundAt, r.bcEntails]).toEqual([true, 6, true]);
    expect(r.proof!.symbol).toBe('Q');
    expect(r.proof!.children[0]!.symbol).toBe('P');
    // P via rule 2 (L ∧ M): L fails through rule 4 (A ∧ P loops back to P), then succeeds by rule 5.
    expect(r.bc.map((x) => x.text)).toContain('P: already a goal on this path, so this branch fails (no loops).');
    expect(r.proof!.children[0]!.children.map((x) => [x.symbol, x.rule])).toEqual([
      ['L', 4],
      ['M', 2],
    ]);
    expect(r.answer).toBe('KB ⊨ Q: forward chaining knows it at pop 6 of 7, after deriving 4 new symbols; backward chaining proves it with 6 goals in 15 steps.');
  });

  it('a query that does not follow, and the missing symbol', () => {
    const r = run('A & C -> D\nD -> E\nA', 'E');
    expect([r.fcEntails, r.bcEntails]).toEqual([false, false]);
    expect(r.missing).toEqual(['C']);
    expect(r.answer).toBe('KB does not entail E: forward chaining derives 0 new symbols but never E; backward chaining fails (no way to get C).');
  });

  it('forward and backward chaining agree with brute-force model checking on random Horn KBs', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const S = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    for (let t = 0; t < 300; t++) {
      const lines: string[] = [];
      for (const s of S) if (rnd() < 0.2) lines.push(s);
      const nr = 2 + Math.floor(rnd() * 7);
      for (let i = 0; i < nr; i++) {
        const k = 1 + Math.floor(rnd() * 3);
        const prem = Array.from({ length: k }, () => S[Math.floor(rnd() * S.length)]!);
        lines.push(`${prem.join(' & ')} -> ${S[Math.floor(rnd() * S.length)]}`);
      }
      if (!lines.length) continue;
      const q = S[Math.floor(rnd() * S.length)]!;
      const r = run(lines.join('\n'), q);
      // KB ⊨ q iff q is true in every model of the KB: check all 2^7 assignments.
      let entails = true;
      for (let m = 0; m < 1 << S.length && entails; m++) {
        const v = (s: string) => ((m >> S.indexOf(s)) & 1) === 1;
        const model = r.input.facts.every(v) && r.input.rules.every((x) => !x.premises.every(v) || v(x.conclusion));
        if (model && !v(q)) entails = false;
      }
      expect(r.fcEntails).toBe(entails);
      expect(r.bcEntails).toBe(entails);
    }
  });

  it('clear mistakes', () => {
    expect(parseChaining('', 'Q').error).toBe('Type the knowledge base: facts such as A, and rules such as A & B -> C, one per line.');
    expect(parseChaining('A B', 'Q').error).toBe('Line 1: "A B" is neither a fact (one symbol such as A) nor a rule with an arrow.');
    expect(parseChaining('A -> B & C', 'Q').error).toBe('Line 1: a Horn rule concludes exactly one symbol, but the right side is "B & C".');
    expect(parseChaining(' -> B', 'Q').error).toBe('Line 1: the rule has no premises. Write a fact as just B.');
    expect(parseChaining('A | C -> B', 'Q').error).toBe('Line 1: "A | C" is not a symbol. Join premises with &, and use letters, digits and _ only (no "or", no negation).');
    expect(parseChaining('A', '').error).toBe('Type the query symbol to prove, such as Q.');
    expect(parseChaining('A', 'Q R').error).toBe('The query must be one symbol, but it is "Q R".');
  });
});
