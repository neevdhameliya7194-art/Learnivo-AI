/**
 * Inverted page table against one page table per process. A conventional table has one entry per
 * virtual page of each process; an inverted table has one entry per physical frame, shared by all
 * processes, holding which (process, page) owns that frame. This lab sizes both from the address
 * widths, page size, number of processes and the bits in an entry. Deterministic, no AI.
 */

export const INVPT_LIMITS = { minVirtual: 12, maxVirtual: 64, minPhysical: 12, maxPhysical: 52, maxPageKb: 4096, maxProcesses: 100000, maxPidBits: 32, maxControl: 16 } as const;

export interface InvPtInput {
  virtualBits: number;
  physicalBits: number;
  pageKb: number;
  processes: number;
  pidBits: number;
  controlBits: number;
}

export interface InvPtResult {
  input: InvPtInput;
  offsetBits: number;
  vpnBits: number;
  frameBits: number;
  /** Entries in one conventional table (2^vpnBits) and in the inverted table (2^frameBits). */
  pages: number;
  frames: number;
  convEntryBits: number;
  convEntryBytes: number;
  invEntryBits: number;
  invEntryBytes: number;
  /** Bytes. */
  convPerProcess: number;
  convTotal: number;
  invTotal: number;
  /** convTotal / invTotal. */
  ratio: number;
  steps: string[];
  answer: string;
}

const sig4 = (v: number) => String(Number(v.toPrecision(4)));
/** A ratio to 4 significant figures; from a million up, as a power of ten. */
const times = (v: number) => {
  if (v < 1e6) return sig4(v);
  const e = Math.floor(Math.log10(v));
  return `${sig4(v / 10 ** e)} × 10^${e}`;
};

