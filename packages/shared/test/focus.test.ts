import { describe, expect, it } from 'vitest';
import { advance, checkLengths, clockLabel, focusSummary, focusedMinutes, focusClock, isOver, isPaused, minutesOnStop, minutesText, pause, phaseProgress, remainingMs, resume, skipBreak, startFocus } from '../src/focus';

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 8, 4, 0, 0);
const start = (focusMin = 25, breakMin = 5) => startFocus({ id: 'f1', focusMin, breakMin, label: '  DBMS unit 3  ', taskId: 't1' }, T0);

describe('focus timer', () => {
  it('starts a focus period that ends on the wall clock', () => {
    const t = start();
    expect(t).toMatchObject({ phase: 'focus', label: 'DBMS unit 3', taskId: 't1', endsAt: T0 + 25 * MIN, rounds: 0 });
    expect(remainingMs(t, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(phaseProgress(t, T0 + 10 * MIN)).toBeCloseTo(0.4);
    expect(focusedMinutes(t, T0 + 10 * MIN + 59_000)).toBe(10);
    expect(isOver(t, T0 + 25 * MIN - 1)).toBe(false);
    expect(isOver(t, T0 + 25 * MIN)).toBe(true);
  });

  it('pause freezes the time left; resume carries on from there', () => {
    const paused = pause(start(), T0 + 7 * MIN);
    expect(isPaused(paused)).toBe(true);
    expect(remainingMs(paused, T0 + 60 * MIN)).toBe(18 * MIN);
    expect(isOver(paused, T0 + 60 * MIN)).toBe(false);
    expect(advance(paused, T0 + 60 * MIN)).toEqual({ timer: paused, finished: [] });
    const again = resume(paused, T0 + 60 * MIN);
    expect(again.endsAt).toBe(T0 + 78 * MIN);
    expect(focusedMinutes(again, T0 + 61 * MIN)).toBe(8);
    // Pausing twice or resuming a running timer changes nothing.
    expect(pause(paused, T0 + 99 * MIN)).toBe(paused);
    expect(resume(again, T0 + 99 * MIN)).toBe(again);
  });

  it('a finished focus period is reported once and becomes a break that began when the focus ended', () => {
    const t = start();
    const a = advance(t, T0 + 26 * MIN);
    expect(a.finished).toEqual([{ id: 'f1', minutes: 25, earnsXp: true }]);
    expect(a.timer).toMatchObject({ phase: 'break', endsAt: T0 + 30 * MIN, rounds: 1 });
    expect(remainingMs(a.timer, T0 + 26 * MIN)).toBe(4 * MIN);
    // Advancing again reports nothing new.
    expect(advance(a.timer, T0 + 27 * MIN)).toEqual({ timer: a.timer, finished: [] });
    const b = advance(a.timer, T0 + 30 * MIN);
    expect(b.finished).toEqual([]);
    expect(b.timer).toMatchObject({ phase: 'ready', endsAt: null, remainingMs: 25 * MIN, rounds: 1 });
    expect(phaseProgress(b.timer, T0 + 31 * MIN)).toBe(0);
  });

  it('opening the app hours later logs the one period and waits, without starting another', () => {
    const a = advance(start(), T0 + 300 * MIN);
    expect(a.finished).toHaveLength(1);
    expect(a.timer.phase).toBe('ready');
    expect(advance(a.timer, T0 + 900 * MIN).finished).toEqual([]);
  });

  it('short periods are logged but earn no XP; skipping a break makes the timer ready', () => {
    const a = advance(start(10, 2), T0 + 10 * MIN);
    expect(a.finished[0]).toEqual({ id: 'f1', minutes: 10, earnsXp: false });
    expect(skipBreak(a.timer)).toMatchObject({ phase: 'ready', remainingMs: 10 * MIN });
    expect(skipBreak(start())).toMatchObject({ phase: 'focus' });
  });

  it('stopping early logs whole minutes only from 5 minutes up, and nothing in a break', () => {
    expect(minutesOnStop(start(), T0 + 4 * MIN + 59_000)).toBe(0);
    expect(minutesOnStop(start(), T0 + 5 * MIN)).toBe(5);
    expect(minutesOnStop(start(), T0 + 17 * MIN + 30_000)).toBe(17);
    expect(minutesOnStop(pause(start(), T0 + 12 * MIN), T0 + 500 * MIN)).toBe(12);
    expect(minutesOnStop(advance(start(), T0 + 26 * MIN).timer, T0 + 27 * MIN)).toBe(0);
  });

  it('checks lengths', () => {
    expect(checkLengths(25, 5)).toBeNull();
    expect(checkLengths(4, 5)).toMatch(/Focus time must be a whole number of minutes from 5 to 120/);
    expect(checkLengths(25.5, 5)).toMatch(/Focus time/);
    expect(checkLengths(25, 0)).toMatch(/Break time must be a whole number of minutes from 1 to 30/);
    expect(checkLengths(121, 5)).toMatch(/Focus time/);
  });
});

describe('clock text', () => {
  it('formats and rounds up', () => {
    expect(focusClock(25 * MIN)).toBe('25:00');
    expect(focusClock(25 * MIN - 1)).toBe('25:00');
    expect(focusClock(59_001)).toBe('1:00');
    expect(focusClock(1)).toBe('0:01');
    expect(focusClock(0)).toBe('0:00');
    expect(focusClock(-5)).toBe('0:00');
    expect(focusClock(65 * MIN)).toBe('1:05:00');
  });
  it('speaks the time', () => {
    expect(clockLabel(24 * MIN + 59_000)).toBe('24 minutes 59 seconds left');
    expect(clockLabel(MIN)).toBe('1 minute left');
    expect(clockLabel(1000)).toBe('1 second left');
    expect(clockLabel(0)).toBe('0 seconds left');
  });
  it('writes minutes as hours when long', () => {
    expect([45, 60, 95].map(minutesText)).toEqual(['45 min', '1 h', '1 h 35 min']);
  });
});

describe('focusSummary', () => {
  it('counts only focus sessions, today and the last 7 days', () => {
    const s = [
      { kind: 'focus', minutes: 25, day: '2026-12-08' },
      { kind: 'focus', minutes: 12, day: '2026-12-08' },
      { kind: 'quiz', minutes: 9, day: '2026-12-08' },
      { kind: 'focus', minutes: 50, day: '2026-12-02' },
      { kind: 'focus', minutes: 50, day: '2026-12-01' },
      { kind: 'focus', minutes: 30, day: '2026-12-09' },
    ];
    expect(focusSummary(s, '2026-12-08')).toEqual({ todayMinutes: 37, todayCount: 2, weekMinutes: 87, weekCount: 3 });
    expect(focusSummary([], '2026-12-08')).toEqual({ todayMinutes: 0, todayCount: 0, weekMinutes: 0, weekCount: 0 });
  });
});
