import { describe, expect, it } from 'vitest';
import { parseMarkov, showChain, showProb, solveMarkov } from '../src/markov';

const run = (matrix: string, start: string, steps: string) => solveMarkov(parseMarkov(matrix, start, steps).values!);

describe('Markov chains', () => {
  it('a two-state chain step by step', () => {
    const r = run('0.9 0.1\n0.5 0.5', '1 0', '3');
    expect(r.answer).toBe('After 3 steps: [0.844, 0.156]');
    expect(r.history.map(showChain)).toEqual(['[1, 0]', '[0.9, 0.1]', '[0.86, 0.14]', '[0.844, 0.156]']);
    expect(r.firstStep).toEqual(['P(A after 1 step) = 1 × 0.9 + 0 × 0.5 = 0.9', 'P(B after 1 step) = 1 × 0.1 + 0 × 0.5 = 0.1']);
    expect(r.stationaryLine).toBe('Stationary distribution (πP = π, entries adding up to 1): π = [0.8333, 0.1667] for states A, B');
    expect(r.regular).toBe(true);
    expect(r.note).toBe('Some power of P has no zero entry (the chain is regular), so the distribution tends to π from every starting point.');
  });

  it('three states, rows separated by semicolons', () => {
    const r = run('0.7 0.2 0.1; 0.3 0.5 0.2; 0.2 0.3 0.5', '0 1 0', '2');
    expect(r.answer).toBe('After 2 steps: [0.4, 0.37, 0.23]');
    expect(r.stationaryLine).toBe('Stationary distribution (πP = π, entries adding up to 1): π = [0.4634, 0.3171, 0.2195] for states A, B, C');
  });

  it('the stationary distribution does not change under a step, and long runs reach it', () => {
    for (const m of ['0.9 0.1\n0.5 0.5', '0.7 0.2 0.1; 0.3 0.5 0.2; 0.2 0.3 0.5', '0.2 0.8 0 0; 0.1 0.1 0.8 0; 0 0.3 0.3 0.4; 0.5 0 0 0.5']) {
      const n = m.split(/[\n;]/).length;
      const start = ['1', ...new Array<string>(n - 1).fill('0')].join(' ');
      const r = run(m, start, '50');
      const pi = r.stationary!;
      expect(pi.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      const again = pi.map((_, j) => pi.reduce((sum, p, i) => sum + p * r.input.matrix[i]![j]!, 0));
      again.forEach((v, j) => expect(v).toBeCloseTo(pi[j]!, 12));
      expect(r.regular).toBe(true);
      r.history[50]!.forEach((v, j) => expect(v).toBeCloseTo(pi[j]!, 6));
      for (const d of r.history) expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    }
  });

  it('a chain that swaps for ever, an absorbing state and two separate parts', () => {
    const swap = run('0 1\n1 0', '1 0', '3');
    expect(swap.answer).toBe('After 3 steps: [0, 1]');
    expect(swap.stationary).toEqual([0.5, 0.5]);
    expect(swap.regular).toBe(false);
    expect(swap.note).toBe('No power of P is free of zeros (the chain is not regular). π is still the long-run share of time in each state, and the distribution tends to π unless the chain keeps cycling with a fixed period.');
    const absorbing = run('1 0\n0.3 0.7', '0 1', '4');
    expect(absorbing.answer).toBe('After 4 steps: [0.7599, 0.2401]');
    expect(absorbing.stationary!.map(showProb)).toEqual(['1', '0']);
    const split = run('1 0\n0 1', '0.5 0.5', '2');
    expect(split.stationary).toBeUndefined();
    expect(split.stationaryLine).toBe('This chain has more than one stationary distribution: it has separate parts that never reach each other, so the long-run behaviour depends on where it starts.');
  });

  it('fractions are accepted', () => {
    const r = run('1/2 1/2\n1/4 3/4', '1/3 2/3', '1');
    expect(r.answer).toBe('After 1 step: [0.3333, 0.6667]');
    expect(r.firstStep[0]).toBe('P(A after 1 step) = 0.3333 × 0.5 + 0.6667 × 0.25 = 0.3333');
  });

  it('parsing mistakes', () => {
    expect(parseMarkov('', '1 0', '3').error).toBe('Type the transition matrix, one row on each line, such as 0.9 0.1 and then 0.5 0.5.');
    expect(parseMarkov('0.9 0.1', '1 0', '3').error).toBe('A chain needs at least 2 states: type one row for each state.');
    expect(parseMarkov('0.9 0.2\n0.5 0.5', '1 0', '3').error).toBe('Row A adds up to 1.1, but the probabilities of leaving a state must add up to 1.');
    expect(parseMarkov('0.9 0.1 0\n0.5 0.5', '1 0', '3').error).toBe('Row A has 3 numbers, but there are 2 states: the matrix must be square.');
    expect(parseMarkov('0.9 x\n0.5 0.5', '1 0', '3').error).toBe('Row A: "x" is not a probability. Use a number from 0 to 1, such as 0.25 or 1/4.');
    expect(parseMarkov('1.5 0\n0.5 0.5', '1 0', '3').error).toBe('Row A: 1.5 is more than 1, so it cannot be a probability.');
    expect(parseMarkov('0.9 0.1\n0.5 0.5', '1 1', '3').error).toBe('The starting distribution adds up to 2, but it must add up to 1.');
    expect(parseMarkov('0.9 0.1\n0.5 0.5', '1 0 0', '3').error).toBe('The starting distribution has 3 numbers, but there are 2 states.');
    expect(parseMarkov('0.9 0.1\n0.5 0.5', '', '3').error).toBe('Type the starting distribution, such as 1 0 to start in state A.');
    expect(parseMarkov('0.9 0.1\n0.5 0.5', '1 0', '0').error).toBe('Steps must be from 1 to 50.');
    expect(parseMarkov('0.9 0.1\n0.5 0.5', '1 0', '2.5').error).toBe('Steps: "2.5" is not a whole number.');
    expect(parseMarkov('1 0;1 0;1 0;1 0;1 0;1 0', '1 0', '1').error).toBe('Use 5 states or fewer.');
  });
});
