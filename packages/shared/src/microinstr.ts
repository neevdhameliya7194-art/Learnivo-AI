/**
 * Microinstruction formats for a microprogrammed control unit.
 *   Horizontal: one bit per control signal.
 *   Vertical (encoded): each field of mutually exclusive signals is a binary code of
 *     ⌈log₂(k + 1)⌉ bits when one code means "no signal", or ⌈log₂ k⌉ bits otherwise.
 *   Both also carry a condition-select field (⌈log₂ conditions⌉ bits) and a next-address field
 *   (⌈log₂ words⌉ bits). Control memory size = words × width.
 * Deterministic, no AI.
 */

export const MICRO_LIMITS = { maxFields: 10, maxSignals: 256, maxConditions: 64, maxWords: 65536 } as const;

export interface MicroField {
  name: string;
  signals: number;
}

export interface MicroInput {
  fields: MicroField[];
  conditions: number;
  words: number;
  /** Reserve one code in every encoded field for "no signal". */
  noneCode: boolean;
}

export interface MicroFieldRow extends MicroField {
  /** Bits when encoded. */
  bits: number;
  /** Codes available, 2^bits. */
  codes: number;
  note: string;
}

export interface MicroResult {
  input: MicroInput;
  rows: MicroFieldRow[];
  signals: number;
  condBits: number;
  addrBits: number;
  horizontal: number;
  vertical: number;
  horizontalMemory: number;
  verticalMemory: number;
  saved: number;
  answer: string;
}

/** ⌈log₂ n⌉ for n ≥ 1 (0 for n = 1). */
export function bitsFor(n: number): number {
  let b = 0;
  while (2 ** b < n) b++;
  return b;
}

const whole = (t: string) => /^\d+$/.test(t.trim());

export function parseMicro(fieldsText: string, condText: string, wordsText: string, noneCode: boolean): { values?: MicroInput; error?: string } {
  const parts = fieldsText.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'List the fields of control signals, such as ALU: 12, Bus: 7.' };
  if (parts.length > MICRO_LIMITS.maxFields) return { error: `Use at most ${MICRO_LIMITS.maxFields} fields.` };
  const fields: MicroField[] = [];
  for (const p of parts) {
    const m = /^([A-Za-z][\w ]{0,15}?)\s*[:=]?\s*(\d+)$/.exec(p);
    if (!m) return { error: `"${p}" is not a field. Write a name and how many signals it has, such as ALU: 12.` };
    const signals = Number(m[2]);
    if (signals < 1) return { error: `The field ${m[1]} needs at least 1 signal.` };
    if (fields.some((f) => f.name.toLowerCase() === m[1]!.toLowerCase())) return { error: `The field ${m[1]} is listed twice.` };
    fields.push({ name: m[1]!, signals });
  }
  const total = fields.reduce((a, f) => a + f.signals, 0);
  if (total > MICRO_LIMITS.maxSignals) return { error: `Use at most ${MICRO_LIMITS.maxSignals} control signals in all (these add up to ${total}).` };
  if (!whole(condText) || Number(condText) < 1 || Number(condText) > MICRO_LIMITS.maxConditions) return { error: `Branch conditions: a whole number from 1 to ${MICRO_LIMITS.maxConditions} (count "always" as one).` };
  if (!whole(wordsText) || Number(wordsText) < 2 || Number(wordsText) > MICRO_LIMITS.maxWords) return { error: `Control memory words: a whole number from 2 to ${MICRO_LIMITS.maxWords}.` };
  return { values: { fields, conditions: Number(condText), words: Number(wordsText), noneCode } };
}

export function solveMicro(input: MicroInput): MicroResult {
  const { fields, conditions, words, noneCode } = input;
  const rows = fields.map((f) => {
    const need = noneCode ? f.signals + 1 : f.signals;
    const bits = bitsFor(need);
    const note = `${f.name}: ${f.signals} signal${f.signals === 1 ? '' : 's'}${noneCode ? ' + 1 "none" code' : ''} = ${need} code${need === 1 ? '' : 's'} → ⌈log₂ ${need}⌉ = ${bits} bit${bits === 1 ? '' : 's'}.`;
    return { ...f, bits, codes: 2 ** bits, note };
  });
  const signals = fields.reduce((a, f) => a + f.signals, 0);
  const condBits = bitsFor(conditions);
  const addrBits = bitsFor(words);
  const horizontal = signals + condBits + addrBits;
  const vertical = rows.reduce((a, f) => a + f.bits, 0) + condBits + addrBits;
  const horizontalMemory = words * horizontal;
  const verticalMemory = words * vertical;
  const saved = horizontalMemory - verticalMemory;
  const answer = `Horizontal: ${horizontal} bits per microinstruction (${horizontalMemory} bits of control memory). Vertical: ${vertical} bits (${verticalMemory} bits), saving ${saved} bits.`;
  return { input, rows, signals, condBits, addrBits, horizontal, vertical, horizontalMemory, verticalMemory, saved, answer };
}
