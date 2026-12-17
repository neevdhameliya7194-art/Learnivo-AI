/**
 * Multilevel (hierarchical) page tables. With a V-bit virtual address, pages of 2^d bytes and
 * page-table entries of 2^e bytes, one page holds 2^(d − e) entries, so each level of the table
 * can index b = d − e bits. The page number has p = V − d bits, which needs L = ⌈p ÷ b⌉ levels if
 * every table must fit in one page; the outermost level gets the p − (L − 1)b bits left over.
 * A TLB miss then costs L table reads and one data read. Sizes use KB = 1024 bytes.
 * Deterministic, no AI.
 */

export const PTLEVELS_LIMITS = { minBits: 8, maxBits: 64, minPage: 16, maxPage: 2 ** 30, maxPte: 64, maxTime: 1e6 } as const;

export interface PtLevelsInput {
  /** Virtual address width in bits. */
  vbits: number;
  /** Page size in bytes (a power of two). */
  page: number;
  /** Page-table entry size in bytes (a power of two). */
  pte: number;
  /** Virtual address to split, as a hex string without 0x (lower case). */
  addr: string;
  /** Memory access time, ns. */
  mem: number;
  /** TLB search time, ns. */
  tlb: number;
  /** TLB hit ratio, percent. */
  hit: number;
}

export interface PtField {
  /** 'Level 1' … 'Level L' or 'Offset'. */
  name: string;
  bits: number;
  /** Most significant bit position of the field (V − 1 for level 1). */
  hiBit: number;
  /** The field's value for the address, in decimal, as a string (it can exceed 2^53). */
  value: string;
  hex: string;
}

