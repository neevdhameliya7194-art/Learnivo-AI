import { describe, expect, it } from 'vitest';
import { boardChapter } from '../src/board';
import { BOARD_GEN_CHAPTERS, boardGenerated, boardGenTemplates } from '../src/boardGen';
import { isValidQuestion } from '../src/quiz';

const SEEDS = Array.from({ length: 250 }, (_, i) => i * 37 + 1);
const num = (s: string) => Number(s.replace(/−/g, '-').replace(/[^0-9.-]/g, ''));
const answer = (q: { options: string[]; answerIndex: number }) => q.options[q.answerIndex]!;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Every question of one template for many seeds. */
function each(chapter: string, template: string) {
  return SEEDS.map((s) => boardGenerated(chapter, s, template)!);
}

describe('board generators', () => {
  it('cover Class 8–10 chapters that exist in the map, with named templates', () => {
    expect(BOARD_GEN_CHAPTERS.length).toBeGreaterThanOrEqual(20);
    for (const id of BOARD_GEN_CHAPTERS) {
      expect(boardChapter(id)?.cls, id).toBeLessThanOrEqual(10);
      expect(boardGenTemplates(id).length, id).toBeGreaterThan(0);
    }
    expect(boardGenerated('m9-euclid', 1)).toBeNull();
  });

  it('always give a valid question with four distinct options and no broken numbers', () => {
    let fallback = 0;
    let total = 0;
    for (const id of BOARD_GEN_CHAPTERS) {
      for (const t of boardGenTemplates(id)) {
        for (const q of each(id, t)) {
          total++;
          expect(isValidQuestion(q), `${id}/${t}: ${q.prompt}`).toBe(true);
          expect(q.options, `${id}/${t}`).toHaveLength(4);
          expect(q.answerIndex, `${id}/${t}`).toBeGreaterThanOrEqual(0);
          for (const text of [q.prompt, q.explanation, ...q.options]) expect(/NaN|Infinity|undefined|-\d/.test(text), `${id}/${t}: ${text}`).toBe(false);
          if (q.options.some((o) => o === 'None of these' || o.startsWith('Cannot be found'))) fallback++;
        }
      }
    }
    // The generic fallback options should be rare.
    expect(fallback / total).toBeLessThan(0.02);
  });

  it('is deterministic for a chapter and seed, and different seeds vary', () => {
    for (const id of BOARD_GEN_CHAPTERS) {
      expect(boardGenerated(id, 42)).toEqual(boardGenerated(id, 42));
      const prompts = new Set(SEEDS.slice(0, 40).map((s) => boardGenerated(id, s)!.prompt));
      expect(prompts.size, id).toBeGreaterThan(5);
    }
  });

  it('puts the right answer in every position', () => {
    const counts = [0, 0, 0, 0];
    for (const id of BOARD_GEN_CHAPTERS) for (const s of SEEDS) counts[boardGenerated(id, s)!.answerIndex]!++;
    const total = counts.reduce((a, b) => a + b, 0);
    for (const n of counts) expect(n / total).toBeGreaterThan(0.15);
  });
});

