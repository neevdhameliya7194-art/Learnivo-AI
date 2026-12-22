import { describe, expect, it } from 'vitest';
import { checkPractice, PRACTICE_TOPICS, practiceQuestion, practiceSet, weakestPracticeTopics, type PracticeQuestion } from '../src/labPractice';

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
  }, 60000); // About 15 s alone with 461 topics (arden and rlocus are the slowest builders); slower when the whole check runs in parallel.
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

describe('weakest practice topics', () => {
  it('lowest measured mastery first, then topics without enough answers, never untried ones', () => {
    expect(weakestPracticeTopics([])).toEqual([]);
    expect(weakestPracticeTopics([{ id: 'cpu', mastery: null, attempts: 0 }, { id: 'page', mastery: null, attempts: 0 }])).toEqual([]);
    const stats = [
      { id: 'cpu', mastery: 0.9, attempts: 6 },
      { id: 'page', mastery: 0.55, attempts: 4 },
      { id: 'disk', mastery: null, attempts: 1 },
      { id: 'crc', mastery: 0.3, attempts: 5 },
      { id: 'booth', mastery: null, attempts: 0 },
      { id: 'beam', mastery: null, attempts: 2 },
      { id: 'twos', mastery: 0.79, attempts: 3 },
    ] as const;
    expect(weakestPracticeTopics(stats)).toEqual(['crc', 'page', 'twos']);
    expect(weakestPracticeTopics(stats, 5)).toEqual(['crc', 'page', 'twos', 'beam', 'disk']);
    expect(weakestPracticeTopics(stats, 9)).toEqual(['crc', 'page', 'twos', 'beam', 'disk']);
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
  it('numbers: scientific notation, as shown in very small answers', () => {
    const small = number(4.53999e-5, 1e-7);
    for (const s of ['4.540e-5', '4.54e−5', '4.54E-5', '0.0000454']) expect(checkPractice(small, s).correct, s).toBe(true);
    expect(checkPractice(small, '4.54e-4').correct).toBe(false);
    for (const s of ['e5', '4e', '4e5.5']) expect(checkPractice(small, s).problem, s).toBe('Type a number, such as 12 or 4.25.');
  });
  it('seeds that used to fail: rounding noise reads as 0, and no crash or infinite lcm', () => {
    const topics = PRACTICE_TOPICS.map((t) => t.id);
    let zero = 0;
    for (const id of ['burndown', 'randvar', 'spline'] as const) {
      expect(topics).toContain(id);
      for (let s = 1; s <= 1500; s++) {
        const q = practiceQuestion(id, s);
        expect(q.answer, `${id} ${s}`).not.toMatch(/e[-−]1\d/);
        if (q.answer === '0') zero++;
      }
    }
    expect(zero).toBeGreaterThan(0);
    for (let s = 1; s <= 1500; s++) {
      expect(practiceQuestion('incexc', s).working.join(' ')).not.toContain('Infinity');
      expect(practiceQuestion('fdequiv', s).prompt.join(' ')).not.toContain('undefined');
    }
  }, 30000);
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
      for (let seed = 1; seed < 3000; seed++) {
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

describe('lab practice: lists of samples', () => {
  it('marks a convolution answer whatever the separators', () => {
    const q = { ...practiceQuestion('conv', 1), answer: '1 3 -6 5' };
    expect(checkPractice(q, '1, 3, −6, 5').correct).toBe(true);
    expect(checkPractice(q, '{1 3 -6 5}').correct).toBe(true);
    expect(checkPractice(q, '1 3 6 5').correct).toBe(false);
    expect(checkPractice(q, '1 3 -6').correct).toBe(false);
    expect(checkPractice(q, 'one three')).toEqual({ correct: false, problem: 'Type the samples as numbers separated by spaces, such as 1 3 6 5 3.' });
  });
});
