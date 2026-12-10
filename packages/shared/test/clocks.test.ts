import { describe, expect, it } from 'vitest';
import { describeRelation, parseClocks, relation, showVector, solveClocks } from '../src/clocks';

const EXAMPLE = 'P1 a\nP1 b send m1\nP2 c\nP2 d recv m1\nP2 e send m2\nP3 f recv m2\nP1 g';
const run = (text: string) => {
  const p = parseClocks(text);
  if (!p.values) throw new Error(p.error);
  return solveClocks(p.values);
};

describe('Lamport and vector clocks', () => {
  it('a message chain across three processes', () => {
    const r = run(EXAMPLE);
    expect(r.rows.map((e) => `${e.name} ${e.lamport} ${showVector(e.vector)}`)).toEqual(['a 1 [1, 0, 0]', 'b 2 [2, 0, 0]', 'c 1 [0, 1, 0]', 'd 3 [2, 2, 0]', 'e 4 [2, 3, 0]', 'f 5 [2, 3, 1]', 'g 3 [3, 0, 0]']);
    expect(r.rows[3]!.why).toBe("receive m1 from P1: L = max(1, 2) + 1 = 3; V = max([0, 1, 0], [2, 0, 0]) then add 1 to P2's entry");
    expect(r.rows[1]!.why).toBe('send m1: add 1, and the message carries L = 2 and V = [2, 0, 0]');
  });

  it('happened-before and concurrency come from the vectors, not the Lamport times', () => {
    const r = run(EXAMPLE);
    const by = (n: string) => r.rows.find((e) => e.name === n)!;
    expect(relation(by('a'), by('f'))).toBe('before');
    expect(relation(by('f'), by('a'))).toBe('after');
    expect(relation(by('g'), by('f'))).toBe('concurrent');
    expect(relation(by('c'), by('b'))).toBe('concurrent');
    expect(describeRelation(by('g'), by('f'))).toBe('g ∥ f: concurrent, since neither vector is ≤ the other ([3, 0, 0] and [2, 3, 1]). Lamport: L(g) = 3, L(f) = 5. Different Lamport times do not mean one happened first.');
    expect(describeRelation(by('a'), by('f'))).toBe('a → f: a happened before f, because [1, 0, 0] ≤ [2, 3, 1] in every entry. Lamport: L(a) = 1, L(f) = 5.');
  });

  it('Lamport times always grow along happened-before (the clock condition)', () => {
    const r = run('P1 a send x\nP2 b\nP2 c recv x\nP3 d send y\nP2 e recv y\nP2 f send z\nP1 g recv z\nP4 h\nP1 i send w\nP4 j recv w');
    for (const a of r.rows) for (const b of r.rows) if (relation(a, b) === 'before') expect(a.lamport).toBeLessThan(b.lamport);
    expect(r.input.processes).toBe(4);
  });

  it('clear mistakes', () => {
    expect(parseClocks('').error).toBe('Type one event per line, such as "P1 a" or "P1 b send m1".');
    expect(parseClocks('P1 a\nP2 b recv m1').error).toBe('Line 2: message m1 is received before it is sent. Put the send first.');
    expect(parseClocks('P1 a send m1\nP1 b recv m1').error).toBe('Line 2: P1 receives its own message m1. Messages go between different processes.');
    expect(parseClocks('P1 a\nP2 a').error).toBe('Line 2: the event name "a" is used twice.');
    expect(parseClocks('P5 a').error).toBe('Line 1: use processes P1 to P4.');
    expect(parseClocks('hello').error).toBe('Line 1 "hello" is not an event. Write "P1 a", "P1 b send m1" or "P2 c recv m1".');
    expect(parseClocks('P1 a send m\nP2 b recv m\nP3 c recv m').error).toBe('Line 3: message m is received twice.');
  });
});
