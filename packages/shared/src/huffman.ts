/**
 * Huffman coding: the greedy merges, the code of every symbol, and the cost against a
 * fixed-length code and the entropy. Deterministic, no AI.
 * Ties: the lighter node goes left (0); with equal weights, the one that was made earlier.
 */

export const HUFF_LIMITS = { maxSymbols: 12, maxWeight: 100000, maxText: 60 } as const;

export interface HuffSymbol {
  symbol: string;
  weight: number;
}

/** "A 5, B 9, C 12" or "A:5 B:9" or "A=5". */
export function parseFrequencies(text: string): { symbols?: HuffSymbol[]; error?: string } {
  const parts = text.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return { error: 'Type at least two symbols with their frequencies, like A 5, B 9, C 12.' };
  if (parts.length > HUFF_LIMITS.maxSymbols) return { error: `Use at most ${HUFF_LIMITS.maxSymbols} symbols.` };
  const symbols: HuffSymbol[] = [];
  for (const p of parts) {
    const m = /^(\S{1,6}?)\s*[:=\s]\s*(\d+(?:\.\d+)?)$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 16)}" is not a symbol and a frequency. Write it like A 5.` };
    const weight = Number(m[2]);
    if (!(weight > 0) || weight > HUFF_LIMITS.maxWeight) return { error: `The frequency of ${m[1]} must be more than 0.` };
    if (symbols.some((s) => s.symbol === m[1])) return { error: `${m[1]} is listed twice.` };
    symbols.push({ symbol: m[1]!, weight });
  }
  return { symbols };
}

/** Counts the characters of a message, in order of first appearance. */
export function countSymbols(message: string): { symbols?: HuffSymbol[]; error?: string } {
  if (!message.length) return { error: 'Type a message.' };
  if (message.length > HUFF_LIMITS.maxText) return { error: `Keep the message to ${HUFF_LIMITS.maxText} characters.` };
  const counts = new Map<string, number>();
  for (const ch of message) counts.set(ch === ' ' ? '␣' : ch, (counts.get(ch === ' ' ? '␣' : ch) ?? 0) + 1);
  if (counts.size < 2) return { error: 'The message needs at least two different characters.' };
  if (counts.size > HUFF_LIMITS.maxSymbols) return { error: `The message has ${counts.size} different characters; this lab handles up to ${HUFF_LIMITS.maxSymbols}.` };
  return { symbols: [...counts].map(([symbol, weight]) => ({ symbol, weight })) };
}

interface Node {
  label: string;
  weight: number;
  order: number;
  left?: Node;
  right?: Node;
}

export interface HuffCode {
  symbol: string;
  weight: number;
  code: string;
  bits: number;
}

export interface HuffResult {
  steps: string[];
  codes: HuffCode[];
  total: number;
  /** Weighted bits: the cost of the whole message. */
  cost: number;
  average: number;
  fixedBits: number;
  fixedCost: number;
  saving: number;
  entropy: number;
}

const w = (v: number) => String(Number(v.toPrecision(6)));

export function huffman(symbols: readonly HuffSymbol[]): HuffResult {
  let order = 0;
  let queue: Node[] = symbols.map((s) => ({ label: s.symbol, weight: s.weight, order: order++ }));
  const steps: string[] = [];
  const sort = () => queue.sort((a, b) => a.weight - b.weight || a.order - b.order);
  while (queue.length > 1) {
    sort();
    const [a, b] = [queue[0]!, queue[1]!];
    const merged: Node = { label: `(${a.label}${b.label})`, weight: a.weight + b.weight, order: order++, left: a, right: b };
    queue = [merged, ...queue.slice(2)];
    steps.push(`Take the two lightest: ${a.label} (${w(a.weight)}) and ${b.label} (${w(b.weight)}). Join them into ${merged.label} with weight ${w(merged.weight)}; ${a.label} is the 0 branch and ${b.label} the 1 branch.`);
  }
  const found = new Map<string, string>();
  const walk = (n: Node, code: string) => {
    if (!n.left || !n.right) {
      found.set(n.label, code || '0');
      return;
    }
    walk(n.left, `${code}0`);
    walk(n.right, `${code}1`);
  };
  walk(queue[0]!, '');
  const codes: HuffCode[] = symbols.map((s) => ({ symbol: s.symbol, weight: s.weight, code: found.get(s.symbol)!, bits: found.get(s.symbol)!.length }));
  const total = symbols.reduce((sum, s) => sum + s.weight, 0);
  const cost = codes.reduce((sum, c) => sum + c.weight * c.bits, 0);
  const fixedBits = Math.max(1, Math.ceil(Math.log2(symbols.length) - 1e-9));
  const fixedCost = total * fixedBits;
  const entropy = -symbols.reduce((sum, s) => sum + (s.weight / total) * Math.log2(s.weight / total), 0);
  return { steps, codes, total, cost, average: cost / total, fixedBits, fixedCost, saving: 1 - cost / fixedCost, entropy };
}

/** True when no code is the start of another. */
export function isPrefixFree(codes: readonly string[]): boolean {
  return codes.every((a, i) => codes.every((b, j) => i === j || !b.startsWith(a)));
}

export function huffEncode(message: string, codes: readonly HuffCode[]): string {
  const table = new Map(codes.map((c) => [c.symbol, c.code]));
  return [...message].map((ch) => table.get(ch === ' ' ? '␣' : ch) ?? '?').join(' ');
}
