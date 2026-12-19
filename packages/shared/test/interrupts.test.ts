import { describe, expect, it } from 'vitest';
import { parseInterrupts, solveInterrupts, type IrqMode } from '../src/interrupts';

const run = (chain: string, reqs: string, mode: IrqMode) => {
  const p = parseInterrupts(chain, reqs, mode);
  if (!p.values) throw new Error(p.error);
  return solveInterrupts(p.values);
};

describe('Interrupt priority and nesting', () => {
  it('nested: each higher request interrupts the routine below it', () => {
    const r = run('A B C', 'C@0+4, B@1+3, A@2+2', 'nested');
    expect(r.rows.map((x) => x.running).join(' ')).toBe('C B A A B B C C C');
    expect(r.rows[2]!.stack).toEqual(['C', 'B', 'A']);
    expect(r.served.map((s) => [s.label, s.start, s.finish, s.wait, s.interrupted])).toEqual([
      ['C', 0, 9, 0, 1],
      ['B', 1, 6, 0, 1],
      ['A', 2, 4, 0, 0],
    ]);
    expect(r.rows[1]!.note).toBe("B requests (priority 2). B has higher priority than C, so C's state is pushed on the stack and B's routine starts.");
    expect(r.rows[3]!.note).toBe('A finishes at 4 and returns to B.');
    expect(r.rows[4]!.note).toBe('B resumes from the stack.');
    expect(r.maxDepth).toBe(3);
    expect(r.answer).toBe('Nested: all 3 requests are served by t = 9; up to 3 routines are on the stack at once; no request waits.');
  });

  it('non-nested: requests wait and the highest priority goes next', () => {
    const r = run('A B C', 'C@0+4, B@1+3, A@2+2', 'nonnested');
    expect(r.rows.map((x) => x.running).join(' ')).toBe('C C C C A A B B B');
    expect(r.rows[1]!.note).toBe("B requests (priority 2). B waits: interrupts are disabled while C's routine runs.");
    expect(r.served.map((s) => [s.label, s.start, s.finish, s.wait, s.response])).toEqual([
      ['C', 0, 4, 0, 4],
      ['B', 6, 9, 5, 8],
      ['A', 4, 6, 2, 4],
    ]);
    expect(r.answer).toBe("Non-nested: all 3 requests are served by t = 9; no routine is ever interrupted; the longest wait is B's, 5 time units.");
  });

  it('main program, equal priority, repeated devices and a lower request during a routine', () => {
    const r = run('KBD DISK', 'DISK@2+2, DISK@3+1, KBD@5+1', 'nested');
    expect(r.rows.map((x) => x.running).join(' ')).toBe('main main DISK(1) DISK(1) DISK(2) KBD');
    expect(r.rows[0]!.note).toBe('The main program runs.');
    expect(r.rows[3]!.note).toBe('DISK(2) requests (priority 2). DISK(2) waits: it does not have higher priority than DISK(1). DISK(1) finishes at 4.');
    expect(r.rows[4]!.note).toBe('The CPU acknowledges DISK(2); its routine starts. DISK(2) finishes at 5.');
    const gap = run('A B', 'B@0+1, A@3+1', 'nested');
    expect(gap.rows[1]!.note).toBe('No interrupt is waiting, so the main program resumes.');
    expect(gap.answer).toBe('Nested: all 2 requests are served by t = 4; no routine is ever interrupted; no request waits.');
    expect(run('A', 'A@0+2', 'nested').answer).toBe('Nested: all 1 request is served by t = 2; no routine is ever interrupted; no request waits.');
  });

  it('matches preemptive and non-preemptive priority scheduling on random requests', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const devs = ['A', 'B', 'C', 'D'];
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 8);
      const reqs = Array.from({ length: n }, () => ({ device: devs[Math.floor(rnd() * 4)]!, arrival: Math.floor(rnd() * 15), length: 1 + Math.floor(rnd() * 5) }));
      for (const mode of ['nested', 'nonnested'] as const) {
        const r = run(devs.join(' '), reqs.map((q) => `${q.device}@${q.arrival}+${q.length}`).join(', '), mode);
        // Independent simulation.
        const left = reqs.map((q) => q.length);
        const finish = reqs.map(() => -1);
        let current = -1;
        let doneCount = 0;
        for (let time = 0; doneCount < n; time++) {
          const ready = reqs.map((_, i) => i).filter((i) => reqs[i]!.arrival <= time && left[i]! > 0);
          ready.sort((a, b) => devs.indexOf(reqs[a]!.device) - devs.indexOf(reqs[b]!.device) || reqs[a]!.arrival - reqs[b]!.arrival || a - b);
          if (mode === 'nested' || current < 0) current = ready[0] ?? -1;
          if (current >= 0) {
            left[current]!--;
            if (left[current] === 0) {
              finish[current] = time + 1;
              doneCount++;
              current = -1;
            }
          }
        }
        expect(r.served.map((s) => s.finish)).toEqual(finish);
        for (const s of r.served) {
          expect(r.rows.filter((x) => x.running === s.label).length).toBe(s.length);
          expect(s.wait).toBeGreaterThanOrEqual(0);
          if (mode === 'nonnested') expect(s.interrupted).toBe(0);
        }
        if (mode === 'nonnested') expect(r.maxDepth).toBe(1);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseInterrupts(' ', 'A@0+1', 'nested').error).toBe('Type the devices on the daisy chain, highest priority first, such as DISK KBD PRN.');
    expect(parseInterrupts('A B C D E F G', 'A@0+1', 'nested').error).toBe('Use at most 6 devices.');
    expect(parseInterrupts('A 9X', 'A@0+1', 'nested').error).toBe('"9X" is not a device name. Use a letter, then up to 3 letters or digits.');
    expect(parseInterrupts('A MAIN', 'A@0+1', 'nested').error).toBe('MAIN is the main program, so it cannot be a device.');
    expect(parseInterrupts('A B A', 'A@0+1', 'nested').error).toBe('A is on the chain twice.');
    expect(parseInterrupts('A', '', 'nested').error).toBe('Type the requests as device@arrival+length, such as KBD@1+4.');
    expect(parseInterrupts('A', Array(11).fill('A@0+1').join(' '), 'nested').error).toBe('Use at most 10 requests.');
    expect(parseInterrupts('A', 'A@0', 'nested').error).toBe('"A@0" is not a request. Write device@arrival+length, such as KBD@1+4.');
    expect(parseInterrupts('A', 'B@0+1', 'nested').error).toBe('B requests an interrupt but is not on the daisy chain.');
    expect(parseInterrupts('A', 'A@41+1', 'nested').error).toBe('A@41+1: requests arrive at time 0 to 40.');
    expect(parseInterrupts('A', 'A@1+0', 'nested').error).toBe('A@1+0: a routine runs for 1 to 12 time units.');
  });
});
