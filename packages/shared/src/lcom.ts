/**
 * Class cohesion from which attributes each method uses:
 *  - Chidamber and Kemerer's LCOM = max(P − Q, 0), where P counts method pairs that share no
 *    attribute and Q counts pairs that share at least one;
 *  - connected groups (Hitz and Montazeri's LCOM3): methods joined when they share an attribute;
 *    more than one group suggests the class could be split;
 *  - Henderson-Sellers' LCOM* = (mean over attributes of the number of methods using it − m) / (1 − m),
 *    0 when every method uses every attribute and 1 when each attribute is used by one method.
 * Deterministic, no AI.
 */

export const LCOM_LIMITS = { minMethods: 2, maxMethods: 12, maxAttributes: 12 } as const;

export interface LcomMethod {
  name: string;
  uses: string[];
}

export interface LcomInput {
  methods: LcomMethod[];
}

export interface LcomPair {
  a: string;
  b: string;
  shared: string[];
}

export interface LcomResult {
  input: LcomInput;
  attributes: string[];
  /** Methods using each attribute, in attribute order. */
  usedBy: number[];
  pairs: LcomPair[];
  P: number;
  Q: number;
  ck: number;
  /** Group number (0-based) of every method, in input order. */
  group: number[];
  groups: string[][];
  /** Henderson-Sellers LCOM*, between 0 and 1. */
  hs: number;
  lines: string[];
  answer: string;
}

export const lcomSig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v).toString().replace('-', '−');
};

const NAME = /^[A-Za-z_][A-Za-z0-9_]*(\(\))?$/;

export function parseLcom(text: string): { values?: LcomInput; error?: string } {
  const parts = text
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < LCOM_LIMITS.minMethods) return { error: `List at least ${LCOM_LIMITS.minMethods} methods, one per line or separated by semicolons, as method: attribute, attribute.` };
  if (parts.length > LCOM_LIMITS.maxMethods) return { error: `Use at most ${LCOM_LIMITS.maxMethods} methods.` };
  const methods: LcomMethod[] = [];
  const seen = new Set<string>();
  const attrs = new Set<string>();
  for (const p of parts) {
    const colon = p.indexOf(':');
    if (colon < 0) return { error: `"${p}" needs a colon after the method name, as method: attribute, attribute (leave the list empty if it uses none).` };
    const rawName = p.slice(0, colon).trim();
    if (!NAME.test(rawName)) return { error: `"${rawName || p}" is not a method name: use letters, digits and underscores, starting with a letter.` };
    const name = rawName.replace(/\(\)$/, '');
    if (seen.has(name)) return { error: `The method ${name} is listed twice.` };
    seen.add(name);
    const uses: string[] = [];
    for (const raw of p
      .slice(colon + 1)
      .split(/[\s,]+/)
      .filter(Boolean)) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(raw)) return { error: `In ${name}, "${raw}" is not an attribute name: use letters, digits and underscores, starting with a letter.` };
      if (!uses.includes(raw)) uses.push(raw);
      attrs.add(raw);
    }
    methods.push({ name, uses });
  }
  if (attrs.size === 0) return { error: 'No method uses an attribute, so cohesion cannot be measured. Add the attributes each method reads or writes.' };
  if (attrs.size > LCOM_LIMITS.maxAttributes) return { error: `Use at most ${LCOM_LIMITS.maxAttributes} different attributes.` };
  return { values: { methods } };
}

export function solveLcom(input: LcomInput): LcomResult {
  const { methods } = input;
  const m = methods.length;
  const attributes: string[] = [];
  for (const mm of methods) for (const u of mm.uses) if (!attributes.includes(u)) attributes.push(u);
  const a = attributes.length;
  const usedBy = attributes.map((at) => methods.filter((mm) => mm.uses.includes(at)).length);
  const pairs: LcomPair[] = [];
  for (let i = 0; i < m; i++)
    for (let j = i + 1; j < m; j++) pairs.push({ a: methods[i]!.name, b: methods[j]!.name, shared: methods[i]!.uses.filter((u) => methods[j]!.uses.includes(u)) });
  const Q = pairs.filter((p) => p.shared.length > 0).length;
  const P = pairs.length - Q;
  const ck = Math.max(P - Q, 0);
  // Connected groups by union-find over shared attributes.
  const parent = methods.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  for (let i = 0; i < m; i++)
    for (let j = i + 1; j < m; j++)
      if (methods[i]!.uses.some((u) => methods[j]!.uses.includes(u))) {
        const ri = find(i);
        const rj = find(j);
        if (ri !== rj) parent[Math.max(ri, rj)] = Math.min(ri, rj);
      }
  const roots: number[] = [];
  const group = methods.map((_, i) => {
    const r = find(i);
    if (!roots.includes(r)) roots.push(r);
    return roots.indexOf(r);
  });
  const groups = roots.map((_, g) => methods.filter((__, i) => group[i] === g).map((mm) => mm.name));
  const meanUse = usedBy.reduce((s, v) => s + v, 0) / a;
  const hs = (meanUse - m) / (1 - m) + 0;
  const s = lcomSig;
  const lines = [
    `${m} methods and ${a} attributes, so ${m} × ${m - 1} / 2 = ${pairs.length} method pairs.`,
    `Pairs sharing no attribute P = ${P}; pairs sharing at least one Q = ${Q}.`,
    `CK LCOM = max(P − Q, 0) = max(${P} − ${Q}, 0) = ${ck}.`,
    `Methods joined by shared attributes form ${groups.length} group${groups.length === 1 ? '' : 's'}: ${groups.map((g) => `{${g.join(', ')}}`).join(', ')}.`,
    `Methods using each attribute: ${attributes.map((at, i) => `${at} ${usedBy[i]}`).join(', ')}; mean ${s(meanUse)}.`,
    `Henderson-Sellers LCOM* = (${s(meanUse)} − ${m}) / (1 − ${m}) = ${s(hs)} (0 = fully cohesive, 1 = no sharing).`,
  ];
  const verdict =
    groups.length > 1
      ? `the methods fall into ${groups.length} separate groups, so the class does more than one job and could be split along them.`
      : ck === 0
        ? 'every method is connected through shared attributes, so the class is cohesive.'
        : 'the methods still form one connected group, so splitting would cut shared data; the class is only loosely cohesive.';
  const answer = `LCOM = max(${P} − ${Q}, 0) = ${ck}; ${verdict}`;
  return { input, attributes, usedBy, pairs, P, Q, ck, group, groups, hs, lines, answer };
}
