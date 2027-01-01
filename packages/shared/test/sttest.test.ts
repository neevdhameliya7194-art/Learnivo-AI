import { describe, expect, it } from 'vitest';
import { STTEST_EXAMPLES, parseStTest, solveStTest } from '../src/sttest';

const run = (machine: string, tests = '') => {
  const p = parseStTest(machine, tests);
  if (!p.values) throw new Error(p.error);
  return solveStTest(p.values);
};

/** A tiny seeded random number generator so the random checks repeat exactly. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('State transition testing', () => {
  it('builds the PIN entry table, pairs and coverage', () => {
    const e = STTEST_EXAMPLES[0];
    const r = run(e.machine, e.tests);
    expect(r.start).toBe('Idle');
    expect(r.states).toEqual(['Idle', 'PIN', 'Menu', 'Retry', 'Blocked']);
    expect(r.events).toEqual(['card', 'ok', 'wrong', 'eject']);
    expect(r.table[1]).toEqual([null, 'Menu', 'Retry', null]);
    expect(r.invalidPairs).toBe(14);
    expect(r.pairs).toEqual(['t1→t2', 't1→t3', 't2→t6', 't3→t4', 't3→t5', 't4→t6', 't6→t1']);
    expect(r.runs[1]!.path).toEqual(['t1', 't3', 't4', 't6']);
    expect(r.runs[1]!.states).toEqual(['Idle', 'PIN', 'Retry', 'Menu', 'Idle']);
    expect(r.coveredTransitions).toEqual(['t1', 't2', 't3', 't4', 't6']);
    expect(r.coveredPairs).toEqual(['t1→t2', 't1→t3', 't2→t6', 't3→t4', 't4→t6']);
    expect(r.suite).toEqual([['card', 'ok', 'eject', 'card', 'wrong', 'ok', 'eject', 'card', 'wrong', 'wrong']]);
    expect(r.answer).toBe('5 states, 6 valid transitions and 14 invalid state–event pairs. Your 2 tests cover 5 of 6 transitions (83.33%) and 5 of 7 transition pairs (1-switch, 71.43%). A suite of 1 test covers every transition.');
  });

  it('stops a test at an event with no transition, and starts new suite tests at dead ends', () => {
    const e = STTEST_EXAMPLES[2];
    const r = run(e.machine, e.tests);
    expect(r.runs[1]!.stoppedAt).toBe(2);
    expect(r.runs[1]!.note).toBe('Test 2 stops at event 2: Cancelled has no transition for pay (a negative test).');
    expect(r.runs[0]!.note).toBe('Test 1 ends in Delivered after 3 transitions.');
    expect(r.suite).toEqual([['pay', 'ship', 'deliver'], ['cancel'], ['pay', 'cancel']]);
  });

  it('counts self-loops in the turnstile', () => {
    const r = run(STTEST_EXAMPLES[1].machine, 'coin push');
    expect(r.invalidPairs).toBe(0);
    // Locked has in-degree 2 and out-degree 2; Unlocked the same.
    expect(r.pairs.length).toBe(8);
    expect(r.answer).toBe('2 states, 4 valid transitions and 0 invalid state–event pairs. Your 1 test covers 2 of 4 transitions (50%) and 1 of 8 transition pairs (1-switch, 12.5%). A suite of 1 test covers every transition.');
  });

  it('reports unreachable states and works without tests', () => {
    const r = run('A go B\nC go A');
    expect(r.unreachable).toEqual(['C']);
    expect(r.suite).toEqual([['go']]);
    expect(r.answer).toBe('3 states, 2 valid transitions and 1 invalid state–event pair. Type some tests to measure their coverage. A suite of 1 test covers every reachable transition. Unreachable from A: C.');
  });

  it('accepts arrows and commas', () => {
    const r = run('Idle --card--> PIN\nPIN -ok-> Menu\nMenu, eject, Idle');
    expect(r.input.transitions.map((t) => `${t.from} ${t.event} ${t.to}`)).toEqual(['Idle card PIN', 'PIN ok Menu', 'Menu eject Idle']);
  });

  it('agrees with direct counts and simulation on random machines', () => {
    const rand = rng(17);
    for (let k = 0; k < 300; k++) {
      const ns = 2 + Math.floor(rand() * 5);
      const evs = ['a', 'b', 'c'].slice(0, 1 + Math.floor(rand() * 3));
      const lines: string[] = [];
      for (let s = 0; s < ns; s++) for (const e of evs) if (rand() < 0.6) lines.push(`S${s} ${e} S${Math.floor(rand() * ns)}`);
      if (!lines.length) continue;
      const tests = Array.from({ length: 3 }, () => Array.from({ length: 1 + Math.floor(rand() * 6) }, () => evs[Math.floor(rand() * evs.length)]!).join(' '));
      const p = parseStTest(lines.join('\n'), tests.join('\n'));
      if (!p.values) continue; // an event may be unused by every transition
      const r = solveStTest(p.values);
      const ts = r.input.transitions;
      // 1-switch count = Σ in-degree × out-degree.
      const sum = r.states.reduce((acc, s) => acc + ts.filter((t) => t.to === s).length * ts.filter((t) => t.from === s).length, 0);
      expect(r.pairs.length).toBe(sum);
      expect(r.invalidPairs).toBe(r.table.flat().filter((x) => x === null).length);
      // The suite is a set of valid runs covering every transition leaving a reachable state.
      const covered = new Set<string>();
      for (const seq of r.suite) {
        let cur = r.start;
        for (const e of seq) {
          const t = ts.find((x) => x.from === cur && x.event === e);
          expect(t).toBeDefined();
          covered.add(t!.id);
          cur = t!.to;
        }
      }
      const reachable = ts.filter((t) => !r.unreachable.includes(t.from)).map((t) => t.id);
      expect([...covered].sort()).toEqual([...reachable].sort());
    }
  });

  it('reports mistakes', () => {
    expect(parseStTest('', '').error).toBe('Type the transitions, one per line, as From event To (such as Idle card PIN).');
    expect(parseStTest('A go', '').error).toBe('Line 1: "A go" should be three words: From event To.');
    expect(parseStTest('A 9go B', '').error).toBe('Line 1: "9go" is not a name. Use letters, digits and _, starting with a letter.');
    expect(parseStTest('A go B\nA go B', '').error).toBe('Line 2: "A go B" is listed twice.');
    expect(parseStTest('A go B\nA go C', '').error).toBe('Line 2: A already goes to B on go. A state can have only one transition for each event.');
    expect(parseStTest(Array.from({ length: 21 }, (_, i) => `A e${i} B`).join('\n'), '').error).toBe('Use at most 20 transitions.');
    expect(parseStTest(Array.from({ length: 11 }, (_, i) => `S${i} go S${i + 1}`).join('\n'), '').error).toBe('Use at most 10 states.');
    expect(parseStTest('A go B', Array.from({ length: 9 }, () => 'go').join('\n')).error).toBe('Use at most 8 tests.');
    expect(parseStTest('A go A', Array.from({ length: 21 }, () => 'go').join(' ')).error).toBe('Test 1: use at most 20 events.');
    expect(parseStTest('A go B\nB back A', 'go stop').error).toBe('Test 1: "stop" is not an event of this machine. Its events are go, back.');
  });
});
