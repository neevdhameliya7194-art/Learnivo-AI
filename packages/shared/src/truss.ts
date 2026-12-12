/**
 * Plane pin-jointed trusses by the method of joints: every joint gives ΣFx = 0 and ΣFy = 0, and the
 * 2j equations are solved together for the m member forces (tension positive) and r support
 * reactions. A pin gives Rx and Ry; a roller on level ground gives Ry only. Deterministic, no AI.
 */

export const TRUSS_LIMITS = { maxJoints: 10, maxMembers: 21, maxCoord: 100, maxLoad: 10000 } as const;

export interface TrussJoint {
  name: string;
  x: number;
  y: number;
}

export interface TrussInput {
  joints: TrussJoint[];
  /** Pairs of joint indices. */
  members: [number, number][];
  supports: { joint: number; kind: 'pin' | 'roller' }[];
  loads: { joint: number; fx: number; fy: number }[];
}

export interface TrussMemberForce {
  name: string;
  a: number;
  b: number;
  length: number;
  /** Tension positive, compression negative (kN). */
  force: number;
  state: 'tension' | 'compression' | 'zero';
}

export interface TrussReaction {
  joint: number;
  name: string;
  rx: number;
  ry: number;
  kind: 'pin' | 'roller';
}

export interface TrussJointCheck {
  joint: number;
  name: string;
  terms: string[];
  sumX: number;
  sumY: number;
}

export interface TrussResult {
  input: TrussInput;
  members: TrussMemberForce[];
  reactions: TrussReaction[];
  joints: TrussJointCheck[];
  degree: { m: number; r: number; j: number };
  answer: string;
}

const NUM = /^[-−]?\d+(\.\d+)?$/;
const toNum = (s: string) => Number(s.replace('−', '-'));
const EPS = 1e-9;

/** 4 significant figures, a real minus sign, and no −0. */
export function trussNum(v: number): string {
  if (Math.abs(v) < 5e-5) return '0';
  const s = String(Number(v.toPrecision(4)));
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
}

