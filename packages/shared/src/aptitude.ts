/**
 * Placement aptitude practice: question generators that work offline.
 * Every question is built from random numbers chosen so the answer is exact, with a worked
 * explanation and three distractors taken from common mistakes. Same seed → same questions.
 */
import type { QuizQuestion } from './quiz';

export type AptitudeCategory =
  | 'percentages'
  | 'percent_change'
  | 'profit_loss'
  | 'simple_interest'
  | 'compound_interest'
  | 'ratio'
  | 'time_work'
  | 'speed'
  | 'averages'
  | 'series'
  | 'probability'
  | 'combinatorics'
  | 'lcm_hcf';

export const APTITUDE_CATEGORIES: { id: AptitudeCategory; name: string; group: 'Arithmetic' | 'Money' | 'Reasoning' }[] = [
  { id: 'percentages', name: 'Percentages', group: 'Arithmetic' },
  { id: 'percent_change', name: 'Successive % change', group: 'Arithmetic' },
  { id: 'ratio', name: 'Ratio and proportion', group: 'Arithmetic' },
  { id: 'averages', name: 'Averages', group: 'Arithmetic' },
  { id: 'lcm_hcf', name: 'LCM and HCF', group: 'Arithmetic' },
  { id: 'time_work', name: 'Time and work', group: 'Arithmetic' },
  { id: 'speed', name: 'Speed, time and distance', group: 'Arithmetic' },
  { id: 'profit_loss', name: 'Profit and loss', group: 'Money' },
  { id: 'simple_interest', name: 'Simple interest', group: 'Money' },
  { id: 'compound_interest', name: 'Compound interest', group: 'Money' },
  { id: 'series', name: 'Number series', group: 'Reasoning' },
  { id: 'probability', name: 'Probability', group: 'Reasoning' },
  { id: 'combinatorics', name: 'Permutations and combinations', group: 'Reasoning' },
];

/** Small, fast, seedable random numbers (mulberry32). */
export function aptitudeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

