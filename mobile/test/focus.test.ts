import { beginFocus, nextFocusRound, pauseFocus, resumeFocus, skipFocusBreak, stopFocus, syncFocus } from '@/services/focus';
import { setTaskDone } from '@/services/learning';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

// Notifications need the phone; here they are replaced by a recorder.
jest.mock('@/services/notifications', () => ({ remindersSupported: false, scheduleReminder: jest.fn(async () => null), cancelReminder: jest.fn(async () => undefined) }));

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 8, 4, 0, 0);
const timer = () => getState().settings.focus ?? null;
const focusSessions = () => live(getState().data.sessions).filter((s) => s.kind === 'focus');
const xp = () => live(getState().data.xp);

beforeEach(async () => {
  await freshStore();
});

describe('focus timer', () => {
  it('refuses lengths outside the limits and starts nothing', () => {
    expect(beginFocus({ focusMin: 3, breakMin: 5 }, T0)).toMatch(/Focus time must be/);
    expect(beginFocus({ focusMin: 25, breakMin: 45 }, T0)).toMatch(/Break time must be/);
    expect(timer()).toBeNull();
  });

  it('a finished session is logged once with +10 XP, then the break runs, then it waits', () => {
    expect(beginFocus({ focusMin: 25, breakMin: 5, label: 'DBMS unit 3' }, T0)).toBeNull();
    expect(syncFocus(T0 + 10 * MIN)).toBeNull();
    expect(focusSessions()).toHaveLength(0);

    const r = syncFocus(T0 + 25 * MIN + 500);
    expect(r).toMatchObject({ minutes: 25, xp: 10, label: 'DBMS unit 3', completed: true });
    expect(focusSessions()).toMatchObject([{ kind: 'focus', minutes: 25 }]);
    expect(xp()).toMatchObject([{ kind: 'session', amount: 10 }]);
    expect(timer()).toMatchObject({ phase: 'break', rounds: 1 });

    // Further ticks during the break add nothing.
    expect(syncFocus(T0 + 27 * MIN)).toBeNull();
    expect(syncFocus(T0 + 31 * MIN)).toBeNull();
    expect(timer()).toMatchObject({ phase: 'ready' });
    expect(focusSessions()).toHaveLength(1);
    expect(xp()).toHaveLength(1);

    // The next round is a new session with its own XP.
    expect(nextFocusRound(T0 + 40 * MIN)).toBeNull();
    expect(timer()).toMatchObject({ phase: 'focus', label: 'DBMS unit 3', rounds: 1 });
    expect(syncFocus(T0 + 66 * MIN)).toMatchObject({ minutes: 25, xp: 10 });
    expect(focusSessions()).toHaveLength(2);
    expect(xp()).toHaveLength(2);
  });

  it('survives the app being closed: the saved timer is finished and logged on the next open', async () => {
    beginFocus({ focusMin: 50, breakMin: 10 }, T0);
    await restart();
    expect(timer()).toMatchObject({ phase: 'focus', focusMin: 50 });
    expect(syncFocus(T0 + 300 * MIN)).toMatchObject({ minutes: 50, completed: true });
    expect(timer()).toMatchObject({ phase: 'ready' });
    await restart();
    expect(syncFocus(T0 + 400 * MIN)).toBeNull();
    expect(focusSessions()).toHaveLength(1);
  });

  it('paused time is not counted', () => {
    beginFocus({ focusMin: 25, breakMin: 5 }, T0);
    pauseFocus(T0 + 10 * MIN);
    expect(syncFocus(T0 + 200 * MIN)).toBeNull();
    expect(timer()).toMatchObject({ phase: 'focus', endsAt: null, remainingMs: 15 * MIN });
    resumeFocus(T0 + 200 * MIN);
    expect(syncFocus(T0 + 214 * MIN)).toBeNull();
    expect(syncFocus(T0 + 215 * MIN)).toMatchObject({ minutes: 25 });
  });

  it('ending early logs the minutes done from 5 up, without XP', () => {
    beginFocus({ focusMin: 25, breakMin: 5 }, T0);
    expect(stopFocus(T0 + 3 * MIN)).toMatchObject({ minutes: 0, xp: 0, completed: false });
    expect(focusSessions()).toHaveLength(0);
    expect(timer()).toBeNull();

    beginFocus({ focusMin: 25, breakMin: 5 }, T0);
    expect(stopFocus(T0 + 12 * MIN + 40_000)).toMatchObject({ minutes: 12, xp: 0, completed: false });
    expect(focusSessions()).toMatchObject([{ minutes: 12 }]);
    expect(xp()).toHaveLength(0);
    expect(stopFocus(T0 + 13 * MIN)).toBeNull();
  });

  it('a short session is logged but earns no XP; finishing during a break logs nothing more', () => {
    beginFocus({ focusMin: 10, breakMin: 2 }, T0);
    expect(syncFocus(T0 + 10 * MIN)).toMatchObject({ minutes: 10, xp: 0 });
    expect(xp()).toHaveLength(0);
    skipFocusBreak();
    expect(timer()).toMatchObject({ phase: 'ready' });
    expect(stopFocus(T0 + 11 * MIN)).toBeNull();
    expect(focusSessions()).toHaveLength(1);
    expect(timer()).toBeNull();
  });

  it('a task finished with the timer is not logged twice', () => {
    const task = getState().create('tasks', { title: 'DBMS assignment 3', estMinutes: 40, priority: 2, done: false, kind: 'task' } as never);
    beginFocus({ focusMin: 25, breakMin: 5, taskId: task.id }, T0);
    expect(syncFocus(T0 + 25 * MIN)).toMatchObject({ taskId: task.id });
    setTaskDone(getState().data.tasks[task.id]!, true, { timeAlreadyLogged: true });
    expect(getState().data.tasks[task.id]).toMatchObject({ done: true });
    const all = live(getState().data.sessions);
    expect(all.map((s) => s.kind)).toEqual(['focus']);
    expect(all.reduce((n, s) => n + s.minutes, 0)).toBe(25);
    // Completing a task in the planner still logs its estimate.
    const other = getState().create('tasks', { title: 'Read OS unit 2', estMinutes: 30, priority: 2, done: false, kind: 'task' } as never);
    setTaskDone(other, true);
    expect(live(getState().data.sessions).map((s) => s.kind).sort()).toEqual(['focus', 'task']);
  });

  it('XP for sessions stops at the daily limit, the time is still logged', () => {
    for (let i = 0; i < 8; i++) {
      beginFocus({ focusMin: 15, breakMin: 1 }, T0 + i * 20 * MIN);
      syncFocus(T0 + i * 20 * MIN + 15 * MIN);
      stopFocus(T0 + i * 20 * MIN + 15 * MIN);
    }
    expect(focusSessions()).toHaveLength(8);
    expect(xp().filter((e) => e.kind === 'session')).toHaveLength(6);
  });
});
