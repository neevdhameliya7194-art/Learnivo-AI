import { describe, expect, it } from 'vitest';
import { omegaPath, omegaShareText, omegaShuffle, parseOmega, solveOmega } from '../src/omega';

const run = (...a: Parameters<typeof parseOmega>) => {
  const p = parseOmega(...a);
  if (!p.values) throw new Error(p.error);
  return solveOmega(p.values);
};

/** Every permutation an 8×8 omega network gives, by trying all 2^12 switch settings directly. */
function realisable(n: number) {
  const bits = Math.log2(n);
  const out = new Set<string>();
  const sw = (n / 2) * bits;
  for (let mask = 0; mask < 2 ** sw; mask++) {
    let lines = Array.from({ length: n }, (_, i) => i); // lines[position] = source
    for (let s = 0; s < bits; s++) {
      const shuffled: number[] = Array(n);
      for (let p = 0; p < n; p++) shuffled[omegaShuffle(p, bits)] = lines[p]!;
      const next: number[] = Array(n);
      for (let k = 0; k < n / 2; k++) {
        const cross = (mask >> (s * (n / 2) + k)) & 1;
        next[2 * k] = shuffled[2 * k + cross]!;
        next[2 * k + 1] = shuffled[2 * k + 1 - cross]!;
      }
      lines = next;
    }
    const dest: number[] = Array(n);
    lines.forEach((src, pos) => (dest[src] = pos));
    out.add(dest.join(' '));
  }
  return out;
}

describe('Omega network routing', () => {
  it('the perfect shuffle rotates the line number left', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((x) => omegaShuffle(x, 3))).toEqual([0, 2, 4, 6, 1, 3, 5, 7]);
  });

  it('routes by destination bits, most significant first', () => {
    expect(omegaPath(1, 4, 3).map((h) => [h.inLine, h.outLine, h.switchNo, h.setting])).toEqual([
      [2, 3, 1, 'exchange'],
      [6, 6, 3, 'straight'],
      [5, 4, 2, 'exchange'],
    ]);
  });

  it('identity, shift and reversal pass in one go', () => {
    for (const t of ['0 1 2 3 4 5 6 7', '1 2 3 4 5 6 7 0', '7 6 5 4 3 2 1 0']) {
      const r = run('8', t);
      expect(r.passes).toHaveLength(1);
      expect(r.routes.every((x) => x.hops[2]!.outLine === x.destination)).toBe(true);
    }
    expect(run('8', '0 1 2 3 4 5 6 7').answer).toBe('All 8 messages get through in one pass: the 8×8 omega network can set its 12 switches to route this permutation without a conflict.');
  });

  it('bit reversal blocks half the messages', () => {
    const r = run('8', '0 4 2 6 1 5 3 7');
    expect(r.answer).toBe('4 of 8 messages get through in the first pass and 4 are blocked by switch conflicts, so the requests need 2 passes.');
    expect(r.passes[0]!.note).toBe(
      'Pass 1: 0→0, 1→4, 2→2, 3→6 get through. 4→1 is blocked at stage 1, switch 0: its upper output is taken by 0→0; 5→5 is blocked at stage 1, switch 1: its lower output is taken by 1→4; 6→3 is blocked at stage 1, switch 2: its upper output is taken by 2→2; 7→7 is blocked at stage 1, switch 3: its lower output is taken by 3→6.',
    );
    expect(omegaShareText(r)).toBe('12 switches have 2^12 = 4096 settings, each giving a different permutation, against 8! = 40320 permutations: one pass realises 10.16% of them.');
  });

  it('a partial request set and the order deciding who wins', () => {
    const r = run('8', '0→1, 4→0');
    expect(r.answer).toBe('1 of 2 messages gets through in the first pass and 1 is blocked by switch conflicts, so the requests need 2 passes.');
    expect(run('8', '4→0, 0→1').passes[0]!.through).toEqual(['4→0']);
    expect(run('8', '0→5, 4→1, 2→3').share).toBeUndefined();
  });

  it('agrees with every switch setting tried directly', () => {
    const ok = realisable(8);
    expect(ok.size).toBe(4096);
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const p = [0, 1, 2, 3, 4, 5, 6, 7];
      for (let i = 7; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [p[i], p[j]] = [p[j]!, p[i]!];
      }
      expect(run('8', p.join(' ')).passes.length === 1).toBe(ok.has(p.join(' ')));
    }
    expect(realisable(4).size).toBe(16);
  });

  it('16 inputs use four stages', () => {
    const r = run('16', '0→15, 8→14, 1→3');
    expect(r.switches).toBe(32);
    expect(r.passes.map((x) => x.through)).toEqual([['0→15', '1→3'], ['8→14']]);
  });

  it('accepts several ways of writing requests', () => {
    expect(parseOmega('8', '0->5; 4 → 1, 2-3 6:7').values!.requests).toEqual([
      [0, 5],
      [4, 1],
      [2, 3],
      [6, 7],
    ]);
  });

  it('explains every mistake', () => {
    expect(parseOmega('6', '0 1').error).toBe('Pick 4, 8 or 16 inputs.');
    expect(parseOmega('8', '  ').error).toBe('Type the requests as source→destination pairs, such as 0→5, 3→1, or a destination for every input.');
    expect(parseOmega('8', '0→5, x→1').error).toBe('"x→1" is not a request. Write source→destination, such as 3→6.');
    expect(parseOmega('8', '0 1 a').error).toBe('"a" is not a request. Write source→destination, such as 3→6.');
    expect(parseOmega('8', '0→8').error).toBe('Input and output numbers run from 0 to 7; 8 is outside.');
    expect(parseOmega('8', '0 1 2').error).toBe('A list of destinations needs exactly 8 numbers, one for each input; this has 3.');
    expect(parseOmega('4', '0 1 2 9').error).toBe('Input and output numbers run from 0 to 3; 9 is outside.');
    expect(parseOmega('8', '0→5, 0→1').error).toBe('Input 0 is used twice: each input sends one message.');
    expect(parseOmega('8', '0→5, 1→5').error).toBe('Output 5 is used twice: each output takes one message.');
  });
});