/** Numbers as students write them: no trailing zeros, at most 2 decimals. */
export function fmtNum(n: number): string {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? '0' : String(v);
}
const rupees = (n: number) => `₹${fmtNum(n)}`;
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
function fraction(n: number, d: number): string {
  if (n === 0) return '0';
  const g = gcd(n, d);
  return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`;
}
function fact(n: number): number {
  let x = 1;
  for (let i = 2; i <= n; i++) x *= i;
  return x;
}
const nCr = (n: number, k: number) => fact(n) / (fact(k) * fact(n - k));
const nPr = (n: number, k: number) => fact(n) / fact(n - k);

interface Draft {
  prompt: string;
  answer: string;
  distractors: string[];
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
  /** Used to make extra distractors if some coincide: numeric answer and unit formatter. */
  numeric?: { value: number; format: (n: number) => string; step: number };
}

const GENERATORS: Record<AptitudeCategory, (r: Rng) => Draft> = {
  percentages(r) {
    const n = 40 * int(r, 3, 50);
    const p = pick(r, [5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 60, 75]);
    const v = (n * p) / 100;
    return {
      prompt: `What is ${fmtNum(p)}% of ${n}?`,
      answer: fmtNum(v),
      distractors: [fmtNum((n * p) / 10), fmtNum((n * (100 - p)) / 100), fmtNum((n * (p + 5)) / 100)],
      explanation: `${fmtNum(p)}% of ${n} = ${n} × ${fmtNum(p)}/100 = ${fmtNum(v)}.`,
      difficulty: 'easy',
      numeric: { value: v, format: fmtNum, step: n / 20 },
    };
  },

  percent_change(r) {
    const a = pick(r, [10, 20, 25, 30, 40, 50]);
    const b = pick(r, [10, 20, 25, 30, 40, 50]);
    const net = a - b - (a * b) / 100;
    const say = (v: number) => (v === 0 ? 'No change' : `${fmtNum(Math.abs(v))}% ${v > 0 ? 'increase' : 'decrease'}`);
    return {
      prompt: `A price is increased by ${a}% and then the new price is decreased by ${b}%. What is the overall change?`,
      answer: say(net),
      distractors: [say(a - b), say(a - b + (a * b) / 100), say(-(a * b) / 100 === net ? a + b : -(a * b) / 100)],
      explanation: `Take the price as 100. After +${a}%: ${100 + a}. After −${b}%: ${fmtNum(100 + a)} × ${fmtNum(1 - b / 100)} = ${fmtNum(100 + net)}. So the change is ${say(net).toLowerCase()} (shortcut: a − b − ab/100 = ${fmtNum(net)}).`,
      difficulty: 'medium',
      numeric: { value: net, format: say, step: 1 },
    };
  },

  profit_loss(r) {
    const cp = 20 * int(r, 10, 100);
    const p = pick(r, [5, 10, 15, 20, 25, 30, 40, 50]);
    const sp = (cp * (100 + p)) / 100;
    if (r() < 0.5) {
      return {
        prompt: `An item bought for ${rupees(cp)} is sold at a profit of ${p}%. What is the selling price?`,
        answer: rupees(sp),
        distractors: [rupees((cp * (100 - p)) / 100), rupees(cp + p), rupees((cp * p) / 100)],
        explanation: `Selling price = cost × (100 + profit%)/100 = ${cp} × ${100 + p}/100 = ${rupees(sp)}.`,
        difficulty: 'easy',
        numeric: { value: sp, format: rupees, step: cp / 20 },
      };
    }
    const pct = (v: number) => `${fmtNum(v)}%`;
    return {
      prompt: `An item bought for ${rupees(cp)} is sold for ${rupees(sp)}. What is the profit percentage?`,
      answer: pct(p),
      distractors: [pct(((sp - cp) / sp) * 100), pct(p + 5), pct(((sp - cp) / cp) * 10)],
      explanation: `Profit = ${fmtNum(sp)} − ${cp} = ${fmtNum(sp - cp)}. Profit % is always on the cost price: ${fmtNum(sp - cp)}/${cp} × 100 = ${p}%.`,
      difficulty: 'easy',
      numeric: { value: p, format: pct, step: 2.5 },
    };
  },

  simple_interest(r) {
    const P = 1000 * int(r, 2, 50);
    const R = pick(r, [4, 5, 6, 8, 10, 12]);
    const T = int(r, 2, 6);
    const si = (P * R * T) / 100;
    return {
      prompt: `What is the simple interest on ${rupees(P)} at ${R}% per year for ${T} years?`,
      answer: rupees(si),
      distractors: [rupees((P * R) / 100), rupees(P + si), rupees((P * R * T) / 1000)],
      explanation: `SI = P × R × T / 100 = ${P} × ${R} × ${T} / 100 = ${rupees(si)}.`,
      difficulty: 'easy',
      numeric: { value: si, format: rupees, step: P / 100 },
    };
  },

  compound_interest(r) {
    const P = 2000 * int(r, 1, 20);
    const [R, T] = pick(r, [[5, 2], [10, 2], [20, 2], [10, 3]] as const);
    const amount = P * (1 + R / 100) ** T;
    const ci = Math.round((amount - P) * 100) / 100;
    const si = (P * R * T) / 100;
    return {
      prompt: `What is the compound interest on ${rupees(P)} at ${R}% per year for ${T} years, compounded yearly?`,
      answer: rupees(ci),
      distractors: [rupees(si), rupees(amount), rupees(P * (1 + R / 100) ** (T - 1) - P)],
      explanation: `Amount = P(1 + R/100)^T = ${P} × ${fmtNum(1 + R / 100)}^${T} = ${fmtNum(amount)}. CI = amount − P = ${rupees(ci)} (simple interest would be only ${rupees(si)}).`,
      difficulty: 'medium',
      numeric: { value: ci, format: rupees, step: P / 100 },
    };
  },

  ratio(r) {
    const pairs = [[2, 3], [3, 4], [3, 5], [2, 5], [4, 5], [5, 7], [3, 7], [4, 7], [5, 8], [7, 9]] as const;
    const [a, b] = pick(r, pairs);
    const part = 10 * int(r, 2, 40);
    const N = (a + b) * part;
    return {
      prompt: `${rupees(N)} is divided between A and B in the ratio ${a}:${b}. What is A's share?`,
      answer: rupees(a * part),
      distractors: [rupees(b * part), rupees(part), rupees((a + 1) * part)],
      explanation: `Total parts = ${a} + ${b} = ${a + b}. One part = ${N}/${a + b} = ${part}. A gets ${a} parts = ${rupees(a * part)}.`,
      difficulty: 'easy',
      numeric: { value: a * part, format: rupees, step: part },
    };
  },

  time_work(r) {
    const pairs = [[6, 3], [12, 6], [10, 15], [12, 4], [20, 30], [6, 12], [18, 9], [24, 8], [20, 5], [30, 20], [12, 24], [36, 12], [40, 10]] as const;
    const [a0, b0] = pick(r, pairs);
    const k = pick(r, [1, 1, 2, 3]);
    const a = a0 * k;
    const b = b0 * k;
    const t = (a * b) / (a + b);
    const days = (n: number) => `${fmtNum(n)} days`;
    return {
      prompt: `A can finish a job in ${a} days and B can finish it in ${b} days. Working together, how long will they take?`,
      answer: days(t),
      distractors: [days((a + b) / 2), days(a + b), days(Math.abs(a - b) || a / 2)],
      explanation: `In one day A does 1/${a} and B does 1/${b} of the job. Together: 1/${a} + 1/${b} = ${fraction(a + b, a * b)} per day, so they need ${a * b}/${a + b} = ${days(t)}.`,
      difficulty: 'medium',
      numeric: { value: t, format: days, step: 1 },
    };
  },

  speed(r) {
    const v = pick(r, [36, 54, 72, 90, 108]);
    const ms = (v * 5) / 18;
    const secs = (n: number) => `${fmtNum(n)} seconds`;
    if (r() < 0.5) {
      const t = int(r, 6, 20);
      const L = ms * t;
      return {
        prompt: `A train ${L} m long runs at ${v} km/h. How long does it take to pass a pole?`,
        answer: secs(t),
        distractors: [secs(L / v), secs(t * 2), secs((L / v) * 18)],
        explanation: `Convert the speed: ${v} km/h × 5/18 = ${ms} m/s. To pass a pole the train covers its own length: ${L}/${ms} = ${secs(t)}.`,
        difficulty: 'easy',
        numeric: { value: t, format: secs, step: 2 },
      };
    }
    const t = int(r, 15, 40);
    // Train at least 50 m and platform at least 50 m.
    const L = 10 * int(r, 5, Math.max(5, Math.floor((ms * t - 50) / 10)));
    const P = ms * t - L;
    return {
      prompt: `A train ${L} m long runs at ${v} km/h. How long does it take to cross a platform ${P} m long?`,
      answer: secs(t),
      distractors: [secs(L / ms), secs(P / ms), secs((L + P) / v)],
      explanation: `Speed = ${v} × 5/18 = ${ms} m/s. To cross a platform the train covers its length plus the platform: ${L} + ${P} = ${L + P} m, taking ${L + P}/${ms} = ${secs(t)}.`,
      difficulty: 'medium',
      numeric: { value: t, format: secs, step: 2 },
    };
  },

  averages(r) {
    const n = int(r, 5, 9);
    const m = int(r, 30, 60);
    const rest = m + pick(r, [-4, -3, -2, -1, 1, 2, 3]);
    const x = n * m - (n - 1) * rest;
    return {
      prompt: `The average of ${n} numbers is ${m}. When one number is removed, the average of the remaining ${n - 1} is ${rest}. Which number was removed?`,
      answer: fmtNum(x),
      distractors: [fmtNum(Math.abs(m - rest)), fmtNum(n * m - n * rest), fmtNum(m + (n - 1) * (m - rest) + n)],
      explanation: `Sum of all ${n} = ${n} × ${m} = ${n * m}. Sum of the other ${n - 1} = ${n - 1} × ${rest} = ${(n - 1) * rest}. Removed number = ${n * m} − ${(n - 1) * rest} = ${x}.`,
      difficulty: 'medium',
      numeric: { value: x, format: fmtNum, step: 3 },
    };
  },

  series(r) {
    const kind = pick(r, ['arith', 'geo', 'square', 'diff'] as const);
    let terms: number[];
    let next: number;
    let rule: string;
    let wrong: number[];
    if (kind === 'arith') {
      const a = int(r, 2, 40);
      const d = int(r, 3, 15);
      terms = [0, 1, 2, 3, 4].map((i) => a + i * d);
      next = a + 5 * d;
      rule = `each term adds ${d}`;
      wrong = [next + d, next - 1, a + 4 * d + 2 * d - 2];
    } else if (kind === 'geo') {
      const a = int(r, 1, 6);
      const q = pick(r, [2, 3]);
      terms = [0, 1, 2, 3, 4].map((i) => a * q ** i);
      next = a * q ** 5;
      rule = `each term is multiplied by ${q}`;
      wrong = [terms[4]! + (terms[4]! - terms[3]!), next + q, next * q];
    } else if (kind === 'square') {
      const k = int(r, -3, 5);
      const s = int(r, 1, 6);
      terms = [0, 1, 2, 3, 4].map((i) => (s + i) ** 2 + k);
      next = (s + 5) ** 2 + k;
      rule = `the terms are ${s}², ${s + 1}², ${s + 2}² … ${k === 0 ? '' : k > 0 ? `plus ${k}` : `minus ${-k}`}`.trim();
      wrong = [next + 1, terms[4]! + (terms[4]! - terms[3]!), (s + 5) ** 2 + k + 2 * (s + 5)];
    } else {
      const a = int(r, 1, 20);
      const d = int(r, 1, 5);
      const c = int(r, 1, 4);
      terms = [a];
      for (let i = 0; i < 4; i++) terms.push(terms[i]! + d + i * c);
      next = terms[4]! + d + 4 * c;
      rule = `the gaps grow by ${c} each time (${[0, 1, 2, 3, 4].map((i) => d + i * c).join(', ')})`;
      wrong = [terms[4]! + d + 3 * c, next + c, next - 1];
    }
    return {
      prompt: `What comes next? ${terms.join(', ')}, ?`,
      answer: fmtNum(next),
      distractors: wrong.map(fmtNum),
      explanation: `Pattern: ${rule}. So the next term is ${next}.`,
      difficulty: kind === 'diff' || kind === 'square' ? 'medium' : 'easy',
      numeric: { value: next, format: fmtNum, step: 2 },
    };
  },

  probability(r) {
    if (r() < 0.6) {
      const s = int(r, 3, 11);
      const ways = 6 - Math.abs(s - 7);
      return {
        prompt: `Two fair dice are thrown. What is the probability that the sum is ${s}?`,
        answer: fraction(ways, 36),
        distractors: [fraction(ways, 11), fraction(ways + 1, 36), fraction(1, s)],
        explanation: `There are 6 × 6 = 36 equally likely outcomes. Pairs that add to ${s}: ${ways}. Probability = ${ways}/36 = ${fraction(ways, 36)}.`,
        difficulty: 'medium',
      };
    }
    const n = int(r, 2, 5);
    const all = 2 ** n;
    return {
      prompt: `A fair coin is tossed ${n} times. What is the probability of getting at least one head?`,
      answer: fraction(all - 1, all),
      distractors: [fraction(1, all), fraction(1, 2), fraction(n, all)],
      explanation: `"At least one head" is everything except all tails. P(all tails) = (1/2)^${n} = 1/${all}, so the answer is 1 − 1/${all} = ${fraction(all - 1, all)}.`,
      difficulty: 'medium',
    };
  },

  combinatorics(r) {
    const n = int(r, 5, 10);
    const k = int(r, 2, Math.min(4, n - 2));
    if (r() < 0.5) {
      return {
        prompt: `In how many ways can a team of ${k} be chosen from ${n} students?`,
        answer: fmtNum(nCr(n, k)),
        distractors: [fmtNum(nPr(n, k)), fmtNum(n * k), fmtNum(nCr(n, k - 1) === nCr(n, k) ? nCr(n, k + 1) : nCr(n, k - 1))],
        explanation: `Order does not matter in a team, so use combinations: C(${n}, ${k}) = ${n}! / (${k}! × ${n - k}!) = ${nCr(n, k)}.`,
        difficulty: 'medium',
        numeric: { value: nCr(n, k), format: fmtNum, step: 5 },
      };
    }
    return {
      prompt: `In how many ways can ${k} different prizes be given to ${k} of ${n} students (one prize each)?`,
      answer: fmtNum(nPr(n, k)),
      distractors: [fmtNum(nCr(n, k)), fmtNum(n ** k), fmtNum(fact(k))],
      explanation: `The prizes are different, so order matters: P(${n}, ${k}) = ${n}!/${n - k}! = ${Array.from({ length: k }, (_, i) => n - i).join(' × ')} = ${nPr(n, k)}.`,
      difficulty: 'medium',
      numeric: { value: nPr(n, k), format: fmtNum, step: 10 },
    };
  },

  lcm_hcf(r) {
    const g = int(r, 2, 9);
    const [x, y] = pick(r, [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 7], [4, 7], [5, 7]] as const);
    const a = g * x;
    const b = g * y;
    if (r() < 0.5) {
      const secs = (n: number) => `${fmtNum(n)} seconds`;
      return {
        prompt: `Two bells ring every ${a} and ${b} seconds. They ring together now. After how many seconds will they next ring together?`,
        answer: secs(lcm(a, b)),
        distractors: [secs(a * b), secs(gcd(a, b)), secs(a + b)],
        explanation: `They meet again at the least common multiple: HCF(${a}, ${b}) = ${g}, so LCM = ${a} × ${b} / ${g} = ${lcm(a, b)} seconds.`,
        difficulty: 'easy',
        numeric: { value: lcm(a, b), format: secs, step: g },
      };
    }
    return {
      prompt: `What is the HCF (greatest common divisor) of ${a} and ${b}?`,
      answer: fmtNum(gcd(a, b)),
      distractors: [fmtNum(lcm(a, b)), fmtNum(x), fmtNum(g * 2 === a || g * 2 === b ? g + 1 : g * 2)],
      explanation: `${a} = ${g} × ${x} and ${b} = ${g} × ${y}; ${x} and ${y} share no factor, so the HCF is ${g}.`,
      difficulty: 'easy',
      numeric: { value: gcd(a, b), format: fmtNum, step: 1 },
    };
  },
};