export function parseTruss(jointsText: string, membersText: string, supportsText: string, loadsText: string): { values?: TrussInput; error?: string } {
  const joints: TrussJoint[] = [];
  const items = (t: string) =>
    t
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  for (const item of items(jointsText)) {
    const p = item.split(/\s+/);
    if (p.length !== 3 || !/^[A-Za-z]\w?$/.test(p[0]!) || !NUM.test(p[1]!) || !NUM.test(p[2]!)) return { error: `"${item}" should be a joint name and its x and y, such as A 0 0.` };
    const j = { name: p[0]!.toUpperCase(), x: toNum(p[1]!), y: toNum(p[2]!) };
    if (Math.abs(j.x) > TRUSS_LIMITS.maxCoord || Math.abs(j.y) > TRUSS_LIMITS.maxCoord) return { error: `Keep coordinates within ±${TRUSS_LIMITS.maxCoord} m.` };
    if (joints.some((o) => o.name === j.name)) return { error: `Joint ${j.name} is listed twice.` };
    if (joints.some((o) => o.x === j.x && o.y === j.y)) return { error: `Joints ${joints.find((o) => o.x === j.x && o.y === j.y)!.name} and ${j.name} are at the same point.` };
    joints.push(j);
  }
  if (joints.length < 3) return { error: 'A truss needs at least 3 joints, such as A 0 0, B 4 0, C 2 3.' };
  if (joints.length > TRUSS_LIMITS.maxJoints) return { error: `Use at most ${TRUSS_LIMITS.maxJoints} joints.` };
  const find = (n: string) => joints.findIndex((j) => j.name === n.toUpperCase());

  const members: [number, number][] = [];
  for (const item of membersText.split(/[\s,;]+/).filter(Boolean)) {
    const parts = item.includes('-') ? item.split('-') : item.length === 2 ? [item[0]!, item[1]!] : [item];
    const [a, b] = parts.map(find);
    if (parts.length !== 2 || a === undefined || b === undefined || a < 0 || b < 0) return { error: `"${item}" is not a member between two listed joints. Write AB, or A-B for longer names.` };
    if (a === b) return { error: `Member ${item} joins a joint to itself.` };
    if (members.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) return { error: `Member ${item} is listed twice.` };
    members.push([a, b]);
  }
  if (!members.length) return { error: 'List the members, such as AB BC CA.' };
  if (members.length > TRUSS_LIMITS.maxMembers) return { error: `Use at most ${TRUSS_LIMITS.maxMembers} members.` };

  const supports: TrussInput['supports'] = [];
  for (const item of items(supportsText)) {
    const p = item.split(/\s+/);
    const j = find(p[0] ?? '');
    const kind = (p[1] ?? '').toLowerCase();
    if (p.length !== 2 || j < 0 || (kind !== 'pin' && kind !== 'roller')) return { error: `"${item}" should be a joint and pin or roller, such as A pin.` };
    if (supports.some((s) => s.joint === j)) return { error: `Joint ${joints[j]!.name} has two supports.` };
    supports.push({ joint: j, kind });
  }
  if (!supports.length) return { error: 'Give the supports, such as A pin, B roller.' };

  const loads: TrussInput['loads'] = [];
  for (const item of items(loadsText)) {
    const p = item.split(/\s+/);
    const j = find(p[0] ?? '');
    if (p.length !== 3 || j < 0 || !NUM.test(p[1]!) || !NUM.test(p[2]!)) return { error: `"${item}" should be a joint and the load's x and y parts in kN, such as C 0 −10.` };
    const fx = toNum(p[1]!);
    const fy = toNum(p[2]!);
    if (Math.abs(fx) > TRUSS_LIMITS.maxLoad || Math.abs(fy) > TRUSS_LIMITS.maxLoad) return { error: `Keep each load within ±${TRUSS_LIMITS.maxLoad} kN.` };
    const same = loads.find((l) => l.joint === j);
    if (same) {
      same.fx += fx;
      same.fy += fy;
    } else loads.push({ joint: j, fx, fy });
  }
  if (!loads.some((l) => l.fx !== 0 || l.fy !== 0)) return { error: 'Give at least one load, such as C 0 −10 (10 kN downwards at C).' };

  const used = new Set(members.flat());
  const loose = joints.find((_, i) => !used.has(i));
  if (loose) return { error: `Joint ${loose.name} is not connected to any member.` };
  const m = members.length;
  const r = supports.reduce((s, x) => s + (x.kind === 'pin' ? 2 : 1), 0);
  const j = joints.length;
  if (m + r < 2 * j) return { error: `m + r = ${m} + ${r} = ${m + r} is less than 2j = ${2 * j}: the truss is a mechanism and would collapse. Add members or supports.` };
  if (m + r > 2 * j) return { error: `m + r = ${m} + ${r} = ${m + r} is more than 2j = ${2 * j}: the truss is statically indeterminate, so the method of joints alone cannot solve it. Remove a member or support.` };
  const input = { joints, members, supports, loads };
  if (!solveSystem(input)) return { error: 'm + r = 2j, but the joints and supports are arranged so the truss can still move (for example all supports in a line with the loads, or members in a straight line). It is geometrically unstable.' };
  return { values: input };
}

/** Builds and solves the 2j × 2j system; null if singular. */
function solveSystem(input: TrussInput): number[] | null {
  const { joints, members, supports, loads } = input;
  const n = joints.length * 2;
  const A = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  const add = (i: number, k: number, v: number) => {
    A[i]![k] = A[i]![k]! + v;
  };
  members.forEach(([a, b], k) => {
    const dx = joints[b]!.x - joints[a]!.x;
    const dy = joints[b]!.y - joints[a]!.y;
    const L = Math.hypot(dx, dy);
    // Tension pulls joint a towards b, and b towards a.
    add(2 * a, k, dx / L);
    add(2 * a + 1, k, dy / L);
    add(2 * b, k, -(dx / L));
    add(2 * b + 1, k, -(dy / L));
  });
  let col = members.length;
  for (const s of supports) {
    if (s.kind === 'pin') A[2 * s.joint]![col++] = 1;
    A[2 * s.joint + 1]![col++] = 1;
  }
  for (const l of loads) {
    add(2 * l.joint, n, -l.fx);
    add(2 * l.joint + 1, n, -l.fy);
  }
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(A[i]![c]!) > Math.abs(A[p]![c]!)) p = i;
    if (Math.abs(A[p]![c]!) < EPS) return null;
    [A[c], A[p]] = [A[p]!, A[c]!];
    for (let i = 0; i < n; i++) {
      if (i === c) continue;
      const f = A[i]![c]! / A[c]![c]!;
      if (f !== 0) for (let k = c; k <= n; k++) A[i]![k]! -= f * A[c]![k]!;
    }
  }
  return A.map((row, i) => row[n]! / row[i]!);
}