describe('generated answers are right (recomputed from the prompt)', () => {
  it('square and cube roots', () => {
    for (const q of each('m8-squares', 'squareRoot')) {
      const n = num(/root of (\d+)/.exec(q.prompt)![1]!);
      expect(num(answer(q)) ** 2).toBe(n);
    }
    for (const q of each('m8-squares', 'cubeRoot')) {
      const n = num(/root of (\d+)/.exec(q.prompt)![1]!);
      expect(num(answer(q)) ** 3).toBe(n);
    }
  });

  it('linear equations: the answer satisfies the equation', () => {
    for (const q of each('m8-linear', 'oneStep')) {
      const [, a, sign, b, c] = /Solve (\d+)x ([+−]) (\d+) = (−?\d+)\./.exec(q.prompt)!;
      const x = num(answer(q));
      expect(num(a!) * x + (sign === '−' ? -1 : 1) * num(b!)).toBe(num(c!));
    }
    for (const q of each('m8-linear', 'bothSides')) {
      const m = /Solve (\d+)x ([+−]) (\d+) = (\d*)x ([+−]) (\d+)\./.exec(q.prompt.replace(/= x /, '= 1x '))!;
      const [, a, s1, b, c, s2, d] = m;
      const x = num(answer(q));
      const lhs = num(a!) * x + (s1 === '−' ? -1 : 1) * num(b!);
      const rhs = num(c!) * x + (s2 === '−' ? -1 : 1) * num(d!);
      expect(lhs).toBe(rhs);
    }
  });

  it('percentages, simple and compound interest', () => {
    for (const q of each('m8-ratio', 'simpleInterest')) {
      const [, p, r, t] = /₹(\d+) at (\d+)% per annum for (\d+) years/.exec(q.prompt)!;
      expect(num(answer(q))).toBe(round2((num(p!) * num(r!) * num(t!)) / 100));
    }
    for (const q of each('m8-ratio', 'compoundInterest')) {
      const [, p, r] = /₹(\d+) for 2 years at (\d+)%/.exec(q.prompt)!;
      const P = num(p!);
      expect(num(answer(q))).toBeCloseTo(P * (1 + num(r!) / 100) ** 2 - P, 2);
    }
    for (const q of each('m8-ratio', 'discount')) {
      const [, mp, d] = /marked ₹(\d+) is sold at a (\d+)% discount/.exec(q.prompt)!;
      expect(num(answer(q))).toBe(round2(num(mp!) * (1 - num(d!) / 100)));
    }
    for (const q of each('m8-ratio', 'profitPercent')) {
      const [, cp, sp] = /for ₹(\d+) and sells it for ₹(\d+(?:\.\d+)?)/.exec(q.prompt)!;
      expect(num(answer(q))).toBeCloseTo(((num(sp!) - num(cp!)) / num(cp!)) * 100, 6);
    }
  });

  it('Pythagoras and Heron', () => {
    for (const q of each('m8-pythagoras', 'hypotenuse')) {
      const [, a, b] = /are (\d+) cm and (\d+) cm/.exec(q.prompt)!;
      expect(num(answer(q)) ** 2).toBe(num(a!) ** 2 + num(b!) ** 2);
    }
    for (const q of each('m9-heron', 'heronArea')) {
      const [, a, b, c] = /sides (\d+) cm, (\d+) cm and (\d+) cm/.exec(q.prompt)!.map(Number);
      const s = (a! + b! + c!) / 2;
      expect(num(answer(q))).toBeCloseTo(Math.sqrt(s * (s - a!) * (s - b!) * (s - c!)), 6);
    }
  });

  it('APs and quadratic roots', () => {
    for (const q of each('m10-ap', 'nthTerm')) {
      const [, n, a, b] = /the (\d+)\w\w term of the AP (−?\d+), (−?\d+),/.exec(q.prompt)!;
      expect(num(answer(q))).toBe(num(a!) + (num(n!) - 1) * (num(b!) - num(a!)));
      expect(q.prompt).toMatch(/\b(\d*1st|\d*2nd|\d*3rd|\d+th)\b/);
      expect(q.prompt).not.toMatch(/\b(\d*[^1]1th|\d*[^1]2th|\d*[^1]3th)\b/);
    }
    for (const q of each('m10-quadratic', 'roots')) {
      const eq = /roots of (.+) = 0\./.exec(q.prompt)![1]!.replace(/−/g, '-').replace(/ /g, '');
      const m = /^x²(?:([+-]\d*)x)?([+-]\d+)$/.exec(eq)!;
      const b = m[1] === undefined ? 0 : m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
      const c = Number(m[2]);
      for (const root of answer(q).split(' or ').map(num)) expect(root * root + b * root + c).toBe(0);
    }
  });

  it('statistics and probability', () => {
    for (const q of each('m10-stats', 'meanList')) {
      const xs = /mean of (.+)\./.exec(q.prompt)![1]!.split(', ').map(Number);
      expect(num(answer(q))).toBe(xs.reduce((s, x) => s + x, 0) / xs.length);
    }
    for (const q of each('m10-stats', 'medianList')) {
      const xs = /median of (.+)\./.exec(q.prompt)![1]!.split(', ').map(Number).sort((a, b) => a - b);
      const n = xs.length;
      expect(num(answer(q))).toBe(n % 2 ? xs[(n - 1) / 2] : (xs[n / 2 - 1]! + xs[n / 2]!) / 2);
    }
    for (const q of each('m10-prob', 'balls')) {
      const [, r, b, g, kind] = /has (\d+) red, (\d+) blue and (\d+) green balls.*it is (red|not blue|green)\?/.exec(q.prompt)!;
      const total = num(r!) + num(b!) + num(g!);
      const k = kind === 'red' ? num(r!) : kind === 'green' ? num(g!) : total - num(b!);
      const [n, d] = answer(q).split('/').map(Number);
      expect(n! / (d ?? 1)).toBeCloseTo(k / total, 10);
    }
  });

  it('science numericals: Ohm’s law, lenses and mirrors, echoes', () => {
    for (const q of each('s10-electricity', 'ohm')) {
      const v = /across ([\d.]+) V/.exec(q.prompt);
      const i = /current of ([\d.]+) A/.exec(q.prompt) ?? /current of ([\d.]+) A through/.exec(q.prompt);
      const r = /([\d.]+) Ω/.exec(q.prompt);
      if (q.prompt.startsWith('A current')) expect(num(answer(q))).toBe(round2(num(i![1]!) * num(r![1]!)));
      else if (q.prompt.includes('What current')) expect(num(answer(q))).toBe(round2(num(v![1]!) / num(r![1]!)));
      else {
        const [, V, I] = /difference of ([\d.]+) V drives a current of ([\d.]+) A/.exec(q.prompt)!;
        expect(num(answer(q))).toBe(round2(num(V!) / num(I!)));
      }
    }
    for (const q of each('s10-light', 'convexLens')) {
      const [, d, f] = /placed (\d+) cm in front of a convex lens of focal length (\d+) cm/.exec(q.prompt)!;
      const u = -num(d!);
      const v = num(answer(q));
      expect(1 / v - 1 / u).toBeCloseTo(1 / num(f!), 3);
    }
    for (const q of each('s10-light', 'concaveMirror')) {
      const [, d, f] = /placed (\d+) cm in front of a concave mirror of focal length (\d+) cm/.exec(q.prompt)!;
      const u = -num(d!);
      const v = -num(answer(q));
      expect(1 / v + 1 / u).toBeCloseTo(-1 / num(f!), 3);
    }
    for (const q of each('s9-sound', 'echo')) {
      const [, t, v] = /after ([\d.]+) s\. Sound travels at (\d+) m\/s/.exec(q.prompt)!;
      expect(num(answer(q))).toBe(round2((num(t!) * num(v!)) / 2));
    }
    for (const q of each('s9-work', 'kinetic')) {
      const [, m, v] = /of a (\d+) kg object moving at (\d+) m\/s/.exec(q.prompt)!;
      expect(num(answer(q))).toBe(0.5 * num(m!) * num(v!) ** 2);
    }
  });
});