/** One question. Options are four distinct strings; the right one is at answerIndex. */
export function aptitudeQuestion(category: AptitudeCategory, seed: number): QuizQuestion & { category: AptitudeCategory } {
  const r = aptitudeRng(seed * 7919 + category.length * 104729);
  const d = GENERATORS[category](r);
  const options = [d.answer];
  // Negative or broken values would be obviously wrong, so they are never offered.
  const usable = (x: string) => !!x && !options.includes(x) && !/NaN|Infinity|-\d/.test(x) && x !== '0';
  for (const x of d.distractors) if (usable(x)) options.push(x);
  // Coinciding distractors are replaced by nearby values (never the answer itself).
  for (let i = 1; options.length < 4 && i < 50; i++) {
    const c = d.numeric ? d.numeric.format(d.numeric.value + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * d.numeric.step) : `${d.answer} (approx.)`;
    if (usable(c)) options.push(c);
  }
  const chosen = options.slice(0, 4);
  // Seeded shuffle so the right answer is not always first.
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j]!, chosen[i]!];
  }
  return { id: `apt-${category}-${seed}`, category, prompt: d.prompt, options: chosen, answerIndex: chosen.indexOf(d.answer), explanation: d.explanation, difficulty: d.difficulty };
}

/** A practice set that cycles through the chosen categories in a seeded order. */
export function aptitudeSet(opts: { seed: number; count: number; categories?: readonly AptitudeCategory[] }): (QuizQuestion & { category: AptitudeCategory })[] {
  const cats = opts.categories?.length ? [...opts.categories] : APTITUDE_CATEGORIES.map((c) => c.id);
  const r = aptitudeRng(opts.seed);
  for (let i = cats.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cats[i], cats[j]] = [cats[j]!, cats[i]!];
  }
  const count = Math.max(1, Math.min(30, Math.floor(opts.count)));
  return Array.from({ length: count }, (_, i) => aptitudeQuestion(cats[i % cats.length]!, opts.seed + i * 31));
}

export function aptitudeCategoryName(id: string): string {
  return APTITUDE_CATEGORIES.find((c) => c.id === id)?.name ?? 'Aptitude';
}