export function solveTruss(input: TrussInput): TrussResult {
  const { joints, members, supports, loads } = input;
  const x = solveSystem(input)!;
  const clean = (v: number) => (Math.abs(v) < 1e-7 ? 0 : v);
  const forces: TrussMemberForce[] = members.map(([a, b], k) => {
    const f = clean(x[k]!);
    return { name: `${joints[a]!.name}${joints[b]!.name}`, a, b, length: Math.hypot(joints[b]!.x - joints[a]!.x, joints[b]!.y - joints[a]!.y), force: f, state: f > 0 ? 'tension' : f < 0 ? 'compression' : 'zero' };
  });
  let col = members.length;
  const reactions: TrussReaction[] = supports.map((s) => {
    const rx = s.kind === 'pin' ? clean(x[col++]!) : 0;
    const ry = clean(x[col++]!);
    return { joint: s.joint, name: joints[s.joint]!.name, rx, ry, kind: s.kind };
  });

  const checks: TrussJointCheck[] = joints.map((jt, i) => {
    const terms: string[] = [];
    let sx = 0;
    let sy = 0;
    forces.forEach((f) => {
      if (f.a !== i && f.b !== i) return;
      const other = joints[f.a === i ? f.b : f.a]!;
      const ux = (other.x - jt.x) / f.length;
      const uy = (other.y - jt.y) / f.length;
      sx += f.force * ux;
      sy += f.force * uy;
      terms.push(`${f.name} ${f.state === 'zero' ? '0' : `${trussNum(Math.abs(f.force))} kN ${f.state === 'tension' ? 'pulls towards' : 'pushes away from'} ${other.name}`}`);
    });
    const re = reactions.find((r) => r.joint === i);
    if (re) {
      sx += re.rx;
      sy += re.ry;
      terms.push(`reaction (${trussNum(re.rx)}, ${trussNum(re.ry)})`);
    }
    const ld = loads.find((l) => l.joint === i);
    if (ld) {
      sx += ld.fx;
      sy += ld.fy;
      terms.push(`load (${trussNum(ld.fx)}, ${trussNum(ld.fy)})`);
    }
    return { joint: i, name: jt.name, terms, sumX: clean(sx), sumY: clean(sy) };
  });

  const big = forces.reduce((b, f) => (Math.abs(f.force) > Math.abs(b.force) ? f : b), forces[0]!);
  const zeros = forces.filter((f) => f.state === 'zero').map((f) => f.name);
  const reactText = reactions.map((r) => (r.kind === 'pin' ? `${r.name} (${trussNum(r.rx)}, ${trussNum(r.ry)}) kN` : `${r.name} ${trussNum(r.ry)} kN`)).join(', ');
  const answer = `Largest force: ${big.name}, ${trussNum(Math.abs(big.force))} kN ${big.state === 'zero' ? '' : big.state}`.trimEnd() + `. Reactions: ${reactText}.${zeros.length ? ` Zero-force member${zeros.length === 1 ? '' : 's'}: ${zeros.join(', ')}.` : ''}`;
  return { input, members: forces, reactions, joints: checks, degree: { m: members.length, r: reactions.reduce((s, x) => s + (x.kind === 'pin' ? 2 : 1), 0), j: joints.length }, answer };
}
