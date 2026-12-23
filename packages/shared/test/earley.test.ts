import { describe, expect, it } from 'vitest';
import { earleyItemText, parseEarley, solveEarley } from '../src/earley';

const EXPR = 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id';
const run = (grammar: string, text: string) => {
  const p = parseEarley({ grammar, text });
  if (!p.values) throw new Error(p.error);
  return solveEarley(p.values);
};
const texts = (r: ReturnType<typeof run>, i: number) => r.sets[i]!.map((x) => `${earleyItemText(r.input.grammar, x)} (${x.from})`);

describe('Earley parsing', () => {
  it('the expression grammar, left recursive as it is', () => {
    const r = run(EXPR, 'id + id * id');
    expect(texts(r, 0)).toEqual(['E → · E + T (0)', 'E → · T (0)', 'T → · T * F (0)', 'T → · F (0)', 'F → · ( E ) (0)', 'F → · id (0)']);
    expect(texts(r, 1)).toEqual(['F → id · (0)', 'T → F · (0)', 'E → T · (0)', 'T → T · * F (0)', 'E → E · + T (0)']);
    expect(texts(r, 2)).toEqual(['E → E + · T (0)', 'T → · T * F (2)', 'T → · F (2)', 'F → · ( E ) (2)', 'F → · id (2)']);
    expect(r.accepted).toBe(true);
    expect(texts(r, 5)).toContain('E → E + T · (0)');
    expect(texts(r, 5)).toContain('T → T * F · (2)');
  });

  it('says where it stops and what could come next', () => {
    expect(run(EXPR, 'id + * id').answer).toBe('Not accepted. After “id +” the parser can go on only with ( or id, but * comes next.');
    expect(run(EXPR, 'id +').answer).toBe('Not accepted. The input ends too early. After “id +” the parser can go on only with ( or id.');
    expect(run(EXPR, ') id').answer).toBe('Not accepted. At the start the parser can go on only with ( or id, but ) comes next.');
    expect(run('S -> a', 'aa').answer).toBe('Not accepted. After “a” nothing can follow, but a comes next.');
  });

  it('empty productions, also when they are found in a circle', () => {
    expect(run('S -> a S b | eps', '').answer).toBe('Accepted: the empty string belongs to the language.');
    expect(run('S -> a S b | eps', 'aabb').accepted).toBe(true);
    expect(run('S -> A A x\nA -> eps', 'x').accepted).toBe(true);
    expect(run('S -> S S | a | eps', 'aaa').accepted).toBe(true);
  });

  it('300 random grammars: accepts exactly the strings that the grammar makes, and every item is true', () => {
    let s = 17;
    const rand = (n: number) => Math.floor(((s = (s * 16807) % 2147483647) / 2147483647) * n);
    const L = 4;
    const words = [''];
    for (const w of words) if (w.length < L) words.push(`${w}a`, `${w}b`);
    let yes = 0;
    for (let k = 0; k < 300; k++) {
      const names = ['S', 'A', 'B'];
      const grammar = names.map((n) => `${n} -> ${Array.from({ length: 1 + rand(3) }, () => Array.from({ length: rand(4) }, () => ['a', 'b', 'S', 'A', 'B'][rand(5)]!).join(' ') || 'eps').join(' | ')}`).join('\n');
      const p = parseEarley({ grammar, text: '' });
      const g = p.values!.grammar;
      // All strings of at most L symbols made by each nonterminal, grown until nothing is added.
      const made: Record<string, Set<string>> = Object.fromEntries(names.map((n) => [n, new Set<string>()]));
      const strings = (rhs: string[]) => rhs.reduce((acc, x) => new Set([...acc].flatMap((w) => (made[x] ? [...made[x]!] : [x]).map((v) => w + v).filter((v) => v.length <= L))), new Set(['']));
      for (let grew = true; grew; ) {
        grew = false;
        for (const q of g.productions)
          for (const w of strings(q.rhs))
            if (!made[q.lhs]!.has(w)) {
              made[q.lhs]!.add(w);
              grew = true;
            }
      }
      for (const w of words) {
        if ([...w].some((x) => !g.terminals.includes(x))) continue;
        const r = run(grammar, w);
        expect(r.accepted, `${grammar}\n"${w}"`).toBe(made.S!.has(w));
        if (r.accepted) yes++;
        // The part before the dot makes exactly the input between the start of the item and its set.
        r.sets.forEach((set, i) => {
          expect(new Set(set.map((x) => `${x.production} ${x.dot} ${x.from}`)).size).toBe(set.length);
          for (const x of set) expect(strings(g.productions[x.production]!.rhs.slice(0, x.dot)).has(w.slice(x.from, i))).toBe(true);
        });
      }
    }
    expect(yes).toBeGreaterThan(300);
  });

  it('mistakes', () => {
    expect(parseEarley({ grammar: 'S a', text: 'a' }).error).toBe('Line 1 has no arrow. Write a production as A -> B c | d.');
    expect(parseEarley({ grammar: EXPR, text: 'id - id' }).error).toBe('"-" is not a terminal of this grammar. Its terminals are: + * ( ) id.');
    expect(parseEarley({ grammar: 'S -> a', text: 'a'.repeat(11) }).error).toBe('Use at most 10 input symbols here.');
    expect(parseEarley({ grammar: `S -> ${[...'abcdefghijklm'].join(' | ')}`, text: 'a' }).error).toBe('Use at most 12 productions here.');
  });
});
