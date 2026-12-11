/**
 * Use case points (Karner, 1993): unadjusted actor weight from simple, average and complex
 * actors, unadjusted use case weight from the number of transactions in each use case, the
 * technical complexity factor TCF = 0.6 + 0.01·ΣwT·rating and the environmental factor
 * ECF = 1.4 − 0.03·ΣwE·rating, then UCP = (UAW + UUCW) × TCF × ECF and effort = UCP × hours per UCP.
 * Deterministic, no AI.
 */

export const UCP_TECH: { id: string; name: string; weight: number }[] = [
  { id: 'T1', name: 'Distributed system', weight: 2 },
  { id: 'T2', name: 'Response time or throughput goals', weight: 1 },
  { id: 'T3', name: 'End-user efficiency', weight: 1 },
  { id: 'T4', name: 'Complex internal processing', weight: 1 },
  { id: 'T5', name: 'Reusable code', weight: 1 },
  { id: 'T6', name: 'Easy to install', weight: 0.5 },
  { id: 'T7', name: 'Easy to use', weight: 0.5 },
  { id: 'T8', name: 'Portable', weight: 2 },
  { id: 'T9', name: 'Easy to change', weight: 1 },
  { id: 'T10', name: 'Concurrent', weight: 1 },
  { id: 'T11', name: 'Special security features', weight: 1 },
  { id: 'T12', name: 'Direct access for third parties', weight: 1 },
  { id: 'T13', name: 'Special user training needed', weight: 1 },
];

export const UCP_ENV: { id: string; name: string; weight: number }[] = [
  { id: 'E1', name: 'Familiar with the development process', weight: 1.5 },
  { id: 'E2', name: 'Application experience', weight: 0.5 },
  { id: 'E3', name: 'Object-oriented experience', weight: 1 },
  { id: 'E4', name: 'Lead analyst capability', weight: 0.5 },
  { id: 'E5', name: 'Motivation', weight: 1 },
  { id: 'E6', name: 'Stable requirements', weight: 2 },
  { id: 'E7', name: 'Part-time staff', weight: -1 },
  { id: 'E8', name: 'Difficult programming language', weight: -1 },
];

export interface UcpInput {
  /** Number of simple, average and complex actors. */
  actors: [number, number, number];
  /** Transactions in each use case. */
  useCases: number[];
  tech: number[];
  env: number[];
  /** Hours of effort per use case point. */
  hours: number;
}

