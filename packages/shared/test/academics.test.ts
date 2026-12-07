import { describe, expect, it } from 'vitest';
import { attendanceForecast, attendanceStatus, cgpa, checkAttendance, gradePoints, requiredSgpa, sgpa, toPercent } from '../src/academics';

describe('attendanceStatus', () => {
  it('above the target: how many can be missed', () => {
    // 18 of 20 = 90%. Missing 4 → 18/24 = 75% (still fine); missing 5 → 18/25 = 72%.
    expect(attendanceStatus(18, 20, 75)).toMatchObject({ percent: 90, status: 'safe', canMiss: 4, message: 'You can miss the next 4 classes and still be at 75% or above.' });
    expect(attendanceStatus(31, 40, 75)).toMatchObject({ percent: 77.5, status: 'safe', canMiss: 1, message: 'You can miss the next 1 class and still be at 75% or above.' });
  });
  it('exactly at the limit', () => {
    expect(attendanceStatus(15, 20, 75)).toMatchObject({ percent: 75, status: 'edge', canMiss: 0 });
    expect(attendanceStatus(3, 4, 75).status).toBe('edge');
  });
  it('below the target: how many must be attended', () => {
    // 12 of 20 = 60%. Attending 12 more → 24/32 = 75%.
    expect(attendanceStatus(12, 20, 75)).toMatchObject({ percent: 60, status: 'short', mustAttend: 12, message: 'Attend the next 12 classes without a miss to reach 75%.' });
    expect(attendanceStatus(0, 1, 75).mustAttend).toBe(3);
    expect(attendanceStatus(14, 20, 75).mustAttend).toBe(4);
  });
  it('edge cases', () => {
    expect(attendanceStatus(0, 0, 75)).toMatchObject({ status: 'none', message: 'No classes held yet.' });
    expect(attendanceStatus(9, 10, 100)).toMatchObject({ status: 'unreachable' });
    expect(attendanceStatus(10, 10, 100)).toMatchObject({ status: 'edge', canMiss: 0 });
    expect(attendanceStatus(2, 3, 75).percent).toBe(66.7);
  });
  it('the counts are exact for every small case', () => {
    for (let total = 1; total <= 40; total++) {
      for (let attended = 0; attended <= total; attended++) {
        for (const target of [60, 75, 80, 85]) {
          const s = attendanceStatus(attended, total, target);
          const ok = (a: number, t: number) => a * 100 >= target * t;
          if (s.status === 'safe' || s.status === 'edge') {
            expect(ok(attended, total + s.canMiss)).toBe(true);
            expect(ok(attended, total + s.canMiss + 1)).toBe(false);
          } else {
            expect(ok(attended + s.mustAttend, total + s.mustAttend)).toBe(true);
            expect(ok(attended + s.mustAttend - 1, total + s.mustAttend - 1)).toBe(false);
          }
        }
      }
    }
  });
  it('checks the numbers', () => {
    expect(checkAttendance(18, 20, 75)).toBeNull();
    expect(checkAttendance(21, 20, 75)).toBe('Classes attended cannot be more than classes held.');
    expect(checkAttendance(1.5, 20, 75)).toMatch(/whole number/);
    expect(checkAttendance(1, 20, 0)).toMatch(/from 1 to 100/);
    expect(checkAttendance(1, 5000, 75)).toMatch(/from 0 to 2000/);
  });
});

describe('attendanceForecast', () => {
  it('says how many of the remaining classes can be missed', () => {
    // 12/20 now, 20 left: need 30 of 40 → attend 18 of 20, miss 2.
    expect(attendanceForecast(12, 20, 75, 20)).toMatchObject({ reachable: true, maxMiss: 2, bestPercent: 80, message: 'Of the 20 classes left, attend at least 18; you can miss 2.' });
    expect(attendanceForecast(40, 40, 75, 5)).toMatchObject({ reachable: true, maxMiss: 5, message: 'You stay at 75% or above even if you miss all 5 classes left.' });
  });
  it('says plainly when the target cannot be reached', () => {
    const f = attendanceForecast(5, 30, 75, 10);
    expect(f).toMatchObject({ reachable: false, bestPercent: 37.5 });
    expect(f.message).toMatch(/Even attending all 10 classes left, you would finish at 37.5%, below 75%/);
  });
  it('is exact', () => {
    for (const [a, t, r] of [[12, 20, 20], [30, 40, 7], [9, 12, 3], [0, 0, 40], [17, 23, 11]] as const) {
      const f = attendanceForecast(a, t, 75, r);
      if (!f.reachable) continue;
      expect((a + r - f.maxMiss) * 100 >= 75 * (t + r)).toBe(true);
      if (f.maxMiss < r) expect((a + r - f.maxMiss - 1) * 100 >= 75 * (t + r)).toBe(false);
    }
  });
});

describe('grades', () => {
  it('reads letters and numbers', () => {
    expect(['O', 'a+', ' B ', 'f', '8.5', '10', '0'].map(gradePoints)).toEqual([10, 9, 6, 0, 8.5, 10, 0]);
    expect(['', 'Z', '11', '-1', 'A++'].map(gradePoints)).toEqual([null, null, null, null, null]);
  });
  it('SGPA is the credit-weighted mean, with the working', () => {
    const r = sgpa([
      { name: 'DBMS', credits: 4, grade: 'A+' },
      { name: 'OS', credits: 4, grade: 'A' },
      { name: 'Maths', credits: 3, grade: 'B+' },
      { name: 'Lab', credits: 2, grade: 'O' },
      { name: '', credits: 3, grade: '' },
    ])!;
    expect(r).toMatchObject({ credits: 13, points: 109, sgpa: 8.38 });
    expect(r.working[0]).toBe('DBMS: 4 × 9 = 36');
    expect(sgpa([{ credits: 3, grade: 'F' }, { credits: 3, grade: 'O' }])!.sgpa).toBe(5);
    expect(sgpa([{ credits: 0, grade: 'A' }])).toBeNull();
    expect(sgpa([])).toBeNull();
  });
  it('CGPA weights each semester by its credits', () => {
    expect(cgpa([{ sgpa: 8, credits: 20 }, { sgpa: 9, credits: 24 }])).toEqual({ cgpa: 8.55, credits: 44 });
    expect(cgpa([{ sgpa: 7.5, credits: 22 }])).toEqual({ cgpa: 7.5, credits: 22 });
    expect(cgpa([])).toBeNull();
  });
  it('the SGPA needed for a target CGPA', () => {
    expect(requiredSgpa(7.5, 60, 8, 20)).toMatchObject({ needed: 9.5, verdict: 'possible' });
    const no = requiredSgpa(6, 100, 8, 20);
    expect(no.verdict).toBe('impossible');
    expect(no.message).toMatch(/the highest possible is 6.67/);
    expect(requiredSgpa(9, 20, 3, 20).verdict).toBe('already');
  });
  it('percentage by the chosen rule', () => {
    expect(toPercent(8, 'x95')).toBe(76);
    expect(toPercent(8, 'minus075')).toBe(72.5);
    expect(toPercent(8.55, 'x10')).toBe(85.5);
    expect(toPercent(0.5, 'minus075')).toBe(0);
  });
});
