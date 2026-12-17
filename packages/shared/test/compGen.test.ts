import { describe, expect, it } from 'vitest';
import { COMP_GEN_CHAPTERS, compGenerated, compGenTemplates } from '../src/compGen';
import { COMP_CHAPTERS } from '../src/competitive';
import { isValidQuestion } from '../src/quiz';

/** Plain numbers from text, reading the typographic minus sign as '-'. */
const nums = (s: string) => (s.replace(/−/g, '-').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const value = (s: string) => Number.parseFloat(s.replace(/−/g, '-'));
const answerOf = (q: { options: string[]; answerIndex: number }) => q.options[q.answerIndex]!;

/** Seeds whose generated prompt matches a pattern (templates are chosen by the seed). */
function matching(chapter: string, re: RegExp, max = 400) {
  const out = [];
  for (let seed = 0; seed < max; seed++) {
    const q = compGenerated(chapter, seed)!;
    const m = q.prompt.match(re);
    if (m) out.push({ q, m });
  }
  return out;
}

describe('JEE / NEET question generators', () => {
  it('cover real chapter ids, each with at least two templates', () => {
    const ids = new Set(COMP_CHAPTERS.map((c) => c.id));
    expect(COMP_GEN_CHAPTERS.length).toBeGreaterThanOrEqual(31);
    for (const ch of COMP_GEN_CHAPTERS) {
      expect(ids.has(ch)).toBe(true);
      expect(compGenTemplates(ch).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('return null for a chapter without a generator', () => {
    expect(compGenerated('no-such-chapter', 1)).toBeNull();
    expect(compGenerated('bio-ecology', 1)).toBeNull();
  });

  it('always give a well-formed question (300 seeds per chapter)', { timeout: 60_000 }, () => {
    for (const ch of COMP_GEN_CHAPTERS) {
      const prompts = new Set<string>();
      for (let seed = 0; seed < 300; seed++) {
        const q = compGenerated(ch, seed)!;
        expect(q).not.toBeNull();
        expect(q.id).toBe(`gen-${ch}-${seed}`);
        expect(q.chapter).toBe(ch);
        expect(q.source).toBe('generated');
        expect(['easy', 'medium', 'hard']).toContain(q.difficulty);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size).toBe(4);
        for (const o of q.options) expect(o.trim().length).toBeGreaterThan(0);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThanOrEqual(3);
        expect(isValidQuestion(q)).toBe(true);
        for (const text of [q.prompt, q.explanation, ...q.options]) expect(text).not.toMatch(/NaN|Infinity|undefined/);
        expect(q.explanation.trim().length).toBeGreaterThan(20);
        // The last-resort fillers should never be needed with these templates.
        expect(q.options.join('|')).not.toMatch(/None of these|Cannot be determined/);
        prompts.add(q.prompt);
      }
      expect(prompts.size, ch).toBeGreaterThan(15);
    }
  });

  it('is deterministic: the same seed gives the same question', () => {
    for (const ch of COMP_GEN_CHAPTERS) {
      expect(compGenerated(ch, 42)).toEqual(compGenerated(ch, 42));
      expect(compGenerated(ch, 7)).toEqual(compGenerated(ch, 7));
    }
  });

  it('puts the right answer in different positions', () => {
    const positions = new Set(Array.from({ length: 60 }, (_, s) => compGenerated('phy-current', s)!.answerIndex));
    expect(positions.size).toBe(4);
  });
});

describe('answers recomputed independently from the question text', () => {
  it('physics: Coulomb force and the thin-lens formula', () => {
    const coulomb = matching('phy-electrostatics', /charges of \+(\d+) μC and \+(\d+) μC are placed (\d+) cm apart/);
    expect(coulomb.length).toBeGreaterThan(5);
    for (const { q, m } of coulomb) {
      const [q1, q2, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const F = (9e9 * q1 * 1e-6 * q2 * 1e-6) / (d / 100) ** 2;
      expect(answerOf(q)).toMatch(/ N$/);
      expect(value(answerOf(q))).toBeCloseTo(F, 2);
    }
    const lens = matching('phy-optics', /placed (\d+) cm in front of a convex lens of focal length (\d+) cm/);
    expect(lens.length).toBeGreaterThan(5);
    for (const { q, m } of lens) {
      const u = -Number(m[1]);
      const f = Number(m[2]);
      const v = 1 / (1 / f + 1 / u); // 1/v − 1/u = 1/f
      expect(value(answerOf(q))).toBeCloseTo(v, 6);
    }
    // Uniform acceleration: s = ut + ½at².
    for (const { q, m } of matching('phy-kinematics', /moving at (\d+) m\/s accelerates uniformly at (\d+) m\/s² for (\d+) s/)) {
      const [u, a, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
      expect(value(answerOf(q))).toBeCloseTo(u * t + (a * t * t) / 2, 6);
    }
  });

  it('chemistry: standard cell emf and limiting reagent', () => {
    const cells = matching('chem-redox-electro', /E°\(.+?\) = (\S+) V and E°\(.+?\) = (\S+) V/);
    expect(cells.length).toBeGreaterThan(5);
    for (const { q, m } of cells) {
      const a = value(m[1]!);
      const b = value(m[2]!);
      expect(value(answerOf(q))).toBeCloseTo(Math.max(a, b) - Math.min(a, b), 6);
    }
    const water = matching('chem-mole', /^(\d+) g of H₂ reacts with (\S+) g of O₂/);
    expect(water.length).toBeGreaterThan(3);
    for (const { q, m } of water) {
      const molH2 = Number(m[1]) / 2;
      const molO2 = value(m[2]!) / 32;
      const molWater = Math.min(molH2, 2 * molO2); // 2H₂ + O₂ → 2H₂O
      expect(value(answerOf(q))).toBeCloseTo(molWater * 18, 6);
    }
    // First-order completion time: fraction left = (1/2)^(t/t½).
    for (const { q, m } of matching('chem-kinetics', /half-life of (\d+) min\. How long does it take to reach (\S+)% completion/)) {
      const half = Number(m[1]);
      const left = 1 - value(m[2]!) / 100;
      expect(value(answerOf(q))).toBeCloseTo(half * Math.log2(1 / left), 6);
    }
  });

  it('maths: AP sum, 2 × 2 determinant and point–line distance', () => {
    const ap = matching('math-sequences', /first (\d+) terms of the AP (.+), …/);
    expect(ap.length).toBeGreaterThan(5);
    for (const { q, m } of ap) {
      const n = Number(m[1]);
      const [t1, t2] = nums(m[2]!);
      let sum = 0;
      for (let i = 0; i < n; i++) sum += t1! + i * (t2! - t1!);
      expect(value(answerOf(q))).toBe(sum);
    }
    const det = matching('math-matrices', /2 × 2 matrix with rows \((\S+), (\S+)\), \((\S+), (\S+)\)/);
    expect(det.length).toBeGreaterThan(5);
    for (const { q, m } of det) {
      const [a, b, c, d] = [m[1]!, m[2]!, m[3]!, m[4]!].map(value);
      expect(value(answerOf(q))).toBe(a! * d! - b! * c!);
    }
    for (const { q, m } of matching('math-coordinate', /distance of the point \((\S+), (\S+)\) from the line (.+) = 0/)) {
      const [x0, y0] = [value(m[1]!), value(m[2]!)];
      // Line text like "3x − 4y + 7": read the coefficients of x, y and the constant.
      const line = m[3]!.replace(/−/g, '-').replace(/\s+/g, '');
      const coef = (v: string) => {
        const t = line.match(new RegExp(`([+-]?\\d*)${v}`));
        if (!t) return 0;
        return t[1] === '' || t[1] === '+' ? 1 : t[1] === '-' ? -1 : Number(t[1]);
      };
      const A = coef('x');
      const B = coef('y');
      const C = Number(line.replace(/[+-]?\d*x/, '').replace(/[+-]?\d*y/, '') || '0');
      const d = Math.abs(A * x0 + B * y0 + C) / Math.hypot(A, B);
      const ans = answerOf(q);
      const shown = ans.includes('/') ? Number(ans.split('/')[0]) / Number(ans.split('/')[1]) : value(ans);
      expect(shown).toBeCloseTo(d, 9);
    }
  });
});
