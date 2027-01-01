import { describe, expect, it } from 'vitest';
import { ROLLUPD_EXAMPLES, parseRollupd, solveRollupd, type RollupdFields } from '../src/rollupd';

const base = ROLLUPD_EXAMPLES[0]!.fields;
const run = (t: Partial<RollupdFields>, broken = false) => {
  const p = parseRollupd({ ...base, ...t }, broken);
  if (!p.values) throw new Error(p.error);
  return solveRollupd(p.values);
};

describe('rolling update', () => {
  it('examples', () => {
    const r = ROLLUPD_EXAMPLES.map((e) => run(e.fields, e.broken));
    expect(r[0]!.answer).toBe('The update takes 120 s in 4 waves. At least 4 pods serve all the time, enough for the traffic.');
    expect(r[1]!.answer).toBe('The update takes 60 s in 2 waves. At least 7 pods serve all the time, too few for the traffic, which needs 8.');
    expect(r[2]!.answer).toBe('The update stops by itself. 5 old pods keep serving, enough for the traffic.');
    expect(r[3]!.answer).toBe('The update takes 30 s in 1 wave. For a while no pod serves at all, so users see errors.');
    expect(r[1]!.frames[1]).toMatchObject({ old: 7, starting: 5, fresh: 0, serving: 7, note: 'Stop 3 old pods and start 5 new pods. 7 serving, 12 in all.' });
  });

  it('every setting keeps both limits and matches the short formula', () => {
    for (let pods = 1; pods <= 12; pods++)
      for (let surge = 0; surge <= pods; surge++)
        for (let unavailable = 0; unavailable <= pods; unavailable++) {
          if (!surge && !unavailable) continue;
          const r = solveRollupd({ pods, surge, unavailable, ready: 10, need: 1, broken: false });
          expect(r.waves).toBe(Math.ceil(pods / (surge + unavailable)));
          expect(r.seconds).toBe(10 * r.waves);
          expect(r.least).toBe(pods - unavailable);
          for (const f of r.frames) {
            expect(f.old + f.starting + f.fresh).toBeLessThanOrEqual(pods + surge);
            expect(f.old + f.fresh).toBeGreaterThanOrEqual(pods - unavailable);
          }
          expect(r.frames.at(-1)).toMatchObject({ old: 0, starting: 0, fresh: pods });
          const bad = solveRollupd({ pods, surge, unavailable, ready: 10, need: 1, broken: true });
          expect(bad.frames.at(-1)).toMatchObject({ old: pods - unavailable, fresh: 0, starting: Math.min(pods, surge + unavailable) });
        }
  });

  it('a broken version with nothing kept back takes the service down', () => {
    expect(run({ surge: '0', unavailable: '4' }, true).answer).toBe('The update stops by itself. No old pod is left, so the service is down.');
  });

  it('clear mistakes', () => {
    const bad = (t: Partial<RollupdFields>) => parseRollupd({ ...base, ...t }, false).error;
    expect(bad({ pods: '13' })).toBe('The service has 1 to 12 pods.');
    expect(bad({ surge: '5' })).toBe('maxSurge is a whole number from 0 to 4.');
    expect(bad({ unavailable: 'x' })).toBe('maxUnavailable is a whole number from 0 to 4.');
    expect(bad({ surge: '0' })).toBe('maxSurge and maxUnavailable cannot both be 0: no pod could ever be replaced.');
    expect(bad({ ready: '0' })).toBe('A new pod needs 1 to 600 seconds to become ready.');
    expect(bad({ need: '5' })).toBe('The traffic needs 1 to 4 pods.');
  });
});
