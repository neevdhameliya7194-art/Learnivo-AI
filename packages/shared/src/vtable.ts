/**
 * Virtual tables for single inheritance, the way a C++ compiler lays them out:
 *   a new virtual method gets the next slot; an override replaces the entry in the slot it inherited.
 * A call through a pointer is fixed by the compiler for a plain method (pointer's type) and read from
 * the object's table at run time for a virtual one (object's class). Deterministic, no AI.
 */

export const VTABLE_LIMITS = { classes: 6, methods: 6 } as const;

export interface VtMethod {
  name: string;
  virtual: boolean;
}

export interface VtClass {
  name: string;
  parent: string | null;
  methods: VtMethod[];
}

export interface VtInput {
  classes: VtClass[];
  /** The type the pointer was declared with. */
  pointer: string;
  /** The class of the object it points to. */
  object: string;
  method: string;
}

export interface VtSlot {
  method: string;
  /** The class whose code this slot points to. */
  impl: string;
  how: 'new' | 'overrides' | 'inherited';
}

export interface VtTable {
  name: string;
  parent: string | null;
  slots: VtSlot[];
  /** Methods that are not virtual: name and the class whose code is used. */
  plain: { method: string; impl: string }[];
}

export interface VtResult {
  input: VtInput;
  tables: VtTable[];
  kind: 'virtual' | 'plain' | 'missing';
  slot: number | null;
  /** The class whose method runs. */
  impl: string | null;
  working: string[];
  answer: string;
}

export const VTABLE_EXAMPLES: { label: string; classes: string; pointer: string; object: string; method: string }[] = [
  { label: 'Override', classes: 'Shape: virtual area, virtual name, id\nCircle < Shape: area, virtual radius\nDisc < Circle: name', pointer: 'Shape', object: 'Disc', method: 'area' },
  { label: 'Not virtual', classes: 'Shape: virtual area, virtual name, id\nCircle < Shape: area, id', pointer: 'Shape', object: 'Circle', method: 'id' },
  { label: 'Unknown to the pointer', classes: 'Animal: virtual speak\nDog < Animal: speak, virtual fetch', pointer: 'Animal', object: 'Dog', method: 'fetch' },
];

const NAME = /^[A-Za-z_]\w{0,11}$/;

export function parseVtable(classesText: string, pointerText: string, objectText: string, methodText: string): { values?: VtInput; error?: string } {
  const lines = classesText.split('\n').map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type one class on each line, such as Circle < Shape: area.' };
  if (lines.length > VTABLE_LIMITS.classes) return { error: `Use at most ${VTABLE_LIMITS.classes} classes.` };
  const classes: VtClass[] = [];
  for (const line of lines) {
    const m = /^(\w+)\s*(?:<\s*(\w+)\s*)?:(.*)$/.exec(line);
    if (!m) return { error: `"${line}" is not a class. Write Name: methods, or Name < Parent: methods.` };
    const [name, parent] = [m[1]!, m[2] ?? null];
    if (!NAME.test(name)) return { error: `"${name}" is not a class name. Use up to 12 letters and digits, starting with a letter.` };
    if (classes.some((c) => c.name === name)) return { error: `Class ${name} is there twice.` };
    if (parent && !classes.some((c) => c.name === parent)) return { error: `${name} comes from ${parent}, which must be on a line above it.` };
    const methods: VtMethod[] = [];
    for (const part of m[3]!.split(',').map((s) => s.trim()).filter(Boolean)) {
      const v = /^(virtual\s+)?(\w+)$/.exec(part);
      if (!v || !NAME.test(v[2]!) || v[2] === 'virtual') return { error: `"${part}" in ${name} is not a method. Write a name, or virtual and a name.` };
      if (methods.some((x) => x.name === v[2])) return { error: `${name} has ${v[2]} twice. Overloads are not part of this lab.` };
      methods.push({ name: v[2]!, virtual: Boolean(v[1]) });
    }
    if (methods.length > VTABLE_LIMITS.methods) return { error: `Use at most ${VTABLE_LIMITS.methods} methods in a class.` };
    classes.push({ name, parent, methods });
  }
  const [pointer, object, method] = [pointerText.trim(), objectText.trim(), methodText.trim()];
  for (const x of [pointer, object]) if (!classes.some((c) => c.name === x)) return { error: `There is no class called "${x}".` };
  if (!NAME.test(method)) return { error: 'Type the name of the method that is called.' };
  let at: string | null = object;
  while (at && at !== pointer) at = classes.find((c) => c.name === at)!.parent;
  if (!at) return { error: `A ${pointer} pointer cannot point to a ${object}: ${object} does not come from ${pointer}.` };
  return { values: { classes, pointer, object, method } };
}

export function solveVtable(input: VtInput): VtResult {
  const tables: VtTable[] = [];
  for (const c of input.classes) {
    const up = tables.find((t) => t.name === c.parent);
    const slots: VtSlot[] = (up?.slots ?? []).map((s) => ({ ...s, how: 'inherited' }));
    let plain = (up?.plain ?? []).slice();
    for (const m of c.methods) {
      const old = slots.find((s) => s.method === m.name);
      if (old) {
        old.impl = c.name;
        old.how = 'overrides';
      } else {
        plain = plain.filter((p) => p.method !== m.name);
        if (m.virtual) slots.push({ method: m.name, impl: c.name, how: 'new' });
        else plain.push({ method: m.name, impl: c.name });
      }
    }
    tables.push({ name: c.name, parent: c.parent, slots, plain });
  }
  const { pointer, object, method } = input;
  const seen = tables.find((t) => t.name === pointer)!;
  const real = tables.find((t) => t.name === object)!;
  const call = `p->${method}()`;
  const slot = seen.slots.findIndex((s) => s.method === method);
  if (slot >= 0) {
    const impl = real.slots[slot]!.impl;
    return {
      input,
      tables,
      kind: 'virtual',
      slot,
      impl,
      working: [
        `The compiler looks up ${method} in ${pointer}, the pointer’s type. It is virtual and has slot ${slot}.`,
        `The code it writes: read the table address at the start of the object, then read the entry ${slot} × 8 = ${slot * 8} bytes into the table.`,
        `At run time the object is a ${object}, so this is ${object}’s table. Slot ${slot} holds ${impl}::${method}.`,
      ],
      answer: `${call} runs ${impl}::${method}, found at run time in slot ${slot} of ${object}’s table.`,
    };
  }
  const fixed = seen.plain.find((p) => p.method === method);
  if (fixed)
    return {
      input,
      tables,
      kind: 'plain',
      slot: null,
      impl: fixed.impl,
      working: [
        `The compiler looks up ${method} in ${pointer}, the pointer’s type. It is not virtual there.`,
        `It writes a direct call to ${fixed.impl}::${method}. No table is read.`,
        `The object is a ${object}, but that makes no difference to this call.`,
      ],
      answer: `${call} runs ${fixed.impl}::${method}. It is not virtual, so the pointer’s type ${pointer} decides, not the object.`,
    };
  const later = real.slots.some((s) => s.method === method) || real.plain.some((p) => p.method === method);
  return {
    input,
    tables,
    kind: 'missing',
    slot: null,
    impl: null,
    working: [`The compiler looks up ${method} in ${pointer}, the pointer’s type, and finds nothing.`, later ? `${object} does have ${method}, but the compiler only knows that p points to some ${pointer}.` : `${object} has no ${method} either.`],
    answer: `${call} does not compile: ${pointer} has no method ${method}.`,
  };
}
