import { describe, expect, it } from 'vitest';
import { parseStepMotor, solveStepMotor, stepTeethFits, type StepKind, type StepMode } from '../src/stepmotor';

const base = { kind: 'vr3' as StepKind, mode: 'one' as StepMode, teeth: '4', pulses: '3', rate: '10', lead: '0' };
const run = (f: Partial<typeof base>) => {
  const p = parseStepMotor({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveStepMotor(p.values);
};
const error = (f: Partial<typeof base>) => parseStepMotor({ ...base, ...f }).error;

describe('Stepper motor', () => {
  it('textbook step angles', () => {
    expect(run({}).step).toBe(30); // 6 poles, 4 teeth
    expect(run({ teeth: '8' }).step).toBe(15); // 6 poles, 8 teeth
    expect(run({ kind: 'vr4', teeth: '6' }).step).toBe(15); // 8 poles, 6 teeth
    expect(run({ kind: 'hybrid', teeth: '50' }).step).toBeCloseTo(1.8, 12);
    expect(run({ kind: 'hybrid', teeth: '50', mode: 'half' }).perTurn).toBeCloseTo(400, 9);
    expect(run({ kind: 'hybrid', teeth: '50', mode: 'micro' }).perTurn).toBeCloseTo(1600, 9);
    // The other textbook formula, 360(Ns − Nr)/(Ns·Nr), when the numbers differ by 2.
    for (const [kind, ns, nr] of [['vr3', 6, 4], ['vr3', 6, 8], ['vr4', 8, 6], ['vr4', 8, 10]] as const) expect(run({ kind, teeth: String(nr) }).full).toBeCloseTo((360 * Math.abs(ns - nr)) / (ns * nr), 12);
  });

  it('speed, time and travel', () => {
    const r = run({ kind: 'hybrid', teeth: '50', pulses: '500', rate: '400', lead: '8' });
    expect(r.rpm).toBeCloseTo(120, 9);
    expect(r.seconds).toBe(1.25);
    expect(r.travel).toBeCloseTo(20, 9);
    expect(r.answer).toBe('Each pulse turns the rotor 1.8°. 500 pulses turn it 900° anticlockwise at 120 rev/min and move the screw 20 mm.');
    expect(run({ pulses: '-1' }).answer).toBe('Each pulse turns the rotor 30°. 1 pulse turns it 30° anticlockwise at 50 rev/min.');
  });

  it('reluctance motors: at every pulse a rotor tooth stands at each energised pole, found from the geometry', () => {
    for (const kind of ['vr3', 'vr4'] as const) {
      const m = kind === 'vr3' ? 3 : 4;
      for (let teeth = 4; teeth <= 30; teeth += 2) {
        if (!stepTeethFits(m, teeth)) continue;
        for (const pulses of ['24', '-24']) {
          const pitch = 360 / teeth;
          const out = (a: number) => Math.abs(a - pitch * Math.round(a / pitch));
          const r = run({ kind, teeth: String(teeth), pulses });
          for (const row of r.rows) {
            const on = row.currents.indexOf(1);
            expect(row.currents.filter(Boolean)).toHaveLength(1);
            for (const pole of [(on * 180) / m, (on * 180) / m + 180]) expect(out(pole - row.angle)).toBeLessThan(1e-9);
          }
          // Each move is to the nearest tooth: under half a pitch.
          expect(r.step).toBeLessThan(pitch / 2);
          // Half way, with two phases on, both poles pull equally hard from opposite sides.
          const h = run({ kind, teeth: String(teeth), pulses, mode: 'half' });
          for (const row of h.rows.filter((x) => x.pulse % 2)) {
            const both = row.currents.flatMap((x, i) => (x ? [out((i * 180) / m - row.angle)] : []));
            expect(both).toHaveLength(2);
            expect(both[0]).toBeCloseTo(both[1]!, 9);
          }
        }
      }
    }
  });

  it('hybrid patterns repeat after one tooth pitch, and microsteps keep the total field steady', () => {
    for (const [mode, cycle] of [['one', 4], ['two', 4], ['half', 8]] as const) {
      const r = run({ kind: 'hybrid', teeth: '50', mode, pulses: '24' });
      expect(r.cycle).toBe(cycle);
      expect(r.rows[cycle]!.currents).toEqual(r.rows[0]!.currents);
      expect(new Set(r.rows.slice(0, cycle).map((x) => x.currents.join())).size).toBe(cycle);
    }
    expect(run({ kind: 'hybrid', teeth: '50', pulses: '4' }).rows.map((x) => x.currents)).toEqual([[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]]);
    expect(run({ kind: 'hybrid', teeth: '50', mode: 'two', pulses: '3' }).rows.map((x) => x.currents)).toEqual([[1, 1], [-1, 1], [-1, -1], [1, -1]]);
    for (const x of run({ kind: 'hybrid', teeth: '50', mode: 'micro', pulses: '24' }).rows) expect(Math.hypot(...x.currents)).toBeCloseTo(1, 12);
  });

  it('mistakes', () => {
    expect(error({ teeth: '6' })).toBe('With 6 stator poles, equal steps need 4, 8, 10, 14, 16, 20, 22, 26 or 28 rotor teeth.');
    expect(error({ kind: 'vr4', teeth: '8' })).toBe('With 8 stator poles, equal steps need 6, 10, 14, 18, 22, 26 or 30 rotor teeth.');
    expect(error({ kind: 'hybrid', teeth: '1' })).toBe('A hybrid rotor needs 2 to 200 teeth. The usual number is 50.');
    expect(error({ mode: 'micro' })).toBe('Microstepping is for the hybrid motor here. Choose another way of driving this one.');
    expect(error({ pulses: '0' })).toBe('The pulses must be a whole number up to 100000, not 0. A minus sign runs the motor backwards.');
    expect(error({ rate: '' })).toBe('The pulse rate must be above 0 and up to 100000 pulses a second.');
    expect(error({ lead: '-1' })).toBe('The lead of the screw must be 0 to 100 mm. Use 0 for no screw.');
  });
});
