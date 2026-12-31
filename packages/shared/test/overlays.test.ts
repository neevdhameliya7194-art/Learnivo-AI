import { describe, expect, it } from 'vitest';
import { OVERLAY_EXAMPLES, overlayPath, parseOverlays, solveOverlays, type OverlayFields, type OverlayInput } from '../src/overlays';

const base = OVERLAY_EXAMPLES[0]!.fields;
const run = (f: Partial<OverlayFields>) => {
  const p = parseOverlays({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveOverlays(p.values);
};

/** A second method: every KB of memory remembers which module was written there last. */
function cells(i: OverlayInput) {
  const start: number[] = [];
  i.modules.forEach((m) => start.push(m.parent < 0 ? i.driver : start[m.parent]! + i.modules[m.parent]!.size));
  const ram: number[] = [];
  const whole = (m: number) => Array.from({ length: i.modules[m]!.size }, (_, k) => ram[start[m]! + k]).every((v) => v === m);
  const load = (m: number) => {
    for (let k = 0; k < i.modules[m]!.size; k++) ram[start[m]! + k] = m;
    // Whatever lies above a newly loaded module belonged to another branch.
    ram.length = start[m]! + i.modules[m]!.size;
    return i.modules[m]!.size;
  };
  let read = load(0);
  let top = ram.length;
  const reads: number[] = [];
  for (const call of i.calls) {
    let kb = 0;
    for (const m of overlayPath(i.modules, call)) if (!whole(m)) kb += load(m);
    top = Math.max(top, ram.length);
    read += kb;
    reads.push(kb);
  }
  return { read, reads, top };
}

describe('Overlays', () => {
  it('exam example: the longest path sets the memory', () => {
    const r = run({});
    expect([r.total, r.need]).toEqual([40, 14]);
    expect(r.answer).toBe('With overlays 14 KB of memory is enough, instead of 40 KB. The longest path is Root → A → E.');
    expect(r.steps.map((s) => s.read)).toEqual([2, 10, 8, 8, 12, 12]);
    expect(r.steps[2]!.note).toBe('Call E: E read from disk, 8 KB, over D.');
    expect(r.steps[3]!.note).toBe('Call F: B, F read from disk, 8 KB, over A, E.');
    expect(r.read).toBe(52);
  });

  it('two-pass assembler with a driver', () => {
    const r = run(OVERLAY_EXAMPLES[1]!.fields);
    expect([r.total, r.need, r.start]).toEqual([210, 140, [10, 60, 60]]);
  });

  it('a chain saves nothing, and a caller still in memory is not read again', () => {
    const r = run(OVERLAY_EXAMPLES[3]!.fields);
    expect(r.answer).toBe('Overlays save nothing here: 60 KB either way, because the modules form one chain, Main → A → B.');
    expect(r.steps.map((s) => s.read)).toEqual([10, 20, 30, 0, 0]);
    expect(r.steps[3]!.note).toBe('Call A: it is still in memory, so nothing is read.');
  });

  it('agrees with a memory filled KB by KB on random trees', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(rnd() * 10);
      const modules = Array.from({ length: n }, (_, i) => ({ name: `M${i}`, size: 1 + Math.floor(rnd() * 12), parent: i ? Math.floor(rnd() * i) : -1 }));
      const input = { modules, driver: Math.floor(rnd() * 4), calls: Array.from({ length: 12 }, () => Math.floor(rnd() * n)) };
      const r = solveOverlays(input);
      const c = cells(input);
      expect(r.steps.slice(1).map((s) => s.read)).toEqual(c.reads);
      expect(r.read).toBe(c.read);
      expect(c.top).toBeLessThanOrEqual(r.need);
      // The need is the largest sum over all paths, found again from the leaves up.
      expect(r.need).toBe(input.driver + Math.max(...modules.map((_, i) => overlayPath(modules, i).reduce((a, j) => a + modules[j]!.size, 0))));
      for (const s of r.steps) {
        expect(s.memory).toEqual(overlayPath(modules, s.memory.at(-1)!));
        expect(s.memory).toContain(s.call);
      }
    }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<OverlayFields>) => parseOverlays({ ...base, ...f }).error;
    expect(err({ tree: '' })).toBe('Type the modules, such as Root 2, A 4 Root, B 6 Root.');
    expect(err({ tree: Array.from({ length: 15 }, (_, i) => `M${i} 1 M0`).join(',') })).toBe('Use at most 14 modules.');
    expect(err({ tree: 'Root 2 Root' })).toBe('The first module is the root: a name and a size only, such as Root 2. "Root 2 Root" is not.');
    expect(err({ tree: 'Root 2, A 4' })).toBe('"A 4" should be a name, a size and the module that calls it, such as A 4 Root.');
    expect(err({ tree: '2x 2' })).toBe('"2x" is not a module name. Use up to 8 letters and digits, starting with a letter.');
    expect(err({ tree: 'Root 2, root 3 Root' })).toBe('root is there twice. Give every module its own name.');
    expect(err({ tree: 'Root 0' })).toBe('The size of Root must be a whole number of KB from 1 to 9999.');
    expect(err({ tree: 'Root 2, A 4 B, B 3 Root' })).toBe('A is called by B, which is not in the list before it.');
    expect(err({ driver: '-1' })).toBe('The overlay driver takes 0 to 9999 KB (a whole number).');
    expect(err({ calls: ' ' })).toBe('Type the modules that are called, in order, such as D E F.');
    expect(err({ calls: 'A '.repeat(21) })).toBe('Use at most 20 calls.');
    expect(err({ calls: 'D Z' })).toBe('Z is called but is not one of the modules.');
  });
});
