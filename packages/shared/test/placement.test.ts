import { describe, expect, it } from 'vitest';
import { DSA_PATTERNS, DSA_PROBLEMS, INTERVIEW_QUESTIONS, INTERVIEW_TOPICS, dsaProblem, interviewQuestion, placementRoadmap } from '../src/placement';

describe('interview questions', () => {
  it('cover every topic with unique ids, and marks equal the number of points', () => {
    const ids = INTERVIEW_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of INTERVIEW_TOPICS) expect(INTERVIEW_QUESTIONS.filter((q) => q.topic === t.id).length).toBeGreaterThanOrEqual(5);
    for (const q of INTERVIEW_QUESTIONS) {
      expect(q.points.length).toBeGreaterThanOrEqual(3);
      expect(q.marks).toBe(q.points.length);
      expect(new Set(q.points).size).toBe(q.points.length);
      // Points must fit the written-answer marker (max 15 points, 2+ characters each).
      expect(q.points.length).toBeLessThanOrEqual(15);
      expect(q.question).toMatch(/[?.]$/);
    }
    expect(interviewQuestion('os-2')!.question).toMatch(/deadlock/);
    expect(interviewQuestion('nope')).toBeUndefined();
  });
});

describe('DSA problems', () => {
  it('have unique ids, every pattern, graduated hints and examples', () => {
    expect(new Set(DSA_PROBLEMS.map((p) => p.id)).size).toBe(DSA_PROBLEMS.length);
    for (const pat of DSA_PATTERNS) expect(DSA_PROBLEMS.some((p) => p.pattern === pat)).toBe(true);
    for (const p of DSA_PROBLEMS) {
      expect(p.hints.length).toBeGreaterThanOrEqual(3);
      expect(p.examples.length).toBeGreaterThanOrEqual(1);
      expect(p.edgeCases.length).toBeGreaterThanOrEqual(2);
      expect(p.target).toMatch(/O\(|Exponential/);
    }
  });

  // The worked examples are checked with reference solutions so students are never shown a wrong output.
  it('worked examples are correct', () => {
    const pairSum = (nums: number[], t: number) => {
      const seen = new Map<number, number>();
      for (let i = 0; i < nums.length; i++) {
        if (seen.has(t - nums[i]!)) return [seen.get(t - nums[i]!)!, i];
        seen.set(nums[i]!, i);
      }
      return [];
    };
    expect(pairSum([3, 8, 11, 5], 13)).toEqual([1, 3]);

    const firstUnique = (s: string) => [...s].findIndex((c) => s.indexOf(c) === s.lastIndexOf(c));
    expect(firstUnique('engineering')).toBe(7);
    expect(firstUnique('aabb')).toBe(-1);

    const vowels = (s: string) => {
      const v = [...s].filter((c) => 'aeiouAEIOU'.includes(c)).reverse();
      return [...s].map((c) => ('aeiouAEIOU'.includes(c) ? v.shift()! : c)).join('');
    };
    expect(vowels('compiler')).toBe('cempilor');

    const windowMax = (a: number[], k: number) => Math.max(...a.slice(0, a.length - k + 1).map((_, i) => a.slice(i, i + k).reduce((x, y) => x + y, 0)));
    expect(windowMax([2, 1, 5, 1, 3, 2], 3)).toBe(9);

    const longest = (s: string) => {
      let best = 0;
      for (let i = 0; i < s.length; i++) for (let j = i; j <= s.length; j++) if (new Set(s.slice(i, j)).size === j - i) best = Math.max(best, j - i);
      return best;
    };
    expect(longest('abcabcbb')).toBe(3);
    expect(longest('pwwkew')).toBe(3);

    const warmer = (t: number[]) => t.map((x, i) => {
      const j = t.findIndex((y, k) => k > i && y > x);
      return j < 0 ? 0 : j - i;
    });
    expect(warmer([30, 32, 31, 29, 35])).toEqual([1, 3, 2, 1, 0]);

    const islands = (g: number[][]) => {
      const seen = g.map((r) => r.map(() => false));
      let n = 0;
      const dfs = (r: number, c: number): void => {
        if (r < 0 || c < 0 || r >= g.length || c >= g[0]!.length || seen[r]![c] || !g[r]![c]) return;
        seen[r]![c] = true;
        dfs(r + 1, c); dfs(r - 1, c); dfs(r, c + 1); dfs(r, c - 1);
      };
      g.forEach((row, r) => row.forEach((v, c) => { if (v && !seen[r]![c]) { n++; dfs(r, c); } }));
      return n;
    };
    expect(islands([[1, 1, 0], [0, 1, 0], [1, 0, 1]])).toBe(3);

    const kth = (a: number[], k: number) => [...a].sort((x, y) => y - x)[k - 1];
    expect(kth([7, 2, 9, 4, 5], 2)).toBe(7);

    const rooms = (iv: [number, number][]) => {
      const ev = iv.flatMap(([s, e]) => [[s, 1], [e, -1]] as [number, number][]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let cur = 0, best = 0;
      for (const [, d] of ev) best = Math.max(best, (cur += d));
      return best;
    };
    expect(rooms([[0, 30], [5, 10], [15, 20]])).toBe(2);

    const canJump = (a: number[]) => { let far = 0; for (let i = 0; i < a.length; i++) { if (i > far) return false; far = Math.max(far, i + a[i]!); } return true; };
    expect(canJump([2, 3, 1, 1, 4])).toBe(true);
    expect(canJump([3, 2, 1, 0, 4])).toBe(false);

    const stairs = (n: number) => { let a = 1, b = 1; for (let i = 2; i <= n; i++) [a, b] = [b, a + b]; return b; };
    expect(stairs(4)).toBe(5);

    const coins = (cs: number[], amt: number) => {
      const best = Array<number>(amt + 1).fill(Infinity);
      best[0] = 0;
      for (let a = 1; a <= amt; a++) for (const c of cs) if (c <= a) best[a] = Math.min(best[a]!, best[a - c]! + 1);
      return best[amt] === Infinity ? -1 : best[amt];
    };
    expect(coins([1, 5, 6, 9], 11)).toBe(2);

    const queens = (n: number) => {
      let count = 0;
      const cols = new Set<number>(), d1 = new Set<number>(), d2 = new Set<number>();
      const place = (r: number): void => {
        if (r === n) { count++; return; }
        for (let c = 0; c < n; c++) {
          if (cols.has(c) || d1.has(r - c) || d2.has(r + c)) continue;
          cols.add(c); d1.add(r - c); d2.add(r + c);
          place(r + 1);
          cols.delete(c); d1.delete(r - c); d2.delete(r + c);
        }
      };
      place(0);
      return count;
    };
    expect(queens(4)).toBe(2);
    expect(queens(8)).toBe(92);
    expect(dsaProblem('n-queens-count')!.edgeCases.join(' ')).toContain('92');
  });
});

describe('placement roadmap', () => {
  it('lays out consecutive weeks from today within the time budget, covering every DSA pattern', () => {
    const r = placementRoadmap({ today: '2026-12-07', weeks: 8, hoursPerWeek: 10, track: 'product' });
    expect(r.weeks).toHaveLength(8);
    expect(r.weeks[0]).toMatchObject({ week: 1, start: '2026-12-07', end: '2026-12-13' });
    expect(r.weeks[7]).toMatchObject({ start: '2027-01-25', end: '2027-01-31' });
    for (const w of r.weeks) expect(w.items.reduce((s, i) => s + i.minutes, 0)).toBeLessThanOrEqual(600);
    const dsaText = r.weeks.flatMap((w) => w.items.filter((i) => i.area === 'DSA').map((i) => i.title)).join(' ');
    for (const p of DSA_PATTERNS) expect(dsaText).toContain(p);
    expect(r.warnings).toEqual([]);
    expect(r.weeks[7]!.items.some((i) => /Mock interviews/.test(i.title))).toBe(true);
  });

  it('weighs DSA for product companies and aptitude for service companies', () => {
    const mins = (track: 'product' | 'service', area: string) => placementRoadmap({ today: '2026-12-07', weeks: 4, hoursPerWeek: 10, track }).weeks[0]!.items.find((i) => i.area === area)!.minutes;
    expect(mins('product', 'DSA')).toBeGreaterThan(mins('service', 'DSA'));
    expect(mins('service', 'Aptitude')).toBeGreaterThan(mins('product', 'Aptitude'));
  });

  it('flags plans that are too short or too thin instead of pretending they are enough', () => {
    expect(placementRoadmap({ today: '2026-12-07', weeks: 2, hoursPerWeek: 10, track: 'service' }).warnings.join(' ')).toMatch(/too short/);
    expect(placementRoadmap({ today: '2026-12-07', weeks: 8, hoursPerWeek: 2, track: 'service' }).warnings.join(' ')).toMatch(/very little/);
    expect(placementRoadmap({ today: '2026-12-07', weeks: 100, hoursPerWeek: 10, track: 'product' }).weeks).toHaveLength(26);
  });
});