export interface PtLevelsResult {
  input: PtLevelsInput;
  offsetBits: number;
  vpnBits: number;
  entriesPerPage: number;
  bitsPerLevel: number;
  levels: number;
  outerBits: number;
  fields: PtField[];
  /** log2 of the size of a single-level page table in bytes. */
  singleExp: number;
  /** Bytes of the outermost table. */
  outerTable: number;
  /** Least page-table memory for a process that uses one page: outer table + one page per inner level. */
  minMemory: number;
  /** Memory accesses on a TLB miss. */
  missAccesses: number;
  eat: number;
  noTlb: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showPtLevels = s4;

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
/** 2^exp bytes in the largest binary unit that keeps a whole number: 2^22 → '4 MB'. */
export function ptBytesExp(exp: number): string {
  const u = Math.min(UNITS.length - 1, Math.floor(exp / 10));
  return `${2 ** (exp - 10 * u)} ${UNITS[u]}`;
}
/** A whole number of bytes in the largest binary unit that divides it exactly: 12288 → '12 KB'. */
export function ptBytes(n: number): string {
  let u = 0;
  while (u < UNITS.length - 1 && n >= 1024 && n % 1024 === 0) {
    n /= 1024;
    u++;
  }
  return `${n} ${UNITS[u]}`;
}

const log2i = (n: number) => {
  const k = Math.round(Math.log2(n));
  return 2 ** k === n ? k : null;
};

const MULT: Record<string, number> = { '': 1, b: 1, k: 1024, kb: 1024, kib: 1024, m: 2 ** 20, mb: 2 ** 20, mib: 2 ** 20, g: 2 ** 30, gb: 2 ** 30, gib: 2 ** 30 };

function parseBytes(text: string, name: string, lo: number, hi: number): { v?: number; error?: string } {
  const m = text.trim().replace(/\s+/g, '').toLowerCase().match(/^(\d+(?:\.\d+)?)([a-z]*)$/);
  if (!m) return { error: `${name}: enter a size such as 4096, 4K or 4 KB.` };
  const mult = MULT[m[2]!];
  if (mult === undefined) return { error: `${name}: use B, KB, MB or GB after the number.` };
  const v = Number(m[1]) * mult;
  if (!Number.isInteger(v) || log2i(v) === null) return { error: `${name} must be a power of two number of bytes, such as 4 KB.` };
  if (v < lo || v > hi) return { error: `${name} must be from ${ptBytes(lo)} to ${ptBytes(hi)}.` };
  return { v };
}

function parseNum(text: string, name: string, lo: number, hi: number, unit: string): { v?: number; error?: string } {
  const t = text.trim().replace('−', '-').replace(/%$/, '');
  if (t === '') return { error: `Enter the ${name}.` };
  const v = Number(t);
  if (!Number.isFinite(v)) return { error: `The ${name} must be a number.` };
  if (v < lo || v > hi) return { error: `The ${name} must be from ${s4(lo)} to ${s4(hi)}${unit}.` };
  return { v };
}

export function parsePtLevels(f: { vbits: string; page: string; pte: string; addr: string; mem: string; tlb: string; hit: string }): { values?: PtLevelsInput; error?: string } {
  const L = PTLEVELS_LIMITS;
  const vb = f.vbits.trim();
  if (!/^\d+$/.test(vb)) return { error: 'The virtual address width must be a whole number of bits, such as 32.' };
  const vbits = Number(vb);
  if (vbits < L.minBits || vbits > L.maxBits) return { error: `The virtual address width must be from ${L.minBits} to ${L.maxBits} bits.` };
  const page = parseBytes(f.page, 'Page size', L.minPage, L.maxPage);
  if (page.error) return { error: page.error };
  const pte = parseBytes(f.pte, 'Entry size', 1, L.maxPte);
  if (pte.error) return { error: pte.error };
  if (pte.v! >= page.v!) return { error: 'An entry must be smaller than a page, or a page cannot hold a table.' };
  const d = log2i(page.v!)!;
  if (d >= vbits) return { error: `A ${ptBytes(page.v!)} page needs ${d} offset bits, so the address must be wider than ${d} bits.` };
  const a = f.addr.trim().toLowerCase().replace(/^0x/, '').replace(/[\s_]/g, '');
  if (!/^[0-9a-f]+$/.test(a)) return { error: 'Enter the virtual address in hex, such as 0x12345678.' };
  if (BigInt(`0x${a}`) >= 1n << BigInt(vbits)) return { error: `The address 0x${a.toUpperCase()} does not fit in ${vbits} bits.` };
  const mem = parseNum(f.mem, 'memory access time', 0.001, L.maxTime, ' ns');
  if (mem.error) return { error: mem.error };
  const tlb = parseNum(f.tlb, 'TLB search time', 0, L.maxTime, ' ns');
  if (tlb.error) return { error: tlb.error };
  const hit = parseNum(f.hit, 'TLB hit ratio', 0, 100, '%');
  if (hit.error) return { error: hit.error };
  return { values: { vbits, page: page.v!, pte: pte.v!, addr: BigInt(`0x${a}`).toString(16), mem: mem.v!, tlb: tlb.v!, hit: hit.v! } };
}

export function solvePtLevels(input: PtLevelsInput): PtLevelsResult {
  const { vbits, page, pte, mem, tlb, hit } = input;
  const d = log2i(page)!;
  const e = log2i(pte)!;
  const p = vbits - d;
  const b = d - e;
  const levels = Math.max(1, Math.ceil(p / b));
  const outerBits = p - (levels - 1) * b;
  const addr = BigInt(`0x${input.addr}`);
  const fields: PtField[] = [];
  let hiBit = vbits - 1;
  const take = (name: string, bits: number) => {
    const v = (addr >> BigInt(hiBit - bits + 1)) & ((1n << BigInt(bits)) - 1n);
    fields.push({ name, bits, hiBit, value: v.toString(), hex: `0x${v.toString(16).toUpperCase()}` });
    hiBit -= bits;
  };
  for (let k = 1; k <= levels; k++) take(`Level ${k}`, k === 1 ? outerBits : b);
  take('Offset', d);
  const singleExp = p + e;
  const outerTable = 2 ** (outerBits + e);
  const minMemory = outerTable + (levels - 1) * page;
  const missAccesses = levels + 1;
  const h = hit / 100;
  const eat = h * (tlb + mem) + (1 - h) * (tlb + missAccesses * mem);
  const noTlb = missAccesses * mem;
  const split = fields.map((x) => x.bits).join(' + ');
  const lines = [
    `Offset = log₂(${ptBytes(page)}) = ${d} bits; page number = ${vbits} − ${d} = ${p} bits`,
    `Entries per page = ${ptBytes(page)} ÷ ${pte} B = ${2 ** b} = 2^${b}, so each level indexes ${b} bits`,
    levels === 1
      ? `Levels = ⌈${p} ÷ ${b}⌉ = 1: the whole table fits in one page`
      : `Levels = ⌈${p} ÷ ${b}⌉ = ${levels}; the outer level gets ${p} − ${levels - 1}×${b} = ${outerBits} bits`,
    `Address split (bits, most significant first): ${split} = ${vbits}`,
    `A single-level table would need 2^${p} entries × ${pte} B = ${ptBytesExp(singleExp)}`,
    levels === 1
      ? `The one table takes 2^${outerBits} × ${pte} B = ${ptBytes(outerTable)}`
      : `Least table memory (one page in use): outer ${ptBytes(outerTable)} + ${levels - 1} × ${ptBytes(page)} = ${ptBytes(minMemory)}`,
    `0x${input.addr.toUpperCase()} → ${fields.map((x) => `${x.name === 'Offset' ? 'offset' : `${x.name.toLowerCase()} index`} ${x.value} (${x.hex})`).join(', ')}`,
    `TLB miss: ${levels} table read${levels === 1 ? '' : 's'} + 1 data read = ${missAccesses} memory accesses`,
    `EAT = ${s4(h)}×(${s4(tlb)} + ${s4(mem)}) + ${s4(1 - h)}×(${s4(tlb)} + ${missAccesses}×${s4(mem)}) = ${s4(eat)} ns (no TLB: ${s4(noTlb)} ns)`,
  ];
  const answer = `${levels} level${levels === 1 ? '' : 's'}: ${split} bits. A TLB miss costs ${missAccesses} memory accesses, so EAT = ${s4(eat)} ns.`;
  return { input, offsetBits: d, vpnBits: p, entriesPerPage: 2 ** b, bitsPerLevel: b, levels, outerBits, fields, singleExp, outerTable, minMemory, missAccesses, eat, noTlb, lines, answer };
}
