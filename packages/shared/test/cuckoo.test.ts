import { describe, expect, it } from 'vitest';
import { cuckooSlot, parseCuckoo, solveCuckoo } from '../src/cuckoo';

const run = (size: number, keys: number[], find = 0) => solveCuckoo(parseCuckoo({ size: String(size), keys: keys.join(' '), find: String(find) }).values!);

describe('cuckoo hashing', () => {
  it('the example with 11 slots, worked by hand', () => {
    // Slots (table 1, table 2): 20 → 9, 1; 50 → 6, 4; 53 → 9, 4; 75 → 9, 6; 100 → 1, 9; 67 → 1, 6; 105 → 6, 9.
    const r = run(11, [20, 50, 53, 75, 100, 67, 105], 75);
    expect(r.moves.map((m) => m.pushed)).toEqual([[], [], [20], [53], [], [100], [50, 53, 75]]);
    expect(r.tables[0].map((k, i) => (k === null ? '' : `${i}:${k}`)).filter(Boolean)).toEqual(['1:67', '6:105', '9:53']);
    expect(r.tables[1].map((k, i) => (k === null ? '' : `${i}:${k}`)).filter(Boolean)).toEqual(['1:20', '4:50', '6:75', '9:100']);
    expect(r.answer).toBe('All 7 keys are stored, and any search looks at two slots at most.');
  });

  it('three keys with the same two homes can never fit', () => {
    // With 5 slots the keys 6, 31 and 56 all have slot 1 in both tables.
    const r = run(5, [6, 31, 56], 6);
    expect(r.failed).toBe(56);
    expect(r.answer).toBe('56 cannot be inserted: the keys push each other out in a circle. The table must be built again.');
    expect(r.frames.at(-1)!.homeless).toBe(r.homeless);
  });

  it('3,000 random sets: fails exactly when no arrangement exists, and every key is in one of its homes', () => {
    let s = 11;
    const rand = (n: number) => Math.floor(((s = (s * 16807) % 2147483647) / 2147483647) * n);
    let bad = 0;
    for (let k = 0; k < 3000; k++) {
      const size = 3 + rand(6);
      const keys = [...new Set(Array.from({ length: 1 + rand(size + 3) }, () => rand(200)))];
      const r = run(size, keys, rand(200));
      // Independent: every key is an edge between its two slots. The keys fit exactly when no
      // connected part has more edges than slots.
      const fits = (ks: number[]) => {
        const group = Array.from({ length: 2 * size }, (_, i) => i);
        for (const x of ks) {
          const [a, b] = [group[cuckooSlot(x, 0, size)]!, group[size + cuckooSlot(x, 1, size)]!];
          group.forEach((g, i) => g === a && (group[i] = b));
        }
        return new Set(group).size === [...new Set(group)].filter((g) => ks.filter((x) => group[cuckooSlot(x, 0, size)] === g).length <= group.filter((h) => h === g).length).length;
      };
      expect(r.failed === null).toBe(fits(keys));
      const held = [...r.tables[0], ...r.tables[1]].filter((x) => x !== null);
      expect(new Set(held).size).toBe(held.length);
      r.tables.forEach((t, i) => t.forEach((x, slot) => x !== null && expect(cuckooSlot(x, i as 0 | 1, size)).toBe(slot)));
      if (r.failed === null) expect(held.sort((a, b) => a - b)).toEqual([...keys].sort((a, b) => a - b));
      else {
        bad++;
        const upTo = keys.slice(0, keys.indexOf(r.failed) + 1);
        expect(fits(upTo)).toBe(false);
        expect(fits(upTo.slice(0, -1))).toBe(true);
        expect([...held, r.homeless!].sort((a, b) => a - b)).toEqual([...upTo].sort((a, b) => a - b));
      }
      expect(r.found).toBe(held.includes(r.input.find));
      expect(r.looked.length).toBeLessThanOrEqual(2);
    }
    expect(bad).toBeGreaterThan(100);
  });

  it('mistakes', () => {
    const e = (size: string, keys: string, find: string) => parseCuckoo({ size, keys, find }).error;
    expect(e('2', '1', '1')).toBe('Each table needs 3 to 13 slots.');
    expect(e('5', ' ', '1')).toBe('Type at least one key.');
    expect(e('5', Array.from({ length: 17 }, (_, i) => i).join(' '), '1')).toBe('Use at most 16 keys.');
    expect(e('5', '4 -2', '1')).toBe('“-2” is not a key. Use whole numbers from 0 to 9999.');
    expect(e('5', '4 7 4', '1')).toBe('4 is listed twice. Each key is stored once.');
    expect(e('5', '4', '')).toBe('The key to find must be a whole number from 0 to 9999.');
  });
});
