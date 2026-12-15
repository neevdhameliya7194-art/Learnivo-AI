import { describe, expect, it } from 'vitest';
import { mesiStateName, parseMesi, solveMesi, type MesiInput } from '../src/mesi';

const run = (...a: Parameters<typeof parseMesi>) => {
  const p = parseMesi(...a);
  if (!p.values) throw new Error(p.error);
  return solveMesi(p.values);
};

describe('MESI and MSI cache coherence', () => {
  it('traces the textbook read-then-write example under MESI', () => {
    const r = run('mesi', '3', 'R1 W1 R2 R3 W3 R1');
    expect(r.rows.map((x) => x.after.join(''))).toEqual(['EII', 'MII', 'SSI', 'SSS', 'IIM', 'SIS']);
    expect(r.rows.map((x) => x.bus)).toEqual(['BusRd', null, 'BusRd', 'BusRd', 'BusUpgr', 'BusRd']);
    expect(r.rows.map((x) => x.memVersion)).toEqual([0, 0, 1, 1, 1, 2]);
    expect(r.rows[1]!.note).toBe('P1 writes: hit in E, so it moves to M without using the bus (now v1).');
    expect(r.rows[2]!.note).toBe('P2 reads: miss (I). BusRd; P1 has it in M, so it flushes v1 to memory and moves to S; P2 loads it in S.');
    expect(r.rows[4]!.note).toBe('P3 writes: hit in S, but other caches may share it, so it sends BusUpgr; P1 and P2 drop to I and P3 moves to M (now v2).');
    expect([r.hits, r.misses, r.busRd, r.busUpgr, r.busTotal, r.writeBacks, r.invalidations, r.otherBusTotal]).toEqual([2, 4, 4, 1, 5, 2, 2, 6]);
    expect(r.answer).toBe('6 accesses with MESI: 2 hits, 4 misses, 5 bus transactions, 2 write-backs and 2 copies invalidated. Final: P1 S, P2 I, P3 S.');
  });

  it('needs an extra BusUpgr in MSI when a lone reader then writes', () => {
    const r = run('msi', '3', 'R1 W1 R2 R3 W3 R1');
    expect(r.rows[0]!.after.join('')).toBe('SII');
    expect(r.rows[0]!.note).toBe('P1 reads: miss (I). BusRd; no other cache has the block, so memory supplies it; P1 loads it in S (MSI has no E state).');
    expect(r.rows[1]!.bus).toBe('BusUpgr');
    expect(r.rows[1]!.note).toBe('P1 writes: hit in S, but other caches may share it, so it sends BusUpgr; there is no other copy to invalidate and P1 moves to M (now v1).');
    expect([r.busTotal, r.otherBusTotal]).toEqual([6, 5]);
  });

  it('ping-pongs a block between two writers with BusRdX and flushes', () => {
    const r = run('mesi', '2', 'W1 W2 W1 W2 R1 R2');
    expect(r.rows.map((x) => x.after.join(''))).toEqual(['MI', 'IM', 'MI', 'IM', 'SS', 'SS']);
    expect(r.rows[1]!.note).toBe('P2 writes: miss (I). BusRdX; P1 flushes v1 to memory first; P1 drops to I; P2 loads it in M (now v2).');
    expect(r.rows[0]!.note).toBe('P1 writes: miss (I). BusRdX; no other cache has the block; P1 loads it in M (now v1).');
    expect([r.busRdX, r.busRd, r.writeBacks, r.invalidations, r.hits]).toEqual([4, 1, 4, 3, 1]);
    expect(r.rows[5]!.note).toBe('P2 reads: hit in S, so there is no bus traffic.');
  });

  it('moves an E copy to S when another processor reads', () => {
    const r = run('mesi', '2', 'R1 R2 R1');
    expect(r.rows[1]!.note).toBe('P2 reads: miss (I). BusRd; P1 moves from E to S; memory supplies it; P2 loads it in S.');
    expect(r.rows.map((x) => x.after.join(''))).toEqual(['EI', 'SS', 'SS']);
    expect(r.answer).toBe('3 accesses with MESI: 1 hit, 2 misses, 2 bus transactions, 0 write-backs and 0 copies invalidated. Final: P1 S, P2 S.');
    expect(solveMesi({ protocol: 'mesi', cores: 2, ops: [{ kind: 'R', p: 1 }] }).answer).toBe('1 access with MESI: 0 hits, 1 miss, 1 bus transaction, 0 write-backs and 0 copies invalidated. Final: P1 E, P2 I.');
  });

  it('keeps every valid copy coherent and never lets MESI use more bus transactions than MSI (random traces)', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const cores = 2 + Math.floor(rnd() * 3);
      const ops = Array.from({ length: 1 + Math.floor(rnd() * 16) }, () => ({ kind: (rnd() < 0.5 ? 'R' : 'W') as 'R' | 'W', p: 1 + Math.floor(rnd() * cores) }));
      const input: MesiInput = { protocol: 'mesi', cores, ops };
      const a = solveMesi(input);
      const b = solveMesi({ ...input, protocol: 'msi' });
      expect(a.busTotal).toBeLessThanOrEqual(b.busTotal);
      expect(a.otherBusTotal).toBe(b.busTotal);
      let latest = 0;
      for (const row of a.rows) {
        if (row.op.kind === 'W') latest += 1;
        const owners = row.after.filter((s) => s === 'M' || s === 'E').length;
        expect(owners).toBeLessThanOrEqual(1);
        if (owners === 1) expect(row.after.filter((s) => s !== 'I').length).toBe(1);
        row.after.forEach((s, j) => {
          if (s === 'I') expect(row.versions[j]).toBeNull();
          else expect(row.versions[j]).toBe(latest);
        });
        // Memory is stale only while some cache holds the block in M.
        if (!row.after.includes('M')) expect(row.memVersion).toBe(latest);
        expect(row.after[row.op.p - 1]).not.toBe('I');
      }
      expect(a.busTotal).toBe(a.misses + a.busUpgr);
      expect(b.rows.every((row) => !row.after.includes('E'))).toBe(true);
    }
  });

  it('names states and rejects bad input with friendly messages', () => {
    expect(mesiStateName('E')).toBe('Exclusive');
    expect(parseMesi('moesi', '2', 'R1').error).toBe('Choose MSI or MESI.');
    expect(parseMesi('mesi', '5', 'R1').error).toBe('The number of processors must be a whole number from 2 to 4.');
    expect(parseMesi('mesi', '1', 'R1').error).toBe('The number of processors must be a whole number from 2 to 4.');
    expect(parseMesi('mesi', 'two', 'R1').error).toBe('The number of processors must be a whole number from 2 to 4.');
    expect(parseMesi('mesi', '2', '  ').error).toBe('Type at least one access, such as R1 or W2.');
    expect(parseMesi('mesi', '2', 'R1 X2').error).toBe('"X2" is not an access: use R or W followed by a processor number, such as R1 or W2.');
    expect(parseMesi('mesi', '2', 'R1 W3').error).toBe('"W3" names processor 3, but there are only processors 1 to 2.');
    expect(parseMesi('mesi', '2', 'R0').error).toBe('"R0" names processor 0, but there are only processors 1 to 2.');
    expect(parseMesi('mesi', '2', Array(17).fill('R1').join(' ')).error).toBe('Use at most 16 accesses.');
    expect(parseMesi(' MSI ', '2', 'r1, w2; R1').values).toEqual({ protocol: 'msi', cores: 2, ops: [{ kind: 'R', p: 1 }, { kind: 'W', p: 2 }, { kind: 'R', p: 1 }] });
  });
});