/** Bytes in the largest binary unit that keeps the number at 1 or more. */
export function invPtSize(bytes: number): string {
  const units = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB'];
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${sig4(v)} ${units[u]}`;
}

/** 2^n written as a count: exact up to 2^20, then as a power. */
const count = (bits: number) => (bits <= 20 ? String(2 ** bits) : `2^${bits}`);

function whole(text: string): number | undefined {
  const t = text.trim();
  return /^\d+$/.test(t) ? Number(t) : undefined;
}

export function parseInvPt(f: { virtualBits: string; physicalBits: string; pageKb: string; processes: string; pidBits: string; controlBits: string }): { values?: InvPtInput; error?: string } {
  const L = INVPT_LIMITS;
  const virtualBits = whole(f.virtualBits);
  if (virtualBits === undefined || virtualBits < L.minVirtual || virtualBits > L.maxVirtual) return { error: `Virtual address bits must be a whole number from ${L.minVirtual} to ${L.maxVirtual}.` };
  const physicalBits = whole(f.physicalBits);
  if (physicalBits === undefined || physicalBits < L.minPhysical || physicalBits > L.maxPhysical) return { error: `Physical address bits must be a whole number from ${L.minPhysical} to ${L.maxPhysical}.` };
  const pageKb = whole(f.pageKb);
  if (pageKb === undefined || pageKb < 1 || pageKb > L.maxPageKb || (pageKb & (pageKb - 1)) !== 0) return { error: `Page size must be a power of two from 1 to ${L.maxPageKb} KB, such as 4 or 8.` };
  const offsetBits = 10 + Math.log2(pageKb);
  if (virtualBits <= offsetBits) return { error: `${pageKb === 8 ? 'An' : 'A'} ${pageKb} KB page needs ${offsetBits} offset bits, so the virtual address must be longer than ${offsetBits} bits.` };
  if (physicalBits <= offsetBits) return { error: `${pageKb === 8 ? 'An' : 'A'} ${pageKb} KB page needs ${offsetBits} offset bits, so the physical address must be longer than ${offsetBits} bits.` };
  const processes = whole(f.processes);
  if (processes === undefined || processes < 1 || processes > L.maxProcesses) return { error: `Number of processes must be a whole number from 1 to ${L.maxProcesses}.` };
  const pidBits = whole(f.pidBits);
  if (pidBits === undefined || pidBits < 1 || pidBits > L.maxPidBits) return { error: `Process-id bits must be a whole number from 1 to ${L.maxPidBits}.` };
  const need = Math.max(1, Math.ceil(Math.log2(processes)));
  if (pidBits < need) return { error: `${processes} processes need at least ${need} process-id bits to tell them apart.` };
  const controlBits = whole(f.controlBits);
  if (controlBits === undefined || controlBits > L.maxControl) return { error: `Control bits (valid, dirty, protection…) must be a whole number from 0 to ${L.maxControl}.` };
  return { values: { virtualBits, physicalBits, pageKb, processes, pidBits, controlBits } };
}

export function solveInvPt(input: InvPtInput): InvPtResult {
  const { virtualBits, physicalBits, pageKb, processes, pidBits, controlBits } = input;
  const offsetBits = 10 + Math.log2(pageKb);
  const vpnBits = virtualBits - offsetBits;
  const frameBits = physicalBits - offsetBits;
  const pages = 2 ** vpnBits;
  const frames = 2 ** frameBits;
  const convEntryBits = frameBits + controlBits;
  const convEntryBytes = Math.ceil(convEntryBits / 8);
  const invEntryBits = pidBits + vpnBits + controlBits;
  const invEntryBytes = Math.ceil(invEntryBits / 8);
  const convPerProcess = pages * convEntryBytes;
  const convTotal = convPerProcess * processes;
  const invTotal = frames * invEntryBytes;
  const ratio = convTotal / invTotal;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const steps = [
    `Offset: ${pageKb === 8 ? 'an' : 'a'} ${pageKb} KB page has 2^${offsetBits} bytes, so the offset takes ${offsetBits} bits.`,
    `Virtual page number: ${virtualBits} − ${offsetBits} = ${vpnBits} bits, so each process can have ${count(vpnBits)} pages.`,
    `Frame number: ${physicalBits} − ${offsetBits} = ${frameBits} bits, so memory has ${count(frameBits)} frames.`,
    `Conventional entry: frame number ${frameBits} + control ${controlBits} = ${convEntryBits} bits, stored in ${plural(convEntryBytes, 'byte')}.`,
    `One table per process: ${count(vpnBits)} entries × ${plural(convEntryBytes, 'byte')} = ${invPtSize(convPerProcess)}; for ${plural(processes, 'process').replace(/processs$/, 'processes')}: ${invPtSize(convTotal)}.`,
    `Inverted entry: process id ${pidBits} + page number ${vpnBits} + control ${controlBits} = ${invEntryBits} bits, stored in ${plural(invEntryBytes, 'byte')}.`,
    `One inverted table for everyone: ${count(frameBits)} entries × ${plural(invEntryBytes, 'byte')} = ${invPtSize(invTotal)}.`,
    ratio >= 1 ? `Conventional ÷ inverted = ${times(ratio)}.` : `Inverted ÷ conventional = ${times(1 / ratio)}.`,
  ];
  const compare =
    ratio > 1.0005
      ? `about ${times(ratio)} times smaller`
      : ratio < 0.9995
        ? `about ${times(1 / ratio)} times larger here, because the virtual address space is small and there are few processes`
        : 'the same size here';
  const each = processes === 1 ? `${invPtSize(convPerProcess)} for the one process` : `${invPtSize(convPerProcess)} each, ${invPtSize(convTotal)} for all ${processes} processes`;
  const answer = `A page table per process takes ${each}. One inverted page table takes ${invPtSize(invTotal)} however many processes run: ${compare}.`;
  return { input, offsetBits, vpnBits, frameBits, pages, frames, convEntryBits, convEntryBytes, invEntryBits, invEntryBytes, convPerProcess, convTotal, invTotal, ratio, steps, answer };
}
