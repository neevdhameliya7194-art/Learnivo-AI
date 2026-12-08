/**
 * RAID: usable capacity, storage efficiency, how many disk failures an array survives and the cost of
 * a small write for RAID 0, 1, 5, 6 and 10, plus the XOR parity of a stripe and the rebuilding of a
 * lost block. Deterministic, no AI.
 */

export type RaidLevel = '0' | '1' | '5' | '6' | '10';
export const RAID_LEVELS: { id: RaidLevel; label: string; minDisks: number; about: string }[] = [
  { id: '0', label: 'RAID 0', minDisks: 2, about: 'Striping: data is spread over all the disks with no redundancy.' },
  { id: '1', label: 'RAID 1', minDisks: 2, about: 'Mirroring: every disk holds a full copy of the data.' },
  { id: '5', label: 'RAID 5', minDisks: 3, about: 'Striping with one parity block per stripe, rotated across the disks.' },
  { id: '6', label: 'RAID 6', minDisks: 4, about: 'Striping with two independent parity blocks per stripe.' },
  { id: '10', label: 'RAID 10', minDisks: 4, about: 'Mirrored pairs, striped together (RAID 1+0).' },
];
export const RAID_LIMITS = { maxDisks: 64, maxSize: 1000000, maxBlocks: 8, maxBits: 16 } as const;

export interface RaidResult {
  level: RaidLevel;
  disks: number;
  size: number;
  raw: number;
  usable: number;
  /** Usable/raw, in percent. */
  efficiency: number;
  /** Disk failures the array is guaranteed to survive. */
  tolerates: number;
  /** The most failures it can survive if they fall in the luckiest places. */
  bestCase: number;
  /** Disk operations for one small (single-block) write. */
  writeOps: number;
  lines: { id: 'capacity' | 'efficiency' | 'faults' | 'write' | 'read'; text: string }[];
  /** Every level this number of disks allows, for comparison. */
  compare: { label: string; usable: string; efficiency: string; tolerates: string }[];
}

const num = (x: number) => String(Number(x.toFixed(2)));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function parseRaidInput(disksText: string, sizeText: string): { disks?: number; size?: number; error?: string } {
  const d = disksText.trim();
  if (!/^\d+$/.test(d) || Number(d) < 2) return { error: 'Type the number of disks as a whole number of at least 2, like 4.' };
  if (Number(d) > RAID_LIMITS.maxDisks) return { error: `Use at most ${RAID_LIMITS.maxDisks} disks.` };
  const s = sizeText.trim().replace(/,/g, '');
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(s) || Number(s) <= 0) return { error: 'Type the size of one disk as a positive number, like 500.' };
  if (Number(s) > RAID_LIMITS.maxSize) return { error: `Use a disk size of at most ${RAID_LIMITS.maxSize}.` };
  return { disks: Number(d), size: Number(s) };
}

/** Why this level cannot be built from this many disks, or null if it can. */
export function raidProblem(level: RaidLevel, disks: number): string | null {
  const info = RAID_LEVELS.find((l) => l.id === level)!;
  if (disks < info.minDisks) return `${info.label} needs at least ${info.minDisks} disks.`;
  if (level === '10' && disks % 2 !== 0) return 'RAID 10 is built from mirrored pairs, so it needs an even number of disks.';
  return null;
}

function figures(level: RaidLevel, n: number): { dataDisks: number; tolerates: number; bestCase: number; writeOps: number } {
  switch (level) {
    case '0':
      return { dataDisks: n, tolerates: 0, bestCase: 0, writeOps: 1 };
    case '1':
      return { dataDisks: 1, tolerates: n - 1, bestCase: n - 1, writeOps: n };
    case '5':
      return { dataDisks: n - 1, tolerates: 1, bestCase: 1, writeOps: 4 };
    case '6':
      return { dataDisks: n - 2, tolerates: 2, bestCase: 2, writeOps: 6 };
    case '10':
      return { dataDisks: n / 2, tolerates: 1, bestCase: n / 2, writeOps: 2 };
  }
}

