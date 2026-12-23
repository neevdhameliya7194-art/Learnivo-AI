import { describe, expect, it } from 'vitest';
import { parseSlotted, solveSlotted, type SlottedOp } from '../src/slotpage';

const base = { size: '1000', header: '20', slot: '4', ops: 'i200 i300 i150 d2 i250 u1:120 i180' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseSlotted({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return p.values;
};

describe('slotted page', () => {
  it('a run worked by hand: empty slot used again, hole, compaction', () => {
    const r = run();
    expect(r.steps.map((s) => s.slots.map((x) => (x ? `${x.at}+${x.len}` : '-')).join(' '))).toEqual([
      '800+200',
      '800+200 500+300',
      '800+200 500+300 350+150',
      '800+200 - 350+150',
      '800+200 100+250 350+150',
      '800+120 100+250 350+150',
      // compacted: slot 1 at 880, slot 3 at 730, slot 2 at 480, then the new one
      '880+120 480+250 730+150 300+180',
    ]);
    // Before the last insert: 100 − 32 = 68 in one piece, 300 + 80 in holes.
    expect([r.steps[5]!.to - r.steps[5]!.from, r.steps[5]!.holes]).toEqual([68, 380]);
    expect(r.steps[6]!.note).toBe('Insert 180 bytes and a new slot of 4. The free piece has only 68 bytes, but with the holes there is room: the page is compacted first. Slot 4 points to byte 300.');
    expect(r.answer).toBe('At the end 4 records use 700 of 1000 bytes. 264 bytes are free in one piece and 0 in holes.');
    expect([r.compactions, r.refused]).toEqual([1, 0]);
  });

  it('exact fits, growing records and records that do not fit', () => {
    // 100 − 10 − 4 = 86 fits exactly, 87 does not
    expect(run({ size: '100', header: '10', ops: 'i86' }).steps[0]!.refused).toBe(false);
    const no = run({ size: '100', header: '10', ops: 'i87 i86' });
    expect(no.steps[0]!.note).toBe('Insert 87 bytes and a new slot of 4. Only 90 bytes are free in all, so the record goes to another page.');
    expect(no.steps[1]!.slots).toEqual([{ at: 14, len: 86 }]);
    // Growing into its own old bytes: 40 → 86 needs a compaction without the old version.
    const grow = run({ size: '100', header: '10', ops: 'i40 u1:86 u1:87' });
    expect(grow.steps[1]!.compacted).toBe(true);
    expect(grow.steps[1]!.slots).toEqual([{ at: 14, len: 86 }]);
    expect(grow.steps[2]!.refused).toBe(true);
    expect(run({ ops: 'i100 u1:150' }).steps[1]).toMatchObject({ compacted: false, holes: 100, slots: [{ at: 750, len: 150 }] });
    expect(run({ ops: 'i100 c' }).steps[1]!.note).toBe('Compact: there are no holes, so nothing changes.');
  });

  it('against real bytes: no record is damaged, and only what cannot fit is refused (random)', () => {
    let seed = 11;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    let compactions = 0;
    let refused = 0;
    for (let t = 0; t < 400; t++) {
      const size = 300 + int(300);
      const ops: SlottedOp[] = [];
      // The expected lengths, kept apart from the page.
      let want: (number | null)[] = [];
      const wants: (number | null)[][] = [];
      const refuse: boolean[] = [];
      for (let k = 0; k < 18; k++) {
        const live = want.flatMap((v, i) => (v === null ? [] : [i]));
        const sum = want.reduce<number>((n, v) => n + (v ?? 0), 0);
        const kind = int(5);
        want = want.slice();
        let no = false;
        if (kind < 2 || !live.length) {
          const len = 1 + int(120);
          ops.push({ kind: 'insert', len });
          const e = want.indexOf(null);
          no = sum + len + 4 * (want.length + (e < 0 ? 1 : 0)) + 12 > size;
          if (!no) want[e < 0 ? want.length : e] = len;
        } else if (kind === 2) {
          const i = live[int(live.length)]!;
          ops.push({ kind: 'delete', slot: i + 1 });
          want[i] = null;
        } else if (kind === 3) {
          const i = live[int(live.length)]!;
          const len = 1 + int(160);
          ops.push({ kind: 'update', slot: i + 1, len });
          no = sum - want[i]! + len + 4 * want.length + 12 > size;
          if (!no) want[i] = len;
        } else ops.push({ kind: 'compact' });
        wants.push(want);
        refuse.push(no);
      }
      if (want.length > 14) continue;
      const r = solveSlotted({ size, header: 12, slot: 4, ops });
      if (typeof r === 'string') throw new Error(r);
      r.steps.forEach((s, k) => {
        expect(s.slots.map((x) => x?.len ?? null)).toEqual(wants[k]);
        expect(s.refused).toBe(refuse[k]);
        // Paint the bytes: nothing may be painted twice.
        const bytes = new Uint8Array(size);
        bytes.fill(1, 0, 12 + 4 * s.slots.length);
        for (const x of s.slots) {
          if (!x) continue;
          expect(bytes.subarray(x.at, x.at + x.len).every((v) => v === 0)).toBe(true);
          expect(x.at + x.len).toBeLessThanOrEqual(size);
          bytes.fill(1, x.at, x.at + x.len);
        }
        expect(bytes.subarray(s.from, s.to).every((v) => v === 0)).toBe(true);
        expect(bytes.filter((v) => v === 0).length).toBe(s.to - s.from + s.holes);
        if (s.compacted) expect(s.holes).toBe(0);
      });
      compactions += r.compactions;
      refused += r.refused;
    }
    expect(compactions).toBeGreaterThan(100);
    expect(refused).toBeGreaterThan(50);
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseSlotted({ ...base, ...o }).error;
    expect(e({ size: '50' })).toBe('The page size must be 100 to 16384 bytes.');
    expect(e({ header: '501' })).toBe('The header must be 0 bytes to half of the page.');
    expect(e({ slot: '0' })).toBe('A slot must have 1 to 16 bytes.');
    expect(e({ ops: ' ' })).toBe('Type what happens, such as i200 i300 d1 i150.');
    expect(e({ ops: 'i1 '.repeat(25) })).toBe('Use at most 24 operations.');
    expect(e({ ops: 'x4' })).toBe('“x4” is not an operation. Use i200 (insert 200 bytes), d2 (delete slot 2), u3:150 (update slot 3 to 150 bytes) or c (compact).');
    expect(e({ ops: 'i0' })).toBe('A record needs at least 1 byte.');
    expect(e({ ops: 'i10 d2' })).toBe('There is no slot 2 yet.');
    expect(e({ ops: 'i10 d1 u1:5' })).toBe('Slot 1 is empty: its record was deleted before.');
    expect(e({ ops: 'i10 '.repeat(15) })).toBe('Use at most 14 slots, so that the page can be drawn.');
  });
});
