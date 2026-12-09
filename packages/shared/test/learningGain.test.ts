import { describe, expect, it } from 'vitest';
import { gainSentence, gainSize, gainSummary, quizGains, type AttemptPoint } from '../src/learningGain';

const at = (day: number, hour = 10) => new Date(Date.UTC(2026, 11, day, hour)).toISOString();
const a = (quizId: string, percent: number, day: number, hour = 10): AttemptPoint => ({ quizId, percent, at: at(day, hour) });

describe('before and after', () => {
  it('needs two attempts on the same quiz', () => {
    expect(quizGains([])).toEqual([]);
    expect(quizGains([a('q1', 40, 1), a('q2', 90, 2)])).toEqual([]);
  });

  it('compares the first try with the latest, whatever order the attempts arrive in', () => {
    const [g] = quizGains([a('q1', 80, 9), a('q1', 40, 1), a('q1', 60, 4)]);
    expect(g).toEqual({ quizId: 'q1', attempts: 3, first: 40, latest: 80, best: 80, change: 40, gain: 0.67, size: 'moderate', days: 8 });
  });

  it('reports a fall honestly and has no normalised gain for it', () => {
    const [g] = quizGains([a('q1', 80, 1), a('q1', 100, 2), a('q1', 60, 3)]);
    expect([g!.first, g!.latest, g!.best, g!.change, g!.gain, g!.size]).toEqual([80, 60, 100, -20, null, 'lower']);
  });

  it('handles a perfect first try and no change', () => {
    expect(quizGains([a('q1', 100, 1), a('q1', 100, 2)])[0]).toMatchObject({ change: 0, gain: null, size: 'same' });
    expect(quizGains([a('q1', 50, 1), a('q1', 50, 2)])[0]).toMatchObject({ change: 0, gain: 0, size: 'same' });
  });

  it('sizes the gain by the share of missed marks won back', () => {
    expect(gainSize(0, 29)).toBe('small');
    expect(gainSize(0, 30)).toBe('moderate');
    expect(gainSize(50, 84)).toBe('moderate');
    expect(gainSize(50, 85)).toBe('large');
    expect(gainSize(90, 97)).toBe('large');
    expect(gainSize(60, 59)).toBe('lower');
  });

  it('stays within bounds for any scores and never returns NaN', () => {
    const odd = [-20, 0, 33.3, 99.9, 100, 140, Number.NaN];
    for (const x of odd)
      for (const y of odd) {
        const [g] = quizGains([a('q', x, 1), a('q', y, 2)]);
        expect(g!.first).toBeGreaterThanOrEqual(0);
        expect(g!.latest).toBeLessThanOrEqual(100);
        if (g!.gain !== null) {
          expect(g!.gain).toBeGreaterThanOrEqual(0);
          expect(g!.gain).toBeLessThanOrEqual(1);
        }
        expect(Number.isNaN(g!.change)).toBe(false);
      }
  });

  it('skips attempts with no usable time and lists the most recently retaken quiz first', () => {
    const gains = quizGains([a('old', 10, 1), a('old', 20, 2), a('new', 30, 3), a('new', 90, 8), { quizId: 'new', percent: 0, at: 'not a date' }]);
    expect(gains.map((g) => g.quizId)).toEqual(['new', 'old']);
    expect(gains[0]!.attempts).toBe(2);
  });

  it('counts days between the first and latest attempt', () => {
    expect(quizGains([a('q', 10, 1, 23), a('q', 20, 2, 1)])[0]!.days).toBe(0);
    expect(quizGains([a('q', 10, 1, 1), a('q', 20, 2, 1)])[0]!.days).toBe(1);
  });

  it('summarises all retaken quizzes', () => {
    const gains = quizGains([a('up', 40, 1), a('up', 80, 2), a('flat', 70, 1), a('flat', 70, 2), a('down', 90, 1), a('down', 75, 2)]);
    expect(gainSummary(gains)).toEqual({ quizzes: 3, improved: 1, same: 1, lower: 1, averageChange: 8.3, averageFirst: 67, averageLatest: 75 });
    expect(gainSummary([])).toEqual({ quizzes: 0, improved: 0, same: 0, lower: 0, averageChange: 0, averageFirst: 0, averageLatest: 0 });
  });

  it('writes one plain sentence per quiz', () => {
    const gains = quizGains([a('up', 40, 1), a('up', 80, 2), a('one', 79, 1), a('one', 80, 2), a('down', 90, 1), a('down', 75, 2)]);
    const by = (id: string) => gainSentence(gains.find((g) => g.quizId === id));
    expect(by('up')).toBe('First try 40%, now 80% (+40 points).');
    expect(by('one')).toBe('First try 79%, now 80% (+1 point).');
    expect(by('down')).toBe('First try 90%, now 75% (-15 points).');
    expect(by('missing')).toBeNull();
  });
});
