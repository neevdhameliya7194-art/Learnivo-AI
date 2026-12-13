import { describe, expect, it } from 'vitest';
import { ordinal, parseArqSim, solveArqSim } from '../src/arqsim';

const run = (...a: Parameters<typeof parseArqSim>) => {
  const p = parseArqSim(...a);
  if (!p.values) throw new Error(p.error);
  return solveArqSim(p.values);
};
const frames = (txs: { frame: number; lost: boolean }[]) => txs.map((t) => (t.lost ? `${t.frame}x` : String(t.frame))).join(' ');

describe('Go-Back-N and Selective Repeat with lost frames', () => {
  it('the exam question: 10 frames, window 3, every 5th transmission lost', () => {
    const r = run('10', '3', 'every 5');
    expect(frames(r.gbn.txs)).toBe('1 2 3 4 5x 6 7 5 6 7x 8 9 7 8 9x 10 9 10');
    expect(r.gbn.total).toBe(18);
    expect(frames(r.sr.txs)).toBe('1 2 3 4 5x 6 7 5 8 9x 10 9');
    expect(r.sr.total).toBe(12);
    expect(r.answer).toBe('10 frames, window 3, every 5th transmission lost: Go-Back-N makes 18 transmissions (8 resent); Selective Repeat makes 12 (2 resent).');
    expect(r.gbn.txs[5]!.note).toBe('frame 6 arrives, but frame 5 is missing, so the receiver throws it away.');
    expect(r.gbn.txs[7]!.note).toBe('Timeout of frame 5: go back and resend frames 5 to 7. frame 5 arrives and is acknowledged; the window slides to start at 6.');
    expect(r.sr.txs[5]!.note).toBe('frame 6 arrives out of order; the receiver keeps it and acknowledges it.');
    expect(r.sr.txs[7]!.note).toBe('Timeout of frame 5: resend only it. frame 5 arrives and is acknowledged, with the buffered frames up to 7; the window slides to start at 8.');
    expect(r.gbnBits).toBe(2);
    expect(r.srBits).toBe(3);
  });

  it('a list of lost transmissions, and nothing lost', () => {
    const r = run('6', '4', '2, 3');
    expect(frames(r.gbn.txs)).toBe('1 2x 3x 4 5 2 3 4 5 6');
    expect(frames(r.sr.txs)).toBe('1 2x 3x 4 5 2 6 3');
    expect(r.gbn.txs.filter((t) => t.discarded).map((t) => t.n)).toEqual([4, 5]);
    const none = run('5', '3', 'none');
    expect(none.gbn.total).toBe(5);
    expect(none.sr.total).toBe(5);
    expect(none.answer).toBe('5 frames, window 3, nothing lost: Go-Back-N makes 5 transmissions (0 resent); Selective Repeat makes 5 (0 resent).');
    expect(run('5', '3', '').gbn.total).toBe(5);
  });

  it('a lost last frame times out after everything is sent', () => {
    const r = run('4', '4', '4');
    expect(frames(r.gbn.txs)).toBe('1 2 3 4x 4');
    expect(r.gbn.txs[4]!.note).toBe('Timeout of frame 4: go back and resend it. frame 4 arrives and is acknowledged; the window slides to start at 5.');
    expect(r.gbn.txs[4]!.base).toBe(5);
  });

  it('window 1 is stop-and-wait: both protocols agree and every loss costs one resend', () => {
    for (const k of [2, 3, 4, 7]) {
      const r = run('9', '1', `every ${k}`);
      expect(frames(r.gbn.txs)).toBe(frames(r.sr.txs));
      // Stop-and-wait by hand: each transmission delivers the next frame unless it is lost.
      let n = 0;
      let done = 0;
      while (done < 9) if (++n % k !== 0) done++;
      expect(r.gbn.total).toBe(n);
    }
  });

  it('random cases keep the protocol invariants (independent checks)', () => {
    let seed = 7;
    const rnd = (m: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % m;
    };
    for (let i = 0; i < 300; i++) {
      const N = 1 + rnd(20);
      const W = 1 + rnd(8);
      const lost = [...new Set(Array.from({ length: rnd(6) }, () => 1 + rnd(30)))];
      const r = solveArqSim({ frames: N, window: W, every: null, lost });
      for (const run of [r.gbn, r.sr]) {
        // Every frame is delivered exactly once, and the sender never runs ahead of its window.
        const delivered = run.txs.filter((t) => !t.lost && !t.discarded).map((t) => t.frame);
        expect([...delivered].sort((a, b) => a - b)).toEqual(Array.from({ length: N }, (_, j) => j + 1));
        let base = 1;
        for (const t of run.txs) {
          expect(t.frame).toBeGreaterThanOrEqual(base);
          expect(t.frame).toBeLessThan(base + W);
          base = t.base;
        }
        expect(base).toBe(N + 1);
      }
      // Selective Repeat resends exactly the lost transmissions that fall within the run.
      expect(r.sr.total).toBe(N + r.sr.txs.filter((t) => t.lost).length);
      expect(r.sr.resent).toBe(r.sr.txs.filter((t) => t.lost).length);
      // Go-Back-N delivers in order only.
      expect(r.gbn.txs.filter((t) => !t.lost && !t.discarded).map((t) => t.frame)).toEqual(Array.from({ length: N }, (_, j) => j + 1));
      expect(r.gbn.total).toBeGreaterThanOrEqual(r.sr.total - 0);
    }
  });

  it('Go-Back-N can loop for ever when its resends line up with the losses', () => {
    // Window 3, every 3rd lost: the timeout resend of frame 3 is always the 3rd transmission of its round.
    const r = run('8', '3', 'every 3');
    expect(frames(r.gbn.txs)).toBe('1 2 3x 4 5 3x');
    expect(r.gbn.finished).toBe(false);
    expect(r.sr.finished).toBe(true);
    expect(r.sr.total).toBe(8 + r.sr.txs.filter((t) => t.lost).length);
    expect(r.answer).toBe('8 frames, window 3, every 3rd transmission lost: Go-Back-N never finishes: its resends keep landing on lost transmissions (the same state came back after 6); Selective Repeat makes 11 (3 resent).');
    expect(run('10', '3', 'every 5').gbn.finished).toBe(true);
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd']);
  });

  it('sequence-number bits for each protocol', () => {
    expect([run('3', '1', 'none').gbnBits, run('3', '1', 'none').srBits]).toEqual([1, 1]);
    expect([run('3', '7', 'none').gbnBits, run('3', '7', 'none').srBits]).toEqual([3, 4]);
    expect([run('3', '8', 'none').gbnBits, run('3', '8', 'none').srBits]).toEqual([4, 4]);
  });

  it('every error message', () => {
    const err = (...a: Parameters<typeof parseArqSim>) => parseArqSim(...a).error;
    expect(err('0', '3', '')).toBe('Send 1 to 30 frames (a whole number).');
    expect(err('31', '3', '')).toBe('Send 1 to 30 frames (a whole number).');
    expect(err('5', '0', '')).toBe('The window is 1 to 15 frames (a whole number; 1 is stop-and-wait).');
    expect(err('5', '2.5', '')).toBe('The window is 1 to 15 frames (a whole number; 1 is stop-and-wait).');
    expect(err('5', '3', 'every 1')).toBe('For "every k", k must be 2 to 50 (every 1st would lose everything).');
    expect(err('5', '3', '3, x')).toBe('"x" is not a transmission number. Write lost transmissions such as 5, 9 or "every 5".');
    expect(err('5', '3', '0')).toBe('"0" is not a transmission number. Write lost transmissions such as 5, 9 or "every 5".');
    expect(parseArqSim('5', '3', 'Every 4th').values?.every).toBe(4);
  });
});