export interface UcpResult {
  input: UcpInput;
  uaw: number;
  /** Simple, average and complex use cases. */
  ucCounts: [number, number, number];
  uucw: number;
  uucp: number;
  tFactor: number;
  tcf: number;
  eFactor: number;
  ecf: number;
  ucp: number;
  effort: number;
  steps: string[];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export const showUcp = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${String(-v)}` : String(v);
};

/** 5 for up to 3 transactions, 10 for 4 to 7, 15 for more than 7. */
export const ucpUseCaseWeight = (transactions: number): 5 | 10 | 15 => (transactions <= 3 ? 5 : transactions <= 7 ? 10 : 15);

export function parseUcp(t: { simple: string; average: string; complex: string; useCases: string; tech: string; env: string; hours: string }): { values?: UcpInput; error?: string } {
  const count = (s: string, what: string): number | string => {
    const v = s.trim();
    if (!/^\d+$/.test(v)) return `Type the number of ${what} as a whole number, like 2 (0 if there are none).`;
    if (Number(v) > 200) return `Use at most 200 ${what}.`;
    return Number(v);
  };
  const a1 = count(t.simple, 'simple actors');
  if (typeof a1 === 'string') return { error: a1 };
  const a2 = count(t.average, 'average actors');
  if (typeof a2 === 'string') return { error: a2 };
  const a3 = count(t.complex, 'complex actors');
  if (typeof a3 === 'string') return { error: a3 };
  if (a1 + a2 + a3 === 0) return { error: 'A system needs at least one actor.' };
  const ucText = t.useCases.trim();
  if (!ucText) return { error: 'Type the number of transactions in each use case, like 3 5 8.' };
  const ucParts = ucText.split(/[\s,;]+/).filter(Boolean);
  for (const p of ucParts) if (!/^\d+$/.test(p) || Number(p) < 1) return { error: `"${p}" is not a number of transactions; each use case has at least 1.` };
  if (ucParts.length > 200) return { error: 'Use at most 200 use cases.' };
  const useCases = ucParts.map(Number);
  const ratings = (s: string, n: number, what: string, first: string): number[] | string => {
    const parts = s.trim().split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== n) return `Type ${n} ${what} ratings from 0 to 5, one for each of ${first} to ${what === 'technical' ? 'T13' : 'E8'} (you typed ${parts.length}).`;
    for (const [i, p] of parts.entries()) if (!/^[0-5]$/.test(p)) return `Rating ${i + 1} of the ${what} factors ("${p}") must be a whole number from 0 to 5.`;
    return parts.map(Number);
  };
  const tech = ratings(t.tech, 13, 'technical', 'T1');
  if (typeof tech === 'string') return { error: tech };
  const env = ratings(t.env, 8, 'environmental', 'E1');
  if (typeof env === 'string') return { error: env };
  const h = t.hours.trim();
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(h) || Number(h) <= 0) return { error: 'Type the hours per use case point as a positive number, like 20.' };
  if (Number(h) > 100) return { error: 'Use at most 100 hours per use case point.' };
  return { values: { actors: [a1, a2, a3], useCases, tech, env, hours: Number(h) } };
}

export function solveUcp(input: UcpInput): UcpResult {
  const { actors, useCases, tech, env, hours } = input;
  const s = showUcp;
  const uaw = actors[0] * 1 + actors[1] * 2 + actors[2] * 3;
  const ucCounts: [number, number, number] = [0, 0, 0];
  for (const x of useCases) ucCounts[ucpUseCaseWeight(x) / 5 - 1]! += 1;
  const uucw = ucCounts[0] * 5 + ucCounts[1] * 10 + ucCounts[2] * 15;
  const uucp = uaw + uucw;
  const tFactor = UCP_TECH.reduce((sum, f, i) => sum + f.weight * tech[i]!, 0);
  const tcf = 0.6 + 0.01 * tFactor;
  const eFactor = UCP_ENV.reduce((sum, f, i) => sum + f.weight * env[i]!, 0);
  const ecf = 1.4 - 0.03 * eFactor;
  const ucp = uucp * tcf * ecf;
  const effort = ucp * hours;
  const steps = [
    `UAW = 1 × ${actors[0]} + 2 × ${actors[1]} + 3 × ${actors[2]} = ${uaw} (simple, average and complex actors).`,
    `Use cases: ${ucCounts[0]} simple (up to 3 transactions), ${ucCounts[1]} average (4 to 7), ${ucCounts[2]} complex (more than 7). UUCW = 5 × ${ucCounts[0]} + 10 × ${ucCounts[1]} + 15 × ${ucCounts[2]} = ${uucw}.`,
    `UUCP = UAW + UUCW = ${uaw} + ${uucw} = ${uucp}.`,
    `TFactor = Σ weight × rating = ${s(tFactor)}; TCF = 0.6 + 0.01 × ${s(tFactor)} = ${s(tcf)}.`,
    `EFactor = Σ weight × rating = ${s(eFactor)}; ECF = 1.4 − 0.03 × ${s(eFactor)} = ${s(ecf)}.`,
    `UCP = UUCP × TCF × ECF = ${uucp} × ${s(tcf)} × ${s(ecf)} = ${s(ucp)}.`,
    `Effort = UCP × ${s(hours)} hours = ${s(effort)} person-hours (about ${s(effort / 160)} person-months of 160 hours).`,
  ];
  return { input, uaw, ucCounts, uucw, uucp, tFactor, tcf, eFactor, ecf, ucp, effort, steps, answer: `${s(ucp)} use case points, about ${s(effort)} person-hours` };
}
