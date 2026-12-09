import { addNextRepeat, setTaskDone } from '@/services/learning';
import { getState, live } from '@/stores/db';
import { freshStore } from './helpers';

beforeEach(freshStore);

const make = (extra: Record<string, unknown>) =>
  getState().create('tasks', { title: 'DSA lab record', estMinutes: 45, priority: 3, done: false, kind: 'task', subjectId: null, dueTime: '17:00', ...extra });

describe('repeating tasks', () => {
  it('completing a weekly task adds one copy for the next week, keeping its details', () => {
    const t = make({ due: '2026-12-10', repeat: 'weekly' });
    expect(addNextRepeat(t, '2026-12-10')).toBe('2026-12-17');
    const copies = live(getState().data.tasks).filter((x) => x.repeatFrom === t.id);
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({ title: 'DSA lab record', due: '2026-12-17', dueTime: '17:00', estMinutes: 45, priority: 3, repeat: 'weekly', done: false });
  });

  it('ticking, un-ticking and ticking again never adds a second copy, even if the copy was deleted', () => {
    const t = make({ due: '2026-12-10', repeat: 'daily' });
    setTaskDone(t, true);
    setTaskDone(getState().data.tasks[t.id]!, false);
    setTaskDone(getState().data.tasks[t.id]!, true);
    const copies = Object.values(getState().data.tasks).filter((x) => x.repeatFrom === t.id);
    expect(copies).toHaveLength(1);
    getState().remove('tasks', copies[0]!.id);
    setTaskDone(getState().data.tasks[t.id]!, true);
    expect(Object.values(getState().data.tasks).filter((x) => x.repeatFrom === t.id)).toHaveLength(1);
  });

  it('the copy repeats too, and monthly tasks keep their day of the month', () => {
    const t = make({ due: '2027-01-31', repeat: 'monthly', repeatAnchor: 31 });
    expect(addNextRepeat(t, '2027-01-31')).toBe('2027-02-28');
    const feb = live(getState().data.tasks).find((x) => x.repeatFrom === t.id)!;
    expect(addNextRepeat(feb, '2027-02-28')).toBe('2027-03-31');
  });

  it('ignores tasks that do not repeat or have no date', () => {
    expect(addNextRepeat(make({ due: '2026-12-10', repeat: null }), '2026-12-10')).toBeNull();
    expect(addNextRepeat(make({ due: null, repeat: 'weekly' }), '2026-12-10')).toBeNull();
    expect(addNextRepeat(make({ due: '2026-12-10', repeat: 'yearly' }), '2026-12-10')).toBeNull();
    expect(live(getState().data.tasks).filter((x) => x.repeatFrom)).toHaveLength(0);
  });
});
