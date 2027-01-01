/**
 * File allocation methods on a small disk of numbered blocks:
 *   contiguous: each file takes one run of free blocks (first fit); a file fails when no hole is
 *               long enough, even if enough blocks are free in total (external fragmentation)
 *   linked:     any free blocks, lowest number first; each block holds a pointer to the next
 *   indexed:    one free block becomes the index block listing the data blocks, then the data blocks
 * Files are placed in the order given, one per step. Reading block k of a file costs (index not
 * cached, nothing else in memory): contiguous 1 read, linked k reads (follow the chain), indexed
 * 2 reads (index block, then the data block). Blocks are numbered from 0. Deterministic, no AI.
 */

export const FILEALLOC_LIMITS = { minBlocks: 8, maxBlocks: 64, maxFiles: 8, maxSize: 32 } as const;

export type FileAllocMethod = 'contiguous' | 'linked' | 'indexed';

export interface FileAllocFile {
  name: string;
  size: number;
}

export interface FileAllocInput {
  method: FileAllocMethod;
  blocks: number;
  /** Blocks already in use before the files arrive. */
  used: number[];
  files: FileAllocFile[];
  /** Which block of which file to read (1-based block number in the file). */
  query: { name: string; k: number } | null;
}

export interface FileAllocPlaced {
  name: string;
  size: number;
  ok: boolean;
  /** Data blocks in file order. */
  data: number[];
  /** Index block (indexed only). */
  index: number | null;
  /** Directory entry as shown. */
  entry: string;
  note: string;
}

export interface FileAllocResult {
  input: FileAllocInput;
  placed: FileAllocPlaced[];
  /** Owner of each block after each step: '' free, '#' used before, otherwise the file name (index blocks as name + '*'). */
  maps: string[][];
  freeLeft: number;
  largestHole: number;
  /** The blocks read for the query, in order, and how many. */
  queryPath: number[];
  answer: string;
}

const NAME = /^[A-Za-z][A-Za-z0-9]{0,5}$/;

function readBlocks(text: string, n: number): { v?: number[]; error?: string } {
  const out = new Set<number>();
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) return { error: `"${part}" is not a block number or a range such as 3-6.` };
    const a = Number(m[1]);
    const b = m[2] === undefined ? a : Number(m[2]);
    if (b < a) return { error: `The range ${part} runs backwards; write the smaller block first.` };
    if (b >= n) return { error: `Block ${b} is not on the disk; blocks are numbered 0 to ${n - 1}.` };
    for (let i = a; i <= b; i++) out.add(i);
  }
  return { v: [...out].sort((x, y) => x - y) };
}

export function parseFileAlloc(method: FileAllocMethod, blocksText: string, usedText: string, filesText: string, queryText: string): { values?: FileAllocInput; error?: string } {
  const L = FILEALLOC_LIMITS;
  const blocks = Number(blocksText.trim());
  if (!blocksText.trim() || !Number.isInteger(blocks) || blocks < L.minBlocks || blocks > L.maxBlocks) return { error: `The disk has ${L.minBlocks} to ${L.maxBlocks} blocks (a whole number).` };
  const used = readBlocks(usedText, blocks);
  if (used.error) return { error: used.error };
  const parts = filesText.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'List the files as name:size in blocks, such as A:3 B:5.' };
  if (parts.length > L.maxFiles) return { error: `Use at most ${L.maxFiles} files.` };
  const files: FileAllocFile[] = [];
  for (const p of parts) {
    const m = /^([^:=]+)[:=](\d+)$/.exec(p);
    if (!m) return { error: `"${p}" is not name:size. Write each file like A:3.` };
    if (!NAME.test(m[1]!)) return { error: `"${m[1]}" is not a file name. Use a letter followed by up to 5 letters or digits.` };
    const size = Number(m[2]);
    if (size < 1 || size > L.maxSize) return { error: `File ${m[1]} must be 1 to ${L.maxSize} blocks long.` };
    if (files.some((f) => f.name.toUpperCase() === m[1]!.toUpperCase())) return { error: `File ${m[1]} is listed twice.` };
    files.push({ name: m[1]!.toUpperCase(), size });
  }
  let query: FileAllocInput['query'] = null;
  const q = queryText.trim();
  if (q) {
    const m = /^([A-Za-z][A-Za-z0-9]*)\s*[ :,]\s*(\d+)$/.exec(q);
    if (!m) return { error: 'Write the block to read as a file name and a block number, such as B 4.' };
    const f = files.find((x) => x.name === m[1]!.toUpperCase());
    if (!f) return { error: `There is no file ${m[1]!.toUpperCase()} in the list.` };
    const k = Number(m[2]);
    if (k < 1 || k > f.size) return { error: `File ${f.name} has blocks 1 to ${f.size}; block ${k} is not in it.` };
    query = { name: f.name, k };
  }
  return { values: { method, blocks, used: used.v!, files, query } };
}

