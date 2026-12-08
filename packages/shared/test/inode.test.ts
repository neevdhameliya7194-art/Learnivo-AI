import { describe, expect, it } from 'vitest';
import { fileBlocks, inodeMaxFile, showBytes, type FileBlocksResult, type InodeInput, type InodeResult } from '../src/inode';

const unix: InodeInput = { block: 4096, pointer: 4, direct: 12, single: 1, double: 1, triple: 1 };

describe('inode numericals', () => {
  it('the classic layout: 12 direct, single, double and triple with 4 KB blocks and 4-byte pointers', () => {
    const r = inodeMaxFile(unix) as InodeResult;
    expect(r.perBlock).toBe(1024);
    expect(r.levels.map((l) => l.blocks)).toEqual([12, 1024, 1024 ** 2, 1024 ** 3]);
    expect(r.totalBlocks).toBe(12 + 1024 + 1024 ** 2 + 1024 ** 3);
    expect(r.answer).toBe('Largest file ≈ 4.004 TB');
    expect(r.steps[0]).toBe('Pointers in one block = block size ÷ pointer size = 4096 ÷ 4 = 1024.');
    expect(r.notes).toEqual(['Almost all of it comes from the triple indirect pointer, so a quick estimate is 1024³ × 4096 bytes.']);
    // A 2-byte pointer can name only 65,536 blocks, far fewer than the inode could reach.
    const narrow = inodeMaxFile({ ...unix, pointer: 2, triple: 0 }) as InodeResult;
    expect(narrow.notes.join(' ')).toContain('can name only 2^16 blocks (256 MB of disk)');
  });
  it('a GATE-style question: 1 KB blocks, 4-byte pointers, 10 direct, 1 single, 1 double', () => {
    const r = inodeMaxFile({ block: 1024, pointer: 4, direct: 10, single: 1, double: 1, triple: 0 }) as InodeResult;
    expect(r.totalBlocks).toBe(10 + 256 + 65536);
    expect(r.maxBytes).toBe(65802 * 1024);
    expect(r.answer).toBe('Largest file ≈ 64.26 MB');
  });
  it('blocks used by a file, with index blocks and disk reads', () => {
    const small = fileBlocks(unix, 40_000) as FileBlocksResult;
    expect([small.dataBlocks, small.indexBlocks, small.deepest, small.accesses]).toEqual([10, 0, 'Direct', 1]);
    const mid = fileBlocks(unix, 100 * 4096) as FileBlocksResult;
    expect([mid.dataBlocks, mid.indexBlocks, mid.deepest, mid.accesses]).toEqual([100, 1, 'Single indirect', 2]);
    // 12 direct + 1024 single + 2000 through the double: 1 top block + 2 second-level blocks.
    const big = fileBlocks(unix, (12 + 1024 + 2000) * 4096) as FileBlocksResult;
    expect([big.dataBlocks, big.indexBlocks, big.deepest, big.accesses]).toEqual([3036, 1 + 3, 'Double indirect', 3]);
    expect(fileBlocks(unix, 1) as FileBlocksResult).toMatchObject({ dataBlocks: 1, indexBlocks: 0 });
  });
  it('more blocks never need fewer index blocks, and the largest file fits exactly', () => {
    const x: InodeInput = { block: 256, pointer: 4, direct: 4, single: 1, double: 1, triple: 1 };
    const max = inodeMaxFile(x) as InodeResult;
    let last = 0;
    for (let blocks = 1; blocks <= max.totalBlocks; blocks += 97) {
      const r = fileBlocks(x, blocks * 256) as FileBlocksResult;
      expect(r.dataBlocks).toBe(blocks);
      expect(r.indexBlocks).toBeGreaterThanOrEqual(last);
      last = r.indexBlocks;
    }
    const full = fileBlocks(x, max.maxBytes) as FileBlocksResult;
    expect(full.indexBlocks).toBe(1 + (1 + 64) + (1 + 64 + 64 * 64));
    expect(fileBlocks(x, max.maxBytes + 1)).toHaveProperty('error');
  });
  it('sizes are written in binary units, and mistakes are explained', () => {
    expect([showBytes(512), showBytes(4096), showBytes(1536), showBytes(2 ** 30), showBytes(3 * 2 ** 40)]).toEqual(['512 bytes', '4 KB', '1.5 KB', '1 GB', '3 TB']);
    expect(inodeMaxFile({ ...unix, block: 10 })).toHaveProperty('error');
    expect(inodeMaxFile({ ...unix, pointer: 0 })).toHaveProperty('error');
    expect(inodeMaxFile({ ...unix, direct: 0, single: 0, double: 0, triple: 0 })).toEqual({ error: 'The inode needs at least one pointer.' });
    expect(inodeMaxFile({ ...unix, triple: 9 })).toHaveProperty('error');
    expect(fileBlocks(unix, 0)).toHaveProperty('error');
  });
});
