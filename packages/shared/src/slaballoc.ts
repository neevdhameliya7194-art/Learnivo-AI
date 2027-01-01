/**
 * Slab allocator of a kernel (Bonwick) for objects of one size.
 * A slab is 2^k pages in a row, cut into equal slots after a small header. The size is first rounded
 * up to the alignment. Allocation: the first partly used slab, else the first empty slab, else a new
 * slab. In a slab the slot freed last is used first, because it may still be in the processor cache;
 * slots that were never used follow in order. Freed slabs stay until a reap gives them back.
 * The buddy system, which rounds every object up to a power of two, is the comparison.
 * Deterministic, no AI.
 */

export const SLAB_LIMITS = { slots: 16, objects: 60, steps: 30, slabs: 8 } as const;

export type SlabOp = { kind: 'alloc'; count: number } | { kind: 'free'; id: number } | { kind: 'reap' };

export interface SlabInput {
  object: number;
  align: number;
  slab: number;
  header: number;
  ops: SlabOp[];
}

export interface SlabView {
  name: number;
  /** Object number in each slot, or null. */
  slots: (number | null)[];
}

export interface SlabStep {
  text: string;
  note: string;
  slabs: SlabView[];
  live: number;
  /** Slabs asked from the page allocator so far. */
  grown: number;
}

export interface SlabResult {
  input: SlabInput;
  size: number;
  perSlab: number;
  /** Bytes at the end of a slab that no slot can use. */
  tail: number;
  /** Bytes that one object takes in the buddy system. */
  buddy: number;
  steps: SlabStep[];
  peak: number;
  answer: string;
}

