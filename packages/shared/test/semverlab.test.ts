import { describe, expect, it } from 'vitest';
import { compareSv, fitsSv, nextSv, parseSv, readSv, showSv, solveSv } from '../src/semverlab';

const ALL = '1.0.0 1.2.3 1.2.9 1.3.0 1.9.9 2.0.0-beta.1 2.0.0 2.1.0 0.2.3 0.2.9 0.3.0 0.0.3 0.0.4';
const run = (versions: string, ...ranges: string[]) => {
  const p = parseSv({ versions, ranges });
  if (!p.values) throw new Error(p.error);
  return solveSv(p.values);
};
const fit = (range: string, versions = ALL) => run(versions, range).fitting;
const error = (versions: string, ...ranges: string[]) => parseSv({ versions, ranges }).error;

describe('Semantic versioning', () => {
  it('order from the specification', () => {
    const order = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0', '1.0.1', '1.2.0', '1.10.0', '2.0.0'];
    for (let i = 0; i < order.length; i++) for (let j = 0; j < order.length; j++) expect(Math.sign(compareSv(readSv(order[i]!)!, readSv(order[j]!)!))).toBe(Math.sign(i - j));
  });

  it('caret, tilde and x', () => {
    expect(fit('^1.2.3')).toEqual(['1.9.9', '1.3.0', '1.2.9', '1.2.3']);
    expect(fit('^0.2.3')).toEqual(['0.2.9', '0.2.3']);
    expect(fit('^0.0.3')).toEqual(['0.0.3']);
    expect(fit('~1.2.3')).toEqual(['1.2.9', '1.2.3']);
    expect(fit('~1')).toEqual(fit('1.x'));
    expect(fit('1.2')).toEqual(['1.2.9', '1.2.3']);
    expect(fit('*')).not.toContain('2.0.0-beta.1');
    expect(fit('>1.2')).toEqual(['2.1.0', '2.0.0', '1.9.9', '1.3.0']);
    expect(fit('<= 1.2')).toContain('1.2.9');
    expect(fit('1.2.3 || >=2.1.0')).toEqual(['2.1.0', '1.2.3']);
    expect(fit('^2.0.0-beta.0')).toEqual(['2.1.0', '2.0.0', '2.0.0-beta.1']);
    expect(fit('>=1.2.3 <2')).toEqual(fit('^1.2.3'));
  });

  it('comparisons against counting versions as numbers', () => {
    for (const [range, low, high] of [['^3.4.5', 30405, 40000], ['~3.4.5', 30405, 30500], ['3.x', 30000, 40000], ['^0.4.5', 405, 500], ['^0.4', 400, 500], ['^0.0', 0, 100], ['^0', 0, 10000], ['>3.4.5', 30406, 1e9], ['>3', 40000, 1e9], ['<=3.4', 0, 30500], ['<3.4', 0, 30400]] as const) {
      const r = parseSv({ versions: '1.0.0', ranges: [range] }).values!.ranges[0]!;
      for (const major of [0, 1, 3, 4]) for (const minor of [0, 1, 3, 4, 5, 9]) for (let patch = 0; patch < 9; patch++) {
        const n = major * 10000 + minor * 100 + patch;
        expect(fitsSv({ major, minor, patch, pre: [] }, r), `${major}.${minor}.${patch} in ${range}`).toBe(n >= low && n < high);
      }
    }
  });

  it('several requirements', () => {
    const v = '1.2.0 1.4.0 1.4.2 1.5.0 2.0.0';
    const a = run(v, '^1.2.0', '~1.4.0');
    expect(a.answer).toBe('Version 1.4.2 is installed: the highest of 2 that fit all 2 requirements.');
    expect(a.notes[0]).toBe('The newest version 2.0.0 is not used, because ^1.2.0 and ~1.4.0 do not allow it.');
    const b = run(v, '^1.2.0', '^2.0.0');
    expect(b.answer).toBe('No version fits all 2 requirements.');
    expect(b.notes[0]).toBe('Each requirement can be met alone, but not all together. Dropping ^1.2.0 or ^2.0.0 would solve it.');
    expect(run(v, '^3.0.0').notes[0]).toBe('No published version fits ^3.0.0 at all.');
    expect(run(v, '1.5.0').answer).toBe('Version 1.5.0 is installed: the only one that fits the requirement.');
    expect(a.meaning).toEqual(['^1.2.0 means ≥ 1.2.0 and < 2.0.0.', '~1.4.0 means ≥ 1.4.0 and < 1.5.0.']);
  });

  it('the next version', () => {
    const next = (v: string, c: 'major' | 'minor' | 'patch') => showSv(nextSv(readSv(v)!, c));
    expect([next('1.4.7', 'patch'), next('1.4.7', 'minor'), next('1.4.7', 'major')]).toEqual(['1.4.8', '1.5.0', '2.0.0']);
    expect([next('2.0.0-rc.1', 'major'), next('2.1.0-rc.1', 'minor'), next('2.1.3-rc.1', 'patch'), next('2.1.0-rc.1', 'major')]).toEqual(['2.0.0', '2.1.0', '2.1.3', '3.0.0']);
  });

  it('explains every mistake', () => {
    expect(error(' ', '^1')).toBe('Type at least one published version, such as 1.2.0.');
    expect(error(Array.from({ length: 17 }, (_, i) => `1.0.${i}`).join(' '), '^1')).toBe('Use at most 16 versions.');
    expect(error('1.2', '^1')).toContain('"1.2" is not a version.');
    expect(error('1.02.0', '^1')).toContain('"1.02.0" is not a version.');
    expect(error('1.0.0-01', '^1')).toContain('is not a version.');
    expect(error('1.2.0 v1.2.0', '^1')).toBe('1.2.0 is listed twice.');
    expect(error('1.2.0', '')).toBe('Type at least one requirement, such as ^1.2.0.');
    for (const bad of ['latest', '1.2.3.4', '^1.2 ||', '>*', '1.0.0 - 2.0.0']) expect(error('1.2.0', bad)).toContain('is not a requirement that the lab knows.');
  });
});
