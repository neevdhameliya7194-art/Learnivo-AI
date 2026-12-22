/**
 * How an SSD rewrites data: pages are written once, a rewrite goes to a new page and leaves the old
 * copy stale, and garbage collection copies the live pages of a block before erasing it. Follows
 * every write, and gives write amplification and the erases of each block. Deterministic, no AI.
 */

export const SSD_LIMITS = { minBlocks: 3, maxBlocks: 6, minPages: 2, maxPages: 6, maxWrites: 60 } as const;

export interface SsdInput {
  blocks: number;
  /** Pages in one block. */
  pages: number;
  /** Logical pages in the order the computer writes them. */
  writes: string[];
}

export interface SsdCell {
  state: 'free' | 'live' | 'stale';
  /** The logical page held, or '' when free. */
  name: string;
}

export interface SsdStep {
  kind: 'write' | 'collect';
  /** Pages of every block after the step. */
  cells: SsdCell[][];
  erases: number[];
  /** Block kept empty for the next collection. */
  spare: number;
  /** Pages programmed in this step, as [block, page]. */
  touched: [number, number][];
  note: string;
}

export interface SsdResult {
  input: SsdInput;
  logical: string[];
  steps: SsdStep[];
  host: number;
  copied: number;
  erases: number[];
  /** Pages programmed ÷ pages the computer wrote. */
  amplification: number;
  /** Spare space as a share of the data stored. */
  overProvision: number;
  /** Rewrites of a page that already existed. */
  rewrites: number;
  lines: string[];
  answer: string;
}

export const showSsd = (x: number): string => String(Number(x.toPrecision(4)));

export function parseSsd(f: { blocks: string; pages: string; writes: string }): { values?: SsdInput; error?: string } {
  const L = SSD_LIMITS;
  const whole = (s: string) => (/^\d{1,3}$/.test(s.trim()) ? Number(s) : NaN);
  const blocks = whole(f.blocks);
  const pages = whole(f.pages);
  if (!(blocks >= L.minBlocks && blocks <= L.maxBlocks)) return { error: `The number of blocks must be a whole number from ${L.minBlocks} to ${L.maxBlocks}.` };
  if (!(pages >= L.minPages && pages <= L.maxPages)) return { error: `Pages in a block must be a whole number from ${L.minPages} to ${L.maxPages}.` };
  const writes = f.writes.split(/[\s,]+/).filter(Boolean);
  if (!writes.length) return { error: 'Type the pages the computer writes, such as A B C A.' };
  if (writes.length > L.maxWrites) return { error: `Keep it to ${L.maxWrites} writes. You typed ${writes.length}.` };
  const bad = writes.find((w) => !/^[A-Za-z0-9]{1,2}$/.test(w));
  if (bad) return { error: `"${bad}" is not a page name. Use one or two letters or digits, such as A or P1.` };
  const names = new Set(writes).size;
  const room = (blocks - 1) * pages - 1;
  if (names > room) return { error: `You write ${names} different pages, but this SSD can hold ${room}: one block stays spare, and one more page must be free so that collecting always gains room.` };
  return { values: { blocks, pages, writes } };
}

export function solveSsd(input: SsdInput): SsdResult {
  const { blocks, pages, writes } = input;
  const cells: SsdCell[][] = Array.from({ length: blocks }, () => Array.from({ length: pages }, () => ({ state: 'free', name: '' }) as SsdCell));
  const erases = Array.from({ length: blocks }, () => 0);
  const where = new Map<string, [number, number]>();
  const steps: SsdStep[] = [];
  let spare = blocks - 1;
  let active = 0;
  let copied = 0;
  const B = (i: number) => `block ${i + 1}`;
  const freeAt = (b: number) => cells[b]!.findIndex((p) => p.state === 'free');
  const snap = (kind: SsdStep['kind'], touched: [number, number][], note: string) => steps.push({ kind, cells: cells.map((b) => b.map((p) => ({ ...p }))), erases: erases.slice(), spare, touched, note });
  const put = (name: string): [number, number] => {
    const p = freeAt(active);
    cells[active]![p] = { state: 'live', name };
    where.set(name, [active, p]);
    return [active, p];
  };
  let rewrites = 0;
  for (const [i, name] of writes.entries()) {
    const old = where.get(name);
    if (old) {
      cells[old[0]]![old[1]]!.state = 'stale';
      rewrites++;
    }
    const staleNote = old ? ` The old copy in ${B(old[0])} is now stale.` : '';
    if (freeAt(active) < 0) {
      // The next empty block that is not the spare, or else a collection.
      const next = cells.findIndex((b, k) => k !== spare && b.every((p) => p.state === 'free'));
      if (next >= 0) active = next;
      else {
        const stale = (k: number) => cells[k]!.filter((p) => p.state === 'stale').length;
        let victim = -1;
        for (let k = 0; k < blocks; k++) if (k !== spare && (victim < 0 || stale(k) > stale(victim) || (stale(k) === stale(victim) && erases[k]! < erases[victim]!))) victim = k;
        const live = cells[victim]!.filter((p) => p.state === 'live').map((p) => p.name);
        const gone = stale(victim);
        active = spare;
        const touched = live.map(put);
        cells[victim] = cells[victim]!.map(() => ({ state: 'free', name: '' }));
        erases[victim]!++;
        copied += live.length;
        const target = spare;
        spare = victim;
        snap('collect', touched, `No free page is left to write ${name}, so collect. ${B(victim)[0]!.toUpperCase()}${B(victim).slice(1)} has the most stale pages, ${gone}. ${live.length ? `Copy its live page${live.length === 1 ? '' : 's'} ${live.join(', ')} to ${B(target)}, then erase ${B(victim)}` : 'It has no live page to copy, so just erase it'}. ${B(victim)[0]!.toUpperCase()}${B(victim).slice(1)} is the new spare.`);
      }
    }
    const spot = put(name);
    snap('write', [spot], `Write ${i + 1}: ${name} goes to ${B(spot[0])}, page ${spot[1] + 1}.${staleNote}`);
  }
  const host = writes.length;
  const amplification = (host + copied) / host;
  const logical = [...new Set(writes)];
  const total = erases.reduce((a, b) => a + b, 0);
  const overProvision = (blocks * pages - logical.length) / logical.length;
  const s = showSsd;
  return {
    input,
    logical,
    steps,
    host,
    copied,
    erases,
    amplification,
    overProvision,
    rewrites,
    lines: [
      `Write amplification = (host writes + copies) / host writes = (${host} + ${copied})/${host} = ${s(amplification)}.`,
      `Erases: ${erases.map((e, i) => `block ${i + 1}: ${e}`).join(', ')}. Total ${total}.`,
      `Over-provisioning = (${blocks * pages} − ${logical.length})/${logical.length} = ${s(overProvision * 100)}%: ${blocks * pages} physical pages for ${logical.length} pages of data.`,
      rewrites ? `Without remapping, each of the ${rewrites} rewrites would have to erase a whole block to change one page: ${rewrites} erases instead of ${total}.` : 'Nothing is written twice here, so no page ever becomes stale.',
    ],
    answer: `The computer writes ${host} page${host === 1 ? '' : 's'}; the SSD copies ${copied} more and erases ${total} block${total === 1 ? '' : 's'}. Write amplification is ${s(amplification)}.`,
  };
}