const list = (a: (string | number)[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function slabFit(object: number, align: number, slab: number, header: number): { size: number; perSlab: number; tail: number; buddy: number } {
  const size = Math.ceil(object / align) * align;
  const perSlab = Math.max(0, Math.floor((slab - header) / size));
  return { size, perSlab, tail: slab - header - perSlab * size, buddy: 2 ** Math.ceil(Math.log2(object)) };
}

interface Live {
  name: number;
  slots: (number | null)[];
  /** Free slots; the last one is used next. */
  free: number[];
}

/** Returns an error text when an operation makes no sense. */
export function solveSlab(input: SlabInput): SlabResult | string {
  const fit = slabFit(input.object, input.align, input.slab, input.header);
  const { perSlab } = fit;
  let slabs: Live[] = [];
  let next = 1;
  let names = 1;
  let grown = 0;
  let peak = 0;
  const used = (s: Live) => perSlab - s.free.length;
  const live = () => slabs.reduce((n, s) => n + used(s), 0);
  const steps: SlabStep[] = [];
  const push = (text: string, note: string) => steps.push({ text, note, slabs: slabs.map((s) => ({ name: s.name, slots: s.slots.slice() })), live: live(), grown });
  for (const op of input.ops) {
    if (op.kind === 'alloc') {
      const places = new Map<number, number[]>();
      const fresh: number[] = [];
      for (let i = 0; i < op.count; i++) {
        let s = slabs.find((x) => x.free.length > 0 && used(x) > 0) ?? slabs.find((x) => used(x) === 0);
        if (!s) {
          if (slabs.length === SLAB_LIMITS.slabs) return `This needs more than ${SLAB_LIMITS.slabs} slabs. Allocate fewer objects.`;
          s = { name: names++, slots: Array(perSlab).fill(null), free: Array.from({ length: perSlab }, (_, k) => perSlab - 1 - k) };
          slabs.push(s);
          grown++;
          fresh.push(s.name);
        }
        const id = next++;
        s.slots[s.free.pop()!] = id;
        places.set(s.name, [...(places.get(s.name) ?? []), id]);
      }
      peak = Math.max(peak, slabs.length);
      const where = [...places].map(([name, ids]) => `${ids.length > 2 && ids.at(-1)! - ids[0]! === ids.length - 1 ? `${ids[0]} to ${ids.at(-1)}` : list(ids)} in slab ${name}`);
      push(`a${op.count}`, `${op.count === 1 ? `Allocate object ${where[0]}` : `Allocate ${op.count} objects: ${where.join('; ')}`}. ${fresh.length ? `No free slot was left, so ${fresh.length === 1 ? `slab ${fresh[0]} is` : `slabs ${list(fresh)} are`} new.` : 'No new slab is needed.'}`);
    } else if (op.kind === 'free') {
      const s = slabs.find((x) => x.slots.includes(op.id));
      if (!s) return op.id < next ? `Object ${op.id} is freed twice.` : `Object ${op.id} is freed before it is allocated.`;
      const was = used(s);
      const at = s.slots.indexOf(op.id);
      s.slots[at] = null;
      s.free.push(at);
      const now = used(s);
      push(`f${op.id}`, `Free object ${op.id} in slab ${s.name}. ${now === 0 ? 'The slab is empty now, but it stays for the next objects.' : was === perSlab ? 'The slab was full and has a free slot again.' : `${now} of its ${perSlab} slots ${now === 1 ? 'is' : 'are'} still used.`}`);
    } else {
      const gone = slabs.filter((s) => used(s) === 0).map((s) => s.name);
      slabs = slabs.filter((s) => used(s) > 0);
      push('r', gone.length ? `Reap: the empty slab${gone.length === 1 ? '' : 's'} ${list(gone)} go${gone.length === 1 ? 'es' : ''} back to the page allocator.` : 'Reap: there is no empty slab, so nothing goes back.');
    }
  }
  const end = steps.at(-1)!;
  const answer = `${perSlab} objects fit in a slab; ${fit.tail} bytes of it are left over. At the end ${end.live} object${end.live === 1 ? '' : 's'} use${end.live === 1 ? 's' : ''} ${slabs.length} slab${slabs.length === 1 ? '' : 's'}.`;
  return { input, ...fit, steps, peak, answer };
}

export function parseSlab(t: { object: string; align: string; slab: string; header: string; ops: string }): { values?: SlabResult; error?: string } {
  const num = (s: string) => (/^\d{1,6}$/.test(s.trim()) ? Number(s) : NaN);
  const L = SLAB_LIMITS;
  const object = num(t.object);
  if (!(object >= 1 && object <= 32768)) return { error: 'The object size must be 1 to 32768 bytes.' };
  const align = num(t.align);
  if (![1, 2, 4, 8, 16, 32, 64, 128].includes(align)) return { error: 'The alignment must be a power of 2 from 1 to 128.' };
  const slab = num(t.slab);
  if (![4096, 8192, 16384, 32768].includes(slab)) return { error: 'The slab size must be 4096, 8192, 16384 or 32768 bytes.' };
  const header = num(t.header);
  if (!(header >= 0 && header <= 1024)) return { error: 'The header must be 0 to 1024 bytes.' };
  const { perSlab } = slabFit(object, align, slab, header);
  if (perSlab < 1) return { error: 'Not even one object fits in a slab. Use a larger slab.' };
  if (perSlab > L.slots) return { error: `${perSlab} objects would fit in one slab, too many to draw. Use larger objects (at most ${L.slots} in a slab).` };
  const words = t.ops.toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (!words.length) return { error: 'Type what happens, such as a5 f2 a1: allocate five, free object 2, allocate one.' };
  if (words.length > L.steps) return { error: `Use at most ${L.steps} operations.` };
  const ops: SlabOp[] = [];
  let count = 0;
  for (const w of words) {
    const m = /^(?:a(\d{1,3})?|f(\d{1,3})|r)$/.exec(w);
    if (!m || m[1] === '0') return { error: `“${w}” is not an operation. Use a3 (allocate three), f2 (free object 2) or r (reap).` };
    if (w[0] === 'a') {
      const n = Number(m[1] ?? 1);
      count += n;
      ops.push({ kind: 'alloc', count: n });
    } else ops.push(w[0] === 'f' ? { kind: 'free', id: Number(m[2]) } : { kind: 'reap' });
  }
  if (count > L.objects) return { error: `Allocate at most ${L.objects} objects in all.` };
  const r = solveSlab({ object, align, slab, header, ops });
  return typeof r === 'string' ? { error: r } : { values: r };
}
