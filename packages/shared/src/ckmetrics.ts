/**
 * Chidamber–Kemerer design metrics for a small class design.
 * One class per line:  Name [: Parent] ; WMC ; Used1, Used2, …
 *   DIT  depth of inheritance tree: steps from the class up to its root (a root has 0);
 *   NOC  number of children: classes naming it as their direct parent;
 *   WMC  weighted methods per class: given (the sum of its methods' complexities, or simply the method count);
 *   CBO  coupling between objects: distinct other classes it uses or that use it (inheritance links not counted).
 * Deterministic, no AI.
 */

export interface CkClassIn {
  name: string;
  parent: string | null;
  wmc: number;
  uses: string[];
}

export interface CkInput {
  classes: CkClassIn[];
}

export interface CkRow {
  name: string;
  parent: string | null;
  dit: number;
  noc: number;
  wmc: number;
  cbo: number;
  /** Classes below it at any depth. */
  descendants: number;
  /** Names it is coupled with (uses or used by). */
  coupled: string[];
}

export interface CkResult {
  input: CkInput;
  rows: CkRow[];
  maxDit: number;
  maxNoc: number;
  maxWmc: number;
  maxCbo: number;
  avgWmc: number;
  avgCbo: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showCk = s4;

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,15}$/;

export function parseCk(text: string): { values?: CkInput; error?: string } {
  const lines = text
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { error: 'Enter one class per line, like Dog : Animal ; 5 ; Bowl.' };
  if (lines.length > 12) return { error: 'Use at most 12 classes.' };
  const classes: CkClassIn[] = [];
  for (const line of lines) {
    const parts = line.split(';').map((p) => p.trim());
    if (parts.length > 3) return { error: `“${line}” has too many parts: use Name : Parent ; WMC ; used classes.` };
    const head = parts[0]!.split(':').map((p) => p.trim());
    if (head.length > 2) return { error: `“${parts[0]}”: a class has at most one parent here (Name : Parent).` };
    const name = head[0]!;
    if (!NAME.test(name)) return { error: `“${name || line}” is not a class name: start with a letter, then letters, digits or _ (at most 16).` };
    const parent = head.length === 2 ? head[1]! : null;
    if (parent !== null && !NAME.test(parent)) return { error: `“${parent}”, the parent of ${name}, is not a class name.` };
    if (parent === name) return { error: `${name} cannot be its own parent.` };
    let wmc = 0;
    if (parts.length >= 2 && parts[1] !== '') {
      const v = Number(parts[1]);
      if (!Number.isInteger(v) || v < 0 || v > 200) return { error: `The WMC of ${name} must be a whole number from 0 to 200.` };
      wmc = v;
    }
    const uses = parts.length === 3 ? parts[2]!.split(/[,\s]+/).filter(Boolean) : [];
    for (const u of uses) {
      if (!NAME.test(u)) return { error: `“${u}”, used by ${name}, is not a class name.` };
      if (u === name) return { error: `${name} lists itself as a class it uses.` };
    }
    if (classes.some((c) => c.name === name)) return { error: `${name} is listed twice.` };
    classes.push({ name, parent, wmc, uses: [...new Set(uses)] });
  }
  const names = new Set(classes.map((c) => c.name));
  for (const c of classes) {
    if (c.parent !== null && !names.has(c.parent)) return { error: `${c.name}'s parent ${c.parent} is not in the list: add a line for it.` };
    for (const u of c.uses) if (!names.has(u)) return { error: `${c.name} uses ${u}, which is not in the list: add a line for it.` };
  }
  // No inheritance cycles.
  const byName = new Map(classes.map((c) => [c.name, c]));
  for (const c of classes) {
    const seen = new Set<string>();
    let cur: CkClassIn | undefined = c;
    while (cur && cur.parent !== null) {
      if (seen.has(cur.name)) return { error: `The inheritance loops back on itself through ${c.name}: every chain of parents must end at a root class.` };
      seen.add(cur.name);
      cur = byName.get(cur.parent);
    }
  }
  return { values: { classes } };
}

export function solveCk(input: CkInput): CkResult {
  const { classes } = input;
  const byName = new Map(classes.map((c) => [c.name, c]));
  const dit = (c: CkClassIn): number => (c.parent === null ? 0 : 1 + dit(byName.get(c.parent)!));
  const children = (name: string) => classes.filter((c) => c.parent === name);
  const desc = (name: string): number => children(name).reduce((a, ch) => a + 1 + desc(ch.name), 0);
  const rows: CkRow[] = classes.map((c) => {
    const coupled = new Set<string>(c.uses);
    for (const o of classes) if (o.uses.includes(c.name)) coupled.add(o.name);
    coupled.delete(c.name);
    const list = classes.map((x) => x.name).filter((n) => coupled.has(n));
    return { name: c.name, parent: c.parent, dit: dit(c), noc: children(c.name).length, wmc: c.wmc, cbo: list.length, descendants: desc(c.name), coupled: list };
  });
  const n = rows.length;
  const maxOf = (f: (r: CkRow) => number) => Math.max(...rows.map(f));
  const maxDit = maxOf((r) => r.dit);
  const maxNoc = maxOf((r) => r.noc);
  const maxWmc = maxOf((r) => r.wmc);
  const maxCbo = maxOf((r) => r.cbo);
  const avgWmc = rows.reduce((a, r) => a + r.wmc, 0) / n;
  const avgCbo = rows.reduce((a, r) => a + r.cbo, 0) / n;
  const who = (f: (r: CkRow) => number, m: number) => {
    const tied = rows.filter((r) => f(r) === m).map((r) => r.name);
    return tied.length === n && n > 1 ? 'every class' : tied.join(', ');
  };
  const roots = rows.filter((r) => r.parent === null).map((r) => r.name);
  const lines = [
    `${n} classes, ${roots.length === 1 ? `one root (${roots[0]})` : `${roots.length} roots (${roots.join(', ')})`}`,
    ...rows.map((r) => {
      const chain: string[] = [];
      let cur = byName.get(r.name)!;
      while (cur.parent !== null) {
        chain.push(cur.parent);
        cur = byName.get(cur.parent)!;
      }
      const up = chain.length === 0 ? 'a root' : `${r.name} → ${chain.join(' → ')}`;
      return `${r.name}: DIT ${r.dit} (${up}), NOC ${r.noc}, WMC ${r.wmc}, CBO ${r.cbo}${r.coupled.length ? ` (${r.coupled.join(', ')})` : ''}`;
    }),
    maxDit === 0 ? 'No inheritance: every class is a root, so every DIT and NOC is 0' : `Deepest: DIT ${maxDit} (${who((r) => r.dit, maxDit)}). Most children: NOC ${maxNoc} (${who((r) => r.noc, maxNoc)})`,
    `Heaviest: WMC ${maxWmc} (${who((r) => r.wmc, maxWmc)}), average ${s4(avgWmc)}. Most coupled: CBO ${maxCbo} (${who((r) => r.cbo, maxCbo)}), average ${s4(avgCbo)}`,
  ];
  const answer = `${maxDit === 0 ? 'No inheritance' : `Deepest class: ${who((r) => r.dit, maxDit)} at DIT ${maxDit}`}; most coupled: ${who((r) => r.cbo, maxCbo)} with CBO ${maxCbo}; heaviest: ${who((r) => r.wmc, maxWmc)} with WMC ${maxWmc}.`;
  return { input, rows, maxDit, maxNoc, maxWmc, maxCbo, avgWmc, avgCbo, lines, answer };
}
