import { describe, expect, it } from 'vitest';
import { isTaskRepeat, nextOccurrence, repeatLabel, stepRepeat } from '../src/repeat';

describe('stepRepeat', () => {
  it('steps days and weeks across month and year ends', () => {
    expect(stepRepeat('2026-12-31', 'daily')).toBe('2027-01-01');
    expect(stepRepeat('2026-12-28', 'weekly')).toBe('2027-01-04');
  });

  it('skips weekends for weekdays', () => {
    expect(stepRepeat('2026-12-11', 'weekdays')).toBe('2026-12-14'); // Friday → Monday
    expect(stepRepeat('2026-12-12', 'weekdays')).toBe('2026-12-14'); // Saturday → Monday
    expect(stepRepeat('2026-12-14', 'weekdays')).toBe('2026-12-15');
  });

  it('keeps the day of the month, using the last day when a month is shorter', () => {
    expect(stepRepeat('2027-01-31', 'monthly', 31)).toBe('2027-02-28');
    expect(stepRepeat('2027-02-28', 'monthly', 31)).toBe('2027-03-31');
    expect(stepRepeat('2028-01-30', 'monthly', 30)).toBe('2028-02-29'); // leap year
    expect(stepRepeat('2026-12-15', 'monthly')).toBe('2027-01-15');
  });
});

describe('nextOccurrence', () => {
  it('is one step after the due date when that is still ahead', () => {
    expect(nextOccurrence('2026-12-10', 'weekly', '2026-12-10')).toBe('2026-12-17');
    expect(nextOccurrence('2026-12-20', 'weekly', '2026-12-10')).toBe('2026-12-27');
    expect(nextOccurrence('2026-12-10', 'daily', '2026-12-10')).toBe('2026-12-11');
  });

  it('skips past occurrences when an overdue task is finished late', () => {
    expect(nextOccurrence('2026-12-01', 'weekly', '2026-12-10')).toBe('2026-12-15');
    expect(nextOccurrence('2026-12-01', 'daily', '2026-12-10')).toBe('2026-12-11');
    expect(nextOccurrence('2026-12-08', 'weekly', '2026-12-15')).toBe('2026-12-22'); // exactly a week late: not today
  });

  it('keeps the monthly anchor from the due date across short months', () => {
    expect(nextOccurrence('2027-01-31', 'monthly', '2027-01-31')).toBe('2027-02-28');
    expect(nextOccurrence('2027-02-28', 'monthly', '2027-02-28', 31)).toBe('2027-03-31');
    expect(nextOccurrence('2026-10-31', 'monthly', '2027-01-05')).toBe('2027-01-31');
  });

  it('rejects invalid dates and stays bounded for very old tasks', () => {
    expect(nextOccurrence('2026-13-01', 'daily', '2026-12-10')).toBeNull();
    expect(nextOccurrence('2026-12-01', 'daily', 'soon')).toBeNull();
    expect(nextOccurrence('2016-12-10', 'daily', '2026-12-10')).toBe('2026-12-11');
  });
});

describe('labels', () => {
  it('names repeats and recognises valid values only', () => {
    expect(repeatLabel('weekdays')).toBe('Weekdays');
    expect(repeatLabel(null)).toBeNull();
    expect(isTaskRepeat('weekly')).toBe(true);
    expect(isTaskRepeat('yearly')).toBe(false);
  });
});