export function solveRaid(level: RaidLevel, disks: number, size: number, unit = 'GB'): { result?: RaidResult; error?: string } {
  const problem = raidProblem(level, disks);
  if (problem) return { error: problem };
  const f = figures(level, disks);
  const raw = disks * size;
  const usable = f.dataDisks * size;
  const efficiency = (usable / raw) * 100;
  const n = disks;
  const capacity = {
    '0': `Usable capacity = n × size = ${n} × ${num(size)} = ${num(usable)} ${unit}`,
    '1': `Usable capacity = the size of one disk = ${num(usable)} ${unit}, because all ${n} disks hold the same data`,
    '5': `Usable capacity = (n − 1) × size = ${n - 1} × ${num(size)} = ${num(usable)} ${unit}: one disk's worth of space holds parity`,
    '6': `Usable capacity = (n − 2) × size = ${n - 2} × ${num(size)} = ${num(usable)} ${unit}: two disks' worth of space hold parity`,
    '10': `Usable capacity = (n/2) × size = ${n / 2} × ${num(size)} = ${num(usable)} ${unit}: half the disks are mirror copies`,
  }[level];
  const faults = {
    '0': 'It survives no disk failure: losing any one disk loses the whole array.',
    '1': `It survives ${plural(n - 1, 'disk failure')}: the data is safe while one copy remains.`,
    '5': 'It survives any 1 disk failure; a second failure before the rebuild finishes loses the array.',
    '6': 'It survives any 2 disk failures.',
    '10': `It is guaranteed to survive 1 disk failure, and survives up to ${n / 2} if no two failed disks are in the same mirrored pair.`,
  }[level];
  const write = {
    '0': 'A small write costs 1 disk operation: write the block.',
    '1': `A small write costs ${n} disk operations: write the block to each of the ${n} copies.`,
    '5': 'A small write costs 4 disk operations: read the old data and old parity, then write the new data and new parity.',
    '6': 'A small write costs 6 disk operations: read the old data and both old parities, then write the new data and both new parities.',
    '10': 'A small write costs 2 disk operations: write the block to both disks of its pair.',
  }[level];
  const read = {
    '0': `Reads and writes are spread over all ${n} disks, so large transfers are fast.`,
    '1': `Any of the ${n} copies can serve a read, so reads can be shared between the disks.`,
    '5': `Reads are spread over the disks; with a failed disk every read of its data needs the other ${n - 1} disks.`,
    '6': 'Reads are spread over the disks; writes are the slowest of these levels because two parities are kept.',
    '10': 'Reads can use either disk of a pair, and there is no parity to compute, so both reads and writes are fast.',
  }[level];
  return {
    result: {
      level,
      disks,
      size,
      raw,
      usable,
      efficiency,
      tolerates: f.tolerates,
      bestCase: f.bestCase,
      writeOps: f.writeOps,
      lines: [
        { id: 'capacity', text: capacity },
        { id: 'efficiency', text: `Storage efficiency = usable/raw = ${num(usable)}/${num(raw)} = ${num(efficiency)}%` },
        { id: 'faults', text: faults },
        { id: 'write', text: write },
        { id: 'read', text: read },
      ],
      compare: RAID_LEVELS.filter((l) => !raidProblem(l.id, disks)).map((l) => {
        const g = figures(l.id, disks);
        return { label: l.label, usable: `${num(g.dataDisks * size)} ${unit}`, efficiency: `${num((g.dataDisks / disks) * 100)}%`, tolerates: g.bestCase > g.tolerates ? `${g.tolerates} (up to ${g.bestCase})` : String(g.tolerates) };
      }),
    },
  };
}

export interface ParityResult {
  /** The blocks as typed, with the lost one (if any) marked null. */
  blocks: (string | null)[];
  /** Position of the lost block (0-based), or −1 when the parity of the stripe was asked for. */
  lost: number;
  /** The parity block, or the rebuilt block. */
  answer: string;
  /** One line per bit position, left to right. */
  columns: string[];
  line: string;
  /** The answer as a hexadecimal number, when the blocks are 4, 8, 12 or 16 bits long. */
  hex?: string;
}

/**
 * Blocks are binary strings of the same length (or hexadecimal with a 0x prefix), separated by spaces
 * or commas. One block may be written as ? to mark a lost block: the others (data and parity) rebuild it.
 */
export function parseBlocks(text: string): { blocks?: (string | null)[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least two blocks in binary, like 1011 0110 1100. Write ? for a lost block.' };
  if (parts.length > RAID_LIMITS.maxBlocks) return { error: `Use at most ${RAID_LIMITS.maxBlocks} blocks.` };
  const blocks: (string | null)[] = [];
  for (const p of parts) {
    if (p === '?') {
      blocks.push(null);
      continue;
    }
    const hex = /^0x([0-9a-fA-F]{1,4})$/.exec(p);
    if (hex) {
      blocks.push([...hex[1]!].map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0')).join(''));
      continue;
    }
    if (!/^[01]+$/.test(p)) return { error: `"${p}" is not a block. Use binary digits like 1011, hexadecimal like 0xB6, or ? for a lost block.` };
    if (p.length > RAID_LIMITS.maxBits) return { error: `Use blocks of at most ${RAID_LIMITS.maxBits} bits.` };
    blocks.push(p);
  }
  const lost = blocks.filter((b) => b === null).length;
  if (lost > 1) return { error: 'Single parity can rebuild only one lost block. Mark just one block with ?.' };
  const known = blocks.filter((b): b is string => b !== null);
  if (known.length < 2) return { error: 'Type at least two known blocks.' };
  if (known.some((b) => b.length !== known[0]!.length)) return { error: 'Every block must have the same number of bits.' };
  return { blocks };
}

export function xorParity(blocks: (string | null)[]): ParityResult {
  const known = blocks.filter((b): b is string => b !== null);
  const lost = blocks.indexOf(null);
  const width = known[0]!.length;
  let answer = '';
  const columns: string[] = [];
  for (let i = 0; i < width; i++) {
    const bits = known.map((b) => b[i]!);
    const ones = bits.filter((b) => b === '1').length;
    const bit = ones % 2 === 1 ? '1' : '0';
    answer += bit;
    columns.push(`Bit ${i + 1}: ${bits.join(' ⊕ ')} = ${bit} (${plural(ones, 'one')}, ${ones % 2 === 1 ? 'odd' : 'even'})`);
  }
  const hex = width % 4 === 0 ? '0x' + (answer.match(/.{4}/g) ?? []).map((g) => parseInt(g, 2).toString(16).toUpperCase()).join('') : undefined;
  return {
    blocks,
    lost,
    answer,
    columns,
    line: lost < 0 ? `Parity = ${known.join(' ⊕ ')} = ${answer}` : `Lost block ${lost + 1} = XOR of all the others = ${known.join(' ⊕ ')} = ${answer}`,
    hex,
  };
}
