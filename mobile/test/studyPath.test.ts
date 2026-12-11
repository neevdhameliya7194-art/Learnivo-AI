import { PRACTICE_TOPICS, studyArea } from '@learnivo/shared';
import { areasForSubjects } from '@/components/StudyPathCard';
import type { PracticeStat } from '@/services/labPractice';
import { pathProgress } from '@/services/studyPath';

const stat = (id: string, mastery: number | null, attempts = 0): PracticeStat => ({ id: id as PracticeStat['id'], name: id, mastery, attempts });

describe('study path progress', () => {
  const os = studyArea('os')!;
  const osIds = PRACTICE_TOPICS.filter((t) => os.practiceSubjects.includes(t.subject)).map((t) => t.id);

  it('shows "not measured" (null), never 0%, when nothing has been answered', () => {
    const p = pathProgress(os, osIds.map((id) => stat(id, null)));
    expect(p.topics).toHaveLength(osIds.length);
    expect(p.measured).toEqual([]);
    expect(p.average).toBeNull();
    expect(p.weakest).toEqual([]);
  });

  it('averages only measured topics and lists the weakest below 80%, weakest first', () => {
    const [a, b, c, d] = osIds;
    const p = pathProgress(os, [stat(a!, 0.9, 6), stat(b!, 0.3, 5), stat(c!, 0.6, 5), stat(d!, null, 1), stat('subnet', 0.1, 9)]);
    expect(p.topics.map((t) => t.id)).toEqual([a, b, c, d]);
    expect(p.average).toBeCloseTo(0.6, 5);
    expect(p.weakest.map((t) => t.id)).toEqual([b, c]);
  });
});

describe('areasForSubjects', () => {
  it('keeps subject order and drops repeats and unknown subjects', () => {
    expect(areasForSubjects(['DBMS', 'Chemistry', 'Operating Systems', 'Database Lab']).map((a) => a.id)).toEqual(['dbms', 'os']);
    expect(areasForSubjects([])).toEqual([]);
  });
});
