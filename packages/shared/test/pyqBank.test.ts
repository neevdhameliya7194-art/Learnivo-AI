import { describe, expect, it } from 'vitest';
import {
  attemptWeeks,
  filterChapters,
  filterQuestions,
  pickTest,
  pyqChapterStats,
  pyqHasOfficial,
  pyqItems,
  pyqStrength,
  pyqYears,
  recommendedMinutes,
  testPool,
  topicCounts,
} from '../src/pyqBank';
import { pyqChapter, pyqChaptersFor } from '../src/pyqSyllabus';

describe('pyq bank', () => {
  it('puts every JEE Main official question in a JEE Main chapter of its subject', () => {
    const items = pyqItems('jee-main');
    const official = items.filter((q) => q.official);
    expect(official.length).toBe(1295);
    for (const q of items) {
      const c = pyqChapter(q.chapter)!;
      expect(c, q.id).toBeDefined();
      expect(c.subject).toBe(q.subject);
      expect(pyqChaptersFor('jee-main', q.subject)).toContain(c);
      expect(q.topic).toBeLessThan(c.topics.length);
    }
    expect(new Set(items.map((q) => q.id)).size).toBe(items.length);
    expect(pyqHasOfficial('jee-main')).toBe(true);
    expect(pyqHasOfficial('neet')).toBe(false);
  });

  it('gives NEET Learnivo practice questions in zoology, botany, physics and chemistry, labelled as such', () => {
    const items = pyqItems('neet');
    expect(items.some((q) => q.subject === 'zoology')).toBe(true);
    expect(items.some((q) => q.subject === 'botany')).toBe(true);
    expect(items.every((q) => q.own && q.year === null && /Learnivo practice/.test(q.source))).toBe(true);
    expect(items.some((q) => q.subject === 'maths')).toBe(false);
  });

  it('judges a chapter strong or weak only after enough attempts', () => {
    expect(pyqStrength(0, 0)).toBe('not-started');
    expect(pyqStrength(3, 0)).toBe('too-few');
    expect(pyqStrength(8, 7)).toBe('strong');
    expect(pyqStrength(8, 2)).toBe('weak');
    expect(pyqStrength(10, 6)).toBe('average');
  });

  it('counts the latest year and the year before for each chapter', () => {
    const stats = pyqChapterStats('jee-main', 'physics', {});
    const years = pyqYears('jee-main');
    expect(years[0]).toBe(2026);
    const total = stats.reduce((n, s) => n + s.total, 0);
    expect(total).toBe(pyqItems('jee-main').filter((q) => q.subject === 'physics').length);
    for (const s of stats) expect(s.latest!.count + (s.latest!.previous ?? 0)).toBeLessThanOrEqual(s.total);
  });

  it('filters chapters by class, unit, strength and syllabus, and sorts them', () => {
    const q = pyqItems('jee-main').find((x) => x.subject === 'physics')!;
    const progress = { [q.id]: { status: 'correct' as const, at: '2026-12-01T10:00:00Z' } };
    const stats = pyqChapterStats('jee-main', 'physics', progress);
    expect(filterChapters(stats, 'jee-main', { cls: 12 }).every((s) => s.chapter.cls === 12)).toBe(true);
    expect(filterChapters(stats, 'jee-main', { unit: 'Optics' }).map((s) => s.chapter.id)).toEqual(['p-ray', 'p-wave-optics']);
    expect(filterChapters(stats, 'jee-main', { syllabus: 'removed' }).map((s) => s.chapter.id)).toEqual(['p-comm']);
    expect(filterChapters(stats, 'jee-main', { strength: ['not-started'] }).some((s) => s.chapter.id === q.chapter)).toBe(false);
    const az = filterChapters(stats, 'jee-main', { sort: 'az' }).map((s) => s.chapter.name);
    expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b)));
    const imp = filterChapters(stats, 'jee-main', { sort: 'importance-desc' }).map((s) => s.total);
    expect(imp).toEqual([...imp].sort((a, b) => b - a));
  });

  it('filters questions by status, type, year and hides attempted ones', () => {
    const items = pyqItems('jee-main').filter((q) => q.chapter === 'p-estat');
    const [a, b] = items;
    const progress = { [a!.id]: { status: 'incorrect' as const, at: '2026-12-02T10:00:00Z' }, [b!.id]: { bookmarked: true } };
    expect(filterQuestions(items, progress, { status: ['incorrect'] }).map((q) => q.id)).toEqual([a!.id]);
    expect(filterQuestions(items, progress, { hideAttempted: true })).not.toContainEqual(a);
    expect(filterQuestions(items, progress, { bookmarked: true }).map((q) => q.id)).toEqual([b!.id]);
    expect(filterQuestions(items, progress, { type: ['numeric'] }).every((q) => q.type === 'numeric')).toBe(true);
    expect(filterQuestions(items, progress, { years: [2025] }).every((q) => q.year === 2025)).toBe(true);
    const old = filterQuestions(items, progress, { sort: 'year-old' });
    const dated = old.filter((q) => q.year);
    expect(dated[0]!.year).toBeLessThanOrEqual(dated.at(-1)!.year!);
    expect(old.findIndex((q) => !q.year)).not.toBeLessThan(dated.length);
    expect(filterQuestions(items, progress, { sort: 'practised-new' })[0]!.id).toBe(a!.id);
  });

  it('builds test pools and picks without repeats', () => {
    const items = pyqItems('jee-main').filter((q) => q.chapter === 'p-estat');
    const progress = { [items[0]!.id]: { status: 'incorrect' as const, at: '2026-12-02T10:00:00Z' } };
    expect(testPool(items, progress, 'incorrect')).toHaveLength(1);
    expect(testPool(items, progress, 'unattempted')).toHaveLength(items.length - 1);
    const picked = pickTest(items, 10, () => 0.3);
    expect(new Set(picked.map((q) => q.id)).size).toBe(Math.min(10, items.length));
    expect(recommendedMinutes(25, { minutes: 180, questions: 75 })).toBe(60);
    expect(recommendedMinutes(10, { minutes: 180, questions: 180 })).toBe(10);
  });

  it('lists topic counts with a few most-asked topics marked', () => {
    const c = pyqChapter('p-estat')!;
    const rows = topicCounts(c, pyqItems('jee-main'));
    expect(rows).toHaveLength(c.topics.length);
    expect(rows.filter((r) => r.mustDo).length).toBeLessThanOrEqual(Math.ceil(c.topics.length / 3));
  });

  it('sums attempts, accuracy and time per question by week', () => {
    const now = new Date(2026, 11, 18, 12);
    const weeks = attemptWeeks(
      { x: { status: 'correct', at: new Date(2026, 11, 16, 9).toISOString(), secs: 60 }, y: { status: 'incorrect', at: new Date(2026, 11, 15, 9).toISOString(), secs: 120 }, z: { status: 'correct', at: new Date(2026, 10, 1).toISOString() } },
      null,
      now,
    );
    expect(weeks).toHaveLength(4);
    expect(weeks[3]).toMatchObject({ attempted: 2, correct: 1, secs: 90 });
    expect(weeks[0]!.attempted).toBe(0);
  });
});
