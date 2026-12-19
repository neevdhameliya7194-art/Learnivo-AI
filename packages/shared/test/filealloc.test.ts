import { describe, expect, it } from 'vitest';
import { parseFileAlloc, solveFileAlloc, type FileAllocMethod } from '../src/filealloc';

const run = (...a: Parameters<typeof parseFileAlloc>) => {
  const p = parseFileAlloc(...a);
  if (!p.values) throw new Error(p.error);
  return solveFileAlloc(p.values);
};
const DISK = ['20', '2 3 7 10-12 16', 'A:3 B:5 C:2 D:3', 'B 4'] as const;

describe('File allocation methods', () => {
  it('contiguous: first fit and external fragmentation', () => {
    const r = run('contiguous', ...DISK);
    expect(r.placed.map((p) => p.entry)).toEqual(['start 4, length 3', '—', 'start 0, length 2', 'start 13, length 3']);
    expect(r.placed[1]!.note).toBe('B needs 5 blocks in a row. 10 blocks are free but the largest hole has 3: external fragmentation, so B cannot be stored.');
    expect(r.answer).toBe('Contiguous allocation: 3 of 4 files stored; 5 blocks free, largest hole 3. File B was not stored, so block 4 cannot be read.');
    expect(run('contiguous', '20', '2 3 7 10-12 16', 'A:3 B:5 C:2 D:3', 'D 2').answer).toBe('Contiguous allocation: 3 of 4 files stored; 5 blocks free, largest hole 3. Reading block 2 of D takes 1 disk read: block 13 + 1 = 14 is read directly.');
  });

  it('linked: lowest free blocks chained, k reads for block k', () => {
    const r = run('linked', ...DISK);
    expect(r.placed[1]!.note).toBe('B: the 5 lowest free blocks, chained 5 → 6 → 8 → 9 → 13 → nil. Each block keeps a pointer to the next.');
    expect(r.answer).toBe('Linked allocation: 4 of 4 files stored; 0 blocks free, largest hole 0. Reading block 4 of B takes 4 disk reads: the chain is followed 5 → 6 → 8 → 9.');
    expect(run('linked', '20', '', 'A:3', 'A 1').answer).toBe('Linked allocation: 1 of 1 file stored; 17 blocks free, largest hole 17. Reading block 1 of A takes 1 disk read: the first block 0 is read directly.');
  });

  it('indexed: an index block per file, two reads for any block', () => {
    const r = run('indexed', ...DISK);
    expect(r.placed.map((p) => p.entry)).toEqual(['index block 0', 'index block 6', 'index block 17', '—']);
    expect(r.placed[3]!.note).toBe('D needs 3 data blocks plus an index block, 4 in all, but no block is free, so it cannot be stored.');
    expect(r.answer).toBe('Indexed allocation: 3 of 4 files stored; 0 blocks free, largest hole 0. Reading block 4 of B takes 2 disk reads: index block 6 is read, then data block 14.');
    expect(r.maps.at(-1)![6]).toBe('B*');
  });

  it('keeps every allocation consistent on random disks', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 150; t++) {
      const n = 8 + Math.floor(rnd() * 40);
      const used = Array.from({ length: n }, (_, i) => i).filter(() => rnd() < 0.3);
      const files = Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => `F${i}:${1 + Math.floor(rnd() * 8)}`);
      const method = (['contiguous', 'linked', 'indexed'] as FileAllocMethod[])[t % 3]!;
      const r = run(method, String(n), used.join(' '), files.join(' '), '');
      const taken = new Set(used);
      let free = n - used.length;
      for (const p of r.placed) {
        const own = p.index === null ? p.data : [p.index, ...p.data];
        if (!p.ok) {
          // A file fails only when it really does not fit.
          const map = r.maps[r.placed.indexOf(p)]!;
          const freeNow = map.filter((o) => o === '').length;
          if (method === 'linked') expect(freeNow).toBeLessThan(p.size);
          if (method === 'indexed') expect(freeNow).toBeLessThan(p.size + 1);
          if (method === 'contiguous') expect(map.some((_, s) => s + p.size <= n && map.slice(s, s + p.size).every((o) => o === ''))).toBe(false);
          continue;
        }
        expect(p.data.length).toBe(p.size);
        for (const b of own) {
          expect(taken.has(b)).toBe(false);
          taken.add(b);
        }
        free -= own.length;
        if (method === 'contiguous') p.data.forEach((b, i) => expect(b).toBe(p.data[0]! + i));
      }
      expect(r.freeLeft).toBe(free);
      // Contiguous first fit against a direct scan of the starting map.
      if (method === 'contiguous') {
        const map = r.maps[0]!.map((o) => o !== '');
        for (const p of r.placed) {
          let start = -1;
          for (let s = 0; s + p.size <= n && start < 0; s++) if (map.slice(s, s + p.size).every((x) => !x)) start = s;
          expect(p.ok).toBe(start >= 0);
          if (start >= 0) {
            expect(p.data[0]).toBe(start);
            for (const b of p.data) map[b] = true;
          }
        }
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseFileAlloc('linked', '4', '', 'A:1', '').error).toBe('The disk has 8 to 64 blocks (a whole number).');
    expect(parseFileAlloc('linked', '20', 'x', 'A:1', '').error).toBe('"x" is not a block number or a range such as 3-6.');
    expect(parseFileAlloc('linked', '20', '6-3', 'A:1', '').error).toBe('The range 6-3 runs backwards; write the smaller block first.');
    expect(parseFileAlloc('linked', '20', '25', 'A:1', '').error).toBe('Block 25 is not on the disk; blocks are numbered 0 to 19.');
    expect(parseFileAlloc('linked', '20', '', '', '').error).toBe('List the files as name:size in blocks, such as A:3 B:5.');
    expect(parseFileAlloc('linked', '20', '', 'A:1 B:1 C:1 D:1 E:1 F:1 G:1 H:1 I:1', '').error).toBe('Use at most 8 files.');
    expect(parseFileAlloc('linked', '20', '', 'A3', '').error).toBe('"A3" is not name:size. Write each file like A:3.');
    expect(parseFileAlloc('linked', '20', '', '9A:3', '').error).toBe('"9A" is not a file name. Use a letter followed by up to 5 letters or digits.');
    expect(parseFileAlloc('linked', '20', '', 'A:0', '').error).toBe('File A must be 1 to 32 blocks long.');
    expect(parseFileAlloc('linked', '20', '', 'A:1 a:2', '').error).toBe('File a is listed twice.');
    expect(parseFileAlloc('linked', '20', '', 'A:2', 'A').error).toBe('Write the block to read as a file name and a block number, such as B 4.');
    expect(parseFileAlloc('linked', '20', '', 'A:2', 'Z 1').error).toBe('There is no file Z in the list.');
    expect(parseFileAlloc('linked', '20', '', 'A:2', 'A 3').error).toBe('File A has blocks 1 to 2; block 3 is not in it.');
  });
});
