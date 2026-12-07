import { describe, expect, it } from 'vitest';
import { checkPractice, PRACTICE_TOPICS, practiceQuestion, practiceSet, type PracticeQuestion } from '../src/labPractice';

describe('lab practice questions', () => {
  it('every topic gives a complete question for 60 seeds, and its own answer is marked right', () => {
    for (const t of PRACTICE_TOPICS) {
      for (let seed = 1; seed <= 60; seed++) {
        const q = practiceQuestion(t.id, seed);
        expect(q.prompt.length, `${t.id} ${seed}`).toBeGreaterThan(0);
        expect(q.ask).toBeTruthy();
        expect(q.hint).toBeTruthy();
        expect(q.working.length).toBeGreaterThan(0);
        expect(q.answer, `${t.id} ${seed}`).toBeTruthy();
        expect(q.answer).not.toMatch(/NaN|undefined|Infinity/);
        expect(q.working.join(' ')).not.toMatch(/NaN|undefined/);
        // The hint must not give the answer away for long answers.
        if (q.answer.length > 3) expect(q.hint).not.toContain(q.answer);
        if (q.kind === 'number') expect(Number.isFinite(q.value)).toBe(true);
        expect(checkPractice(q, q.answer), `${t.id} ${seed}: ${q.answer}`).toEqual({ correct: true });
      }
    }
  });
  it('is repeatable and varied', () => {
    expect(practiceQuestion('disk', 7)).toEqual(practiceQuestion('disk', 7));
    const answers = new Set(Array.from({ length: 30 }, (_, i) => practiceQuestion('cpu', i + 1).prompt.join('|')));
    expect(answers.size).toBeGreaterThan(25);
  });
  it('builds sets from the chosen topics without repeating a topic back to back', () => {
    const mixed = practiceSet(42, 12);
    expect(mixed).toHaveLength(12);
    for (let i = 1; i < mixed.length; i++) expect(mixed[i]!.topic).not.toBe(mixed[i - 1]!.topic);
    expect(new Set(practiceSet(42, 6, ['page', 'crc']).map((q) => q.topic))).toEqual(new Set(['page', 'crc']));
    expect(practiceSet(42, 3, ['booth']).map((q) => q.topic)).toEqual(['booth', 'booth', 'booth']);
    expect(practiceSet(42, 5)).toEqual(practiceSet(42, 5));
    expect(practiceSet(43, 5)).not.toEqual(practiceSet(42, 5));
  });
});

describe('lab practice marking', () => {
  const number = (value: number, tolerance: number): PracticeQuestion => ({ ...practiceQuestion('cpu', 1), kind: 'number', value, tolerance, answer: String(value) });
  const text = (topic: PracticeQuestion['topic'], answer: string): PracticeQuestion => ({ ...practiceQuestion(topic, 1), kind: 'text', answer });
  it('numbers: tolerance, fractions, units and signs', () => {
    const q = number(4.25, 0.011);
    expect(checkPractice(q, '4.25').correct).toBe(true);
    expect(checkPractice(q, '4.26').correct).toBe(true);
    expect(checkPractice(q, '17/4').correct).toBe(true);
    expect(checkPractice(q, ' 4.25 ms').correct).toBe(true);
    expect(checkPractice(q, '4.3').correct).toBe(false);
    expect(checkPractice(number(-3, 0), '−3').correct).toBe(true);
    expect(checkPractice(number(1022, 0), '1,022').correct).toBe(true);
    expect(checkPractice(number(13.333, 0.051), '13.33 kN·m').correct).toBe(true);
    expect(checkPractice(q, 'about four')).toEqual({ correct: false, problem: 'Type a number, such as 12 or 4.25.' });
    expect(checkPractice(q, '  ')).toEqual({ correct: false, problem: 'Type your answer first.' });
  });
  it('text: spacing and case do not matter, but the bits do', () => {
    expect(checkPractice(text('booth', '1110 1011'), '11101011').correct).toBe(true);
    expect(checkPractice(text('booth', '1110 1011'), '1110 1010').correct).toBe(false);
    expect(checkPractice(text('postfix', 'A B C * +'), 'abc*+').correct).toBe(true);
    expect(checkPractice(text('postfix', 'A B C * +'), 'ab+c*').correct).toBe(false);
    expect(checkPractice(text('subnet', '192.168.4.0'), ' 192.168.4.0 ').correct).toBe(true);
    expect(checkPractice(text('subnet', '192.168.4.0'), '192.168.4.1').correct).toBe(false);
    expect(checkPractice(text('base', '1F4'), '0x1f4').correct).toBe(true);
    expect(checkPractice(text('base', '101101'), '00101101').correct).toBe(true);
    // A fixed-width answer keeps its leading zeros.
    expect(checkPractice(text('twos', '00010100'), '10100').correct).toBe(false);
  });
  it('known answers', () => {
    const find = (topic: PracticeQuestion['topic'], test: (q: PracticeQuestion) => boolean) => {
      for (let seed = 1; seed < 400; seed++) {
        const q = practiceQuestion(topic, seed);
        if (test(q)) return q;
      }
      throw new Error(`no ${topic} question matched`);
    };
    // /26 always has 62 usable hosts.
    expect(find('subnet', (q) => q.prompt[0]!.includes('/26') && q.kind === 'number').answer).toBe('62');
    // Two's complement of −1 … check one by hand: −20 → 11101100.
    expect(find('twos', (q) => q.prompt[0]!.includes('−20 ')).answer).toBe('11101100');
    // A lone point load: R_B = P × x / L.
    const beam = find('beam', (q) => q.ask.startsWith('Reaction') && !q.prompt[1]!.includes('uniform'));
    const [p, x] = /load of (\d+) kN at (\d+) m/.exec(beam.prompt[1]!)!.slice(1).map(Number) as [number, number];
    const length = Number(/is (\d+) m long/.exec(beam.prompt[0]!)![1]);
    expect(beam.value).toBeCloseTo((p * x) / length, 9);
  });
});
