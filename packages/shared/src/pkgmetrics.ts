/**
 * Robert Martin's package metrics: afferent and efferent coupling, instability, abstractness and
 * the distance from the main sequence, with checks for the stable-dependencies and
 * acyclic-dependencies principles. Couplings count packages. Deterministic, no AI.
 */

export const PKG_LIMITS = { minPackages: 2, maxPackages: 10, maxClasses: 500 } as const;

export interface PkgIn {
  name: string;
  /** Abstract classes and interfaces, out of all classes. */
  abstract: number;
  classes: number;
  /** Packages this one uses. */
  uses: string[];
}

export interface PkgOut extends PkgIn {
  usedBy: string[];
  ca: number;
  ce: number;
  a: number;
  /** Null when nothing is coupled to the package either way. */
  i: number | null;
  /** Distance from A + I = 1. */
  d: number | null;
  zone: 'pain' | 'useless' | 'near' | 'between' | 'none';
  note: string;
}

export interface PkgResult {
  input: PkgIn[];
  packages: PkgOut[];
  /** Dependencies that point at a less stable package. */
  sdp: { from: string; to: string }[];
  /** Groups of packages that depend on each other in a circle. */
  cycles: string[][];
  meanD: number | null;
  worst: PkgOut | null;
  answer: string;
}

export const showPkg = (v: number | null): string => (v === null ? '—' : String(Number(v.toFixed(3))));

export function parsePkgMetrics(text: string): { values?: PkgIn[]; error?: string } {
  const L = PKG_LIMITS;
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < L.minPackages || lines.length > L.maxPackages) return { error: `Describe ${L.minPackages} to ${L.maxPackages} packages, one on each line.` };
  const out: PkgIn[] = [];
  for (const line of lines) {
    const m = /^([A-Za-z]\w{0,9})\s+(\d{1,3})\s*\/\s*(\d{1,3})\s*(?:(?:->|→)\s*(.*))?$/.exec(line);
    if (!m) return { error: `"${line}" should look like: Orders 2/8 -> Core, Utils (abstract classes / all classes, then what it uses).` };
    const [name, abstract, classes] = [m[1]!, Number(m[2]), Number(m[3])];
    if (classes < 1 || classes > L.maxClasses) return { error: `${name} needs 1 to ${L.maxClasses} classes.` };
    if (abstract > classes) return { error: `${name} cannot have more abstract classes (${abstract}) than classes (${classes}).` };
    if (out.some((p) => p.name === name)) return { error: `${name} is described twice.` };
    out.push({ name, abstract, classes, uses: [...new Set((m[4] ?? '').split(/[\s,]+/).filter(Boolean))] });
  }
  for (const p of out) {
    for (const u of p.uses) {
      if (u === p.name) return { error: `${p.name} cannot use itself.` };
      if (!out.some((q) => q.name === u)) return { error: `${p.name} uses ${u}, but ${u} has no line of its own.` };
    }
  }
  return { values: out };
}

export function solvePkgMetrics(input: PkgIn[]): PkgResult {
  const s = showPkg;
  const packages = input.map((p): PkgOut => {
    const usedBy = input.filter((q) => q.uses.includes(p.name)).map((q) => q.name);
    const [ca, ce] = [usedBy.length, p.uses.length];
    const a = p.abstract / p.classes;
    const i = ca + ce ? ce / (ca + ce) : null;
    const d = i === null ? null : Math.abs(a + i - 1);
    const zone = d === null ? 'none' : d <= 0.25 ? 'near' : d < 0.5 ? 'between' : a + i! < 1 ? 'pain' : 'useless';
    const why = {
      none: 'Nothing uses it and it uses nothing, so instability is not defined.',
      near: 'It is close to the main sequence: as abstract as its stability calls for.',
      between: 'It is some way off the main sequence, but in neither corner.',
      pain: 'Zone of pain: other packages lean on concrete code, so every change hurts. Put interfaces in front of it.',
      useless: 'Zone of uselessness: abstract, yet hardly anything uses it.',
    }[zone];
    return { ...p, usedBy, ca, ce, a, i, d, zone, note: `${p.name}: Ca = ${ca}, Ce = ${ce}, I = ${s(i)}, A = ${p.abstract}/${p.classes} = ${s(a)}${d === null ? '' : `, D = |${s(a)} + ${s(i)} − 1| = ${s(d)}`}. ${why}` };
  });
  const get = (n: string) => packages.find((p) => p.name === n)!;
  // Both ends of a dependency are coupled, so neither instability is null here.
  const sdp = packages.flatMap((p) => p.uses.filter((u) => get(u).i! > p.i! + 1e-12).map((to) => ({ from: p.name, to })));
  const reach = (from: string) => {
    const seen = new Set<string>();
    const todo = [...get(from).uses];
    while (todo.length) {
      const n = todo.pop()!;
      if (!seen.has(n)) {
        seen.add(n);
        todo.push(...get(n).uses);
      }
    }
    return seen;
  };
  const reaches = new Map(packages.map((p) => [p.name, reach(p.name)]));
  const cycles: string[][] = [];
  for (const p of packages) {
    if (!reaches.get(p.name)!.has(p.name) || cycles.some((c) => c.includes(p.name))) continue;
    cycles.push(packages.filter((q) => reaches.get(p.name)!.has(q.name) && reaches.get(q.name)!.has(p.name)).map((q) => q.name));
  }
  const known = packages.filter((p) => p.d !== null);
  const worst = known.reduce<PkgOut | null>((b, p) => (!b || p.d! > b.d! + 1e-12 ? p : b), null);
  const meanD = known.length ? known.reduce((q, p) => q + p.d!, 0) / known.length : null;
  return {
    input,
    packages,
    sdp,
    cycles,
    meanD,
    worst,
    answer: worst
      ? worst.d! < 1e-9
        ? 'Every package lies exactly on the main sequence, A + I = 1.'
        : `${worst.name} is farthest from the main sequence: D = ${s(worst.d)}. The average distance is ${s(meanD)}.`
      : 'No package uses another, so there is no coupling to measure.',
  };
}
