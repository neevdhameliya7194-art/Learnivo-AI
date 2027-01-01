/**
 * Cuckoo hashing: two tables with one hash function each. Every key has just two possible homes,
 * so a search looks at two slots at most. A new key pushes out the key it finds, which moves to
 * its other home, and so on. Deterministic, no AI.
 */
export interface CuckooInput {
  /** Slots in each of the two tables. */
  size: number;
  keys: number[];
  find: number;
}

export interface CuckooFrame {
  tables: [(number | null)[], (number | null)[]];
  /** The slot written in this step. */
  table: 0 | 1 | null;
  slot: number | null;
  /** The key that was pushed out in this step and still needs a home. */
  homeless: number | null;
  note: string;
}

export interface CuckooResult {
  input: CuckooInput;
  frames: CuckooFrame[];
  tables: [(number | null)[], (number | null)[]];
  /** Moves of older keys caused by each key that was put in. */
  moves: { key: number; pushed: number[] }[];
  /** The key whose insertion went round without end. */
  failed: number | null;
  /** The key left without a home when it failed. */
  homeless: number | null;
  /** Slots looked at in the search, and where the key was found. */
  looked: { table: 0 | 1; slot: number; holds: number | null }[];
  found: boolean;
  lines: string[];
  answer: string;
}

export const CUCKOO_LIMITS = { minSize: 3, maxSize: 13, keys: 16, key: 9999 } as const;

/** Table 1 uses the remainder; table 2 uses the remainder of the quotient. */
export const cuckooSlot = (key: number, table: 0 | 1, size: number) => (table === 0 ? key % size : Math.floor(key / size) % size);

export function parseCuckoo(f: { size: string; keys: string; find: string }): { values?: CuckooInput; error?: string } {
  const L = CUCKOO_LIMITS;
  const size = Number(f.size.trim() || NaN);
  if (!Number.isInteger(size) || size < L.minSize || size > L.maxSize) return { error: `Each table needs ${L.minSize} to ${L.maxSize} slots.` };
  const parts = f.keys.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one key.' };
  if (parts.length > L.keys) return { error: `Use at most ${L.keys} keys.` };
  const keys: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p) || Number(p) > L.key) return { error: `“${p}” is not a key. Use whole numbers from 0 to ${L.key}.` };
    if (keys.includes(Number(p))) return { error: `${Number(p)} is listed twice. Each key is stored once.` };
    keys.push(Number(p));
  }
  if (!/^\d+$/.test(f.find.trim()) || Number(f.find) > L.key) return { error: `The key to find must be a whole number from 0 to ${L.key}.` };
  return { values: { size, keys, find: Number(f.find) } };
}

export function solveCuckoo(input: CuckooInput): CuckooResult {
  const { size, keys, find } = input;
  const tables: CuckooResult['tables'] = [Array(size).fill(null), Array(size).fill(null)];
  const frames: CuckooFrame[] = [];
  const show = (table: 0 | 1 | null, slot: number | null, homeless: number | null, note: string) => frames.push({ tables: [[...tables[0]], [...tables[1]]], table, slot, homeless, note });
  const moves: CuckooResult['moves'] = [];
  show(null, null, null, `Two empty tables of ${size} slots.`);
  let failed: number | null = null;
  let homeless: number | null = null;
  for (const key of keys) {
    const pushed: number[] = [];
    moves.push({ key, pushed });
    let now = key;
    let t: 0 | 1 = 0;
    // The state is the tables and the key in hand. If it comes back, it would come back for ever.
    const seen = new Set<string>();
    for (;;) {
      const state = `${now} ${t} ${tables[0].join()} ${tables[1].join()}`;
      if (seen.has(state)) {
        failed = key;
        homeless = now;
        break;
      }
      seen.add(state);
      const slot = cuckooSlot(now, t, size);
      const old = tables[t][slot]!;
      tables[t][slot] = now;
      const what = now === key && !pushed.length ? `Insert ${now}` : `${now} moves`;
      const where = `table ${t + 1}, slot ${slot}`;
      if (old === null) {
        show(t, slot, null, `${what}: ${where} is free, so it stays there.`);
        break;
      }
      pushed.push(old);
      show(t, slot, old, `${what}: ${where} holds ${old}. ${now} takes the slot and ${old} must go to table ${2 - t}.`);
      now = old;
      t = t === 0 ? 1 : 0;
    }
    if (failed !== null) {
      show(null, null, homeless, `The same position has come back, so the keys would push each other out for ever. ${homeless} has no home. The table must be built again with other hash functions or more slots.`);
      break;
    }
  }
  const looked: CuckooResult['looked'] = [];
  for (const t of [0, 1] as const) {
    const slot = cuckooSlot(find, t, size);
    looked.push({ table: t, slot, holds: tables[t][slot]! });
    if (tables[t][slot] === find) break;
  }
  const found = looked.at(-1)!.holds === find;
  const stored = [...tables[0], ...tables[1]].filter((x) => x !== null).length;
  const total = moves.reduce((a, m) => a + m.pushed.length, 0);
  const longest = moves.reduce((a, m) => (m.pushed.length > a.pushed.length ? m : a));
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const search = `Find ${find}: ${looked.map((x) => `table ${x.table + 1}, slot ${x.slot} ${x.holds === null ? 'is empty' : `holds ${x.holds}`}`).join('; ')}. ${found ? `Found after ${looked.length === 1 ? 'one look' : 'two looks'}.` : failed !== null && find === homeless ? 'It is the key without a home, so it is not stored.' : 'It is in neither home, so it is not stored.'}`;
  return {
    input,
    frames,
    tables,
    moves,
    failed,
    homeless,
    looked,
    found,
    lines: [
      `Homes of a key k: slot k mod ${size} in table 1 and slot ⌊k ÷ ${size}⌋ mod ${size} in table 2.`,
      `Slots: ${keys.map((k) => `${k} → ${cuckooSlot(k, 0, size)} or ${cuckooSlot(k, 1, size)}`).join(', ')}.`,
      total ? `Keys were pushed out ${times(total)} in all. The most for one new key: ${times(longest.pushed.length)}, for ${longest.key}.` : 'No key was ever pushed out.',
      `${stored} of ${2 * size} slots are full: a load of ${Math.round((100 * stored) / (2 * size))}%.`,
      search,
    ],
    answer:
      failed === null
        ? `All ${keys.length} keys are stored, and any search looks at two slots at most.`
        : `${failed} cannot be inserted: the keys push each other out in a circle. The table must be built again.`,
  };
}
