/**
 * Overlays: a program larger than its memory, cut into modules that form a tree. A module needs
 * its callers (the path to the root) in memory with it; modules that are never needed together
 * share the same addresses. Each module starts where its parent ends, so the smallest memory is
 * the longest path. The run follows the calls and counts what is read from disk again.
 * Deterministic, no AI.
 */

export const OVERLAY_LIMITS = { modules: 14, calls: 20, size: 9999 } as const;

export interface OverlayModule {
  name: string;
  size: number;
  /** Index of the parent; −1 for the root, which comes first. */
  parent: number;
}

export interface OverlayInput {
  modules: OverlayModule[];
  /** Size of the overlay driver, which stays in memory. */
  driver: number;
  /** Indices of the modules called, in order. */
  calls: number[];
}

export interface OverlayStep {
  /** The module called; the root at the start. */
  call: number;
  loaded: number[];
  removed: number[];
  /** What is in memory afterwards, from the root down. */
  memory: number[];
  read: number;
  note: string;
}

export interface OverlayResult {
  input: OverlayInput;
  /** Start address of each module, after the driver. */
  start: number[];
  total: number;
  need: number;
  /** The first longest path, from the root down. */
  longest: number[];
  steps: OverlayStep[];
  read: number;
  answer: string;
}

export interface OverlayFields {
  tree: string;
  driver: string;
  calls: string;
}

export const OVERLAY_EXAMPLES: { label: string; fields: OverlayFields }[] = [
  { label: 'Eight modules', fields: { tree: 'Root 2, A 4 Root, B 6 Root, C 8 Root, D 6 A, E 8 A, F 2 B, G 4 C', driver: '0', calls: 'D E F E G' } },
  { label: 'Two-pass assembler', fields: { tree: 'Tables 50, Pass1 70 Tables, Pass2 80 Tables', driver: '10', calls: 'Pass1 Pass2' } },
  { label: 'Back and forth', fields: { tree: 'Main 10, Read 20 Main, Work 15 Main, Sort 25 Work', driver: '2', calls: 'Read Sort Read Sort Read Sort' } },
  { label: 'One long chain', fields: { tree: 'Main 10, A 20 Main, B 30 A', driver: '0', calls: 'A B A B' } },
];

export function parseOverlays(f: OverlayFields): { values?: OverlayInput; error?: string } {
  const lines = f.tree
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the modules, such as Root 2, A 4 Root, B 6 Root.' };
  if (lines.length > OVERLAY_LIMITS.modules) return { error: `Use at most ${OVERLAY_LIMITS.modules} modules.` };
  const modules: OverlayModule[] = [];
  const find = (name: string) => modules.findIndex((m) => m.name.toLowerCase() === name.toLowerCase());
  for (const [i, line] of lines.entries()) {
    const w = line.split(/\s+/);
    if (w.length !== (i ? 3 : 2)) return { error: i ? `"${line}" should be a name, a size and the module that calls it, such as A 4 ${modules[0]!.name}.` : `The first module is the root: a name and a size only, such as Root 2. "${line}" is not.` };
    const [name, sizeText, caller] = w as [string, string, string | undefined];
    if (!/^[A-Za-z][A-Za-z0-9]{0,7}$/.test(name)) return { error: `"${name}" is not a module name. Use up to 8 letters and digits, starting with a letter.` };
    if (find(name) >= 0) return { error: `${name} is there twice. Give every module its own name.` };
    const size = Number(sizeText);
    if (!Number.isInteger(size) || size < 1 || size > OVERLAY_LIMITS.size) return { error: `The size of ${name} must be a whole number of KB from 1 to ${OVERLAY_LIMITS.size}.` };
    const parent = caller === undefined ? -1 : find(caller);
    if (caller !== undefined && parent < 0) return { error: `${name} is called by ${caller}, which is not in the list before it.` };
    modules.push({ name, size, parent });
  }
  const driver = f.driver.trim() === '' ? 0 : Number(f.driver.trim());
  if (!Number.isInteger(driver) || driver < 0 || driver > OVERLAY_LIMITS.size) return { error: `The overlay driver takes 0 to ${OVERLAY_LIMITS.size} KB (a whole number).` };
  const words = f.calls.split(/[\s,]+/).filter(Boolean);
  if (!words.length) return { error: 'Type the modules that are called, in order, such as D E F.' };
  if (words.length > OVERLAY_LIMITS.calls) return { error: `Use at most ${OVERLAY_LIMITS.calls} calls.` };
  const calls: number[] = [];
  for (const w of words) {
    const at = find(w);
    if (at < 0) return { error: `${w} is called but is not one of the modules.` };
    calls.push(at);
  }
  return { values: { modules, driver, calls } };
}

/** The modules from the root down to this one. */
export function overlayPath(modules: OverlayModule[], at: number): number[] {
  const path: number[] = [];
  for (let i = at; i >= 0; i = modules[i]!.parent) path.unshift(i);
  return path;
}

export function solveOverlays(input: OverlayInput): OverlayResult {
  const { modules, driver, calls } = input;
  const start: number[] = [];
  for (const m of modules) start.push(m.parent < 0 ? driver : start[m.parent]! + modules[m.parent]!.size);
  const end = (i: number) => start[i]! + modules[i]!.size;
  const total = driver + modules.reduce((a, m) => a + m.size, 0);
  const need = Math.max(...modules.map((_, i) => end(i)));
  const longest = overlayPath(modules, modules.findIndex((_, i) => end(i) === need));
  const names = (v: number[]) => v.map((i) => modules[i]!.name).join(', ');

  let memory = [0];
  let read = modules[0]!.size;
  const steps: OverlayStep[] = [{ call: 0, loaded: [0], removed: [], memory, read, note: `${modules[0]!.name} is loaded first and always stays: ${read} KB read.` }];
  for (const call of calls) {
    const path = overlayPath(modules, call);
    const loaded = path.filter((i) => !memory.includes(i));
    // What is in memory is always one path. A new module overwrites it from the point where the two paths part.
    const kept = loaded.length ? memory.filter((i) => path.includes(i)) : memory;
    const removed = memory.filter((i) => !kept.includes(i));
    const kb = loaded.reduce((a, i) => a + modules[i]!.size, 0);
    memory = [...kept, ...loaded];
    read += kb;
    const name = modules[call]!.name;
    steps.push({ call, loaded, removed, memory, read: kb, note: loaded.length ? `Call ${name}: ${names(loaded)} read from disk, ${kb} KB${removed.length ? `, over ${names(removed)}` : ''}.` : `Call ${name}: it is still in memory, so nothing is read.` });
  }
  const saved = total - need;
  const path = longest.map((i) => modules[i]!.name).join(' → ');
  const answer = saved ? `With overlays ${need} KB of memory is enough, instead of ${total} KB. The longest path is ${path}.` : `Overlays save nothing here: ${total} KB either way, because the modules form one chain, ${path}.`;
  return { input, start, total, need, longest, steps, read, answer };
}