/** Runs of free blocks as [start, length]. */
function holes(map: string[]): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  while (i < map.length) {
    if (map[i] !== '') {
      i++;
      continue;
    }
    const s = i;
    while (i < map.length && map[i] === '') i++;
    out.push([s, i - s]);
  }
  return out;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const freeText = (n: number) => (n === 0 ? 'no block is free' : `only ${n} ${n === 1 ? 'is' : 'are'} free`);

export function solveFileAlloc(input: FileAllocInput): FileAllocResult {
  const { method, blocks, used, files, query } = input;
  const map: string[] = Array.from({ length: blocks }, (_, i) => (used.includes(i) ? '#' : ''));
  const maps: string[][] = [[...map]];
  const placed: FileAllocPlaced[] = [];
  for (const f of files) {
    const free = map.flatMap((o, i) => (o === '' ? [i] : []));
    let p: FileAllocPlaced;
    if (method === 'contiguous') {
      const hs = holes(map);
      const h = hs.find(([, len]) => len >= f.size);
      if (!h) {
        const big = Math.max(0, ...hs.map(([, len]) => len));
        p = {
          name: f.name,
          size: f.size,
          ok: false,
          data: [],
          index: null,
          entry: '—',
          note:
            free.length >= f.size
              ? `${f.name} needs ${plural(f.size, 'block')} in a row. ${plural(free.length, 'block')} are free but the largest hole has ${big}: external fragmentation, so ${f.name} cannot be stored.`
              : `${f.name} needs ${plural(f.size, 'block')} but ${freeText(free.length)}, so it cannot be stored.`,
        };
      } else {
        const data = Array.from({ length: f.size }, (_, i) => h[0] + i);
        for (const b of data) map[b] = f.name;
        p = { name: f.name, size: f.size, ok: true, data, index: null, entry: `start ${h[0]}, length ${f.size}`, note: `${f.name}: the first hole that fits starts at block ${h[0]} (${h[1]} free there); ${f.name} takes blocks ${data[0]}–${data.at(-1)}.` };
      }
    } else if (method === 'linked') {
      if (free.length < f.size) {
        p = { name: f.name, size: f.size, ok: false, data: [], index: null, entry: '—', note: `${f.name} needs ${plural(f.size, 'block')} but ${freeText(free.length)}, so it cannot be stored.` };
      } else {
        const data = free.slice(0, f.size);
        for (const b of data) map[b] = f.name;
        p = { name: f.name, size: f.size, ok: true, data, index: null, entry: `start ${data[0]}, end ${data.at(-1)}`, note: `${f.name}: the ${f.size === 1 ? 'lowest free block' : `${f.size} lowest free blocks`}, chained ${data.join(' → ')} → nil. Each block keeps a pointer to the next.` };
      }
    } else {
      if (free.length < f.size + 1) {
        p = { name: f.name, size: f.size, ok: false, data: [], index: null, entry: '—', note: `${f.name} needs ${plural(f.size, 'data block')} plus an index block, ${f.size + 1} in all, but ${freeText(free.length)}, so it cannot be stored.` };
      } else {
        const index = free[0]!;
        const data = free.slice(1, f.size + 1);
        map[index] = `${f.name}*`;
        for (const b of data) map[b] = f.name;
        p = { name: f.name, size: f.size, ok: true, data, index, entry: `index block ${index}`, note: `${f.name}: index block ${index} lists the data blocks ${data.join(', ')}.` };
      }
    }
    placed.push(p);
    maps.push([...map]);
  }
  const hs = holes(map);
  const freeLeft = hs.reduce((s, [, l]) => s + l, 0);
  const largestHole = Math.max(0, ...hs.map(([, l]) => l));
  let queryPath: number[] = [];
  let qText = '';
  if (query) {
    const f = placed.find((x) => x.name === query.name)!;
    if (!f.ok) qText = ` File ${f.name} was not stored, so block ${query.k} cannot be read.`;
    else {
      const k = query.k;
      queryPath = method === 'contiguous' ? [f.data[k - 1]!] : method === 'linked' ? f.data.slice(0, k) : [f.index!, f.data[k - 1]!];
      const how =
        method === 'contiguous'
          ? `block ${f.data[0]} + ${k - 1} = ${f.data[k - 1]} is read directly`
          : method === 'linked'
            ? k === 1
              ? `the first block ${f.data[0]} is read directly`
              : `the chain is followed ${queryPath.join(' → ')}`
            : `index block ${f.index} is read, then data block ${f.data[k - 1]}`;
      qText = ` Reading block ${k} of ${f.name} takes ${plural(queryPath.length, 'disk read')}: ${how}.`;
    }
  }
  const ok = placed.filter((p) => p.ok).length;
  const label = method === 'contiguous' ? 'Contiguous' : method === 'linked' ? 'Linked' : 'Indexed';
  const answer = `${label} allocation: ${ok} of ${plural(files.length, 'file')} stored; ${plural(freeLeft, 'block')} free, largest hole ${largestHole}.${qText}`;
  return { input, placed, maps, freeLeft, largestHole, queryPath, answer };
}
