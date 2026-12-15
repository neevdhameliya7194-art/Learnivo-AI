/**
 * Two magnetically coupled coils (mutual inductance), as in basic electrical engineering:
 *   M = k √(L1 L2), 0 ≤ k ≤ 1
 *   Series aiding:    L = L1 + L2 + 2M      (current enters both dotted ends)
 *   Series opposing:  L = L1 + L2 − 2M
 *   Parallel aiding:  L = (L1 L2 − M²)/(L1 + L2 − 2M)
 *   Parallel opposing: L = (L1 L2 − M²)/(L1 + L2 + 2M)
 *   Energy stored at a total current I: W = ½ L I².
 * Two series tests measure M: M = (L_aiding − L_opposing)/4. Inductances in mH, so energy is in mJ.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export type MutualConn = 'sa' | 'so' | 'pa' | 'po';

export const MUTUAL_CONNS: readonly { id: MutualConn; name: string }[] = [
  { id: 'sa', name: 'series aiding' },
  { id: 'so', name: 'series opposing' },
  { id: 'pa', name: 'parallel aiding' },
  { id: 'po', name: 'parallel opposing' },
];

export interface MutualInput {
  L1: number;
  L2: number;
  k: number;
  /** Total current in amperes. */
  I: number;
  conn: MutualConn;
}

export interface MutualResult {
  input: MutualInput;
  M: number;
  Mmax: number;
  /** Equivalent inductance of every connection, in mH. */
  L: Record<MutualConn, number>;
  /** The chosen connection's inductance and energy (mJ). */
  Leq: number;
  energy: number;
  steps: string[];
  answer: string;
}

export const MUTUAL_EXAMPLES = [
  { label: 'Series aiding', L1: '50', L2: '200', k: '0.4', I: '2', conn: 'sa' as MutualConn },
  { label: 'Series opposing', L1: '80', L2: '20', k: '0.75', I: '1.5', conn: 'so' as MutualConn },
  { label: 'Parallel aiding', L1: '10', L2: '10', k: '0.6', I: '3', conn: 'pa' as MutualConn },
  { label: 'Perfect coupling', L1: '30', L2: '30', k: '1', I: '1', conn: 'pa' as MutualConn },
] as const;

const S = (v: number) => sig4(v);

function num(t: string, what: string) {
  const s = t.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? { v: Number(s) } : { error: `${what} must be a number.` };
}

export function parseMutual(L1: string, L2: string, k: string, I: string, conn: string): { values?: MutualInput; error?: string } {
  const a = num(L1, 'L1');
  if (a.error) return { error: a.error };
  const b = num(L2, 'L2');
  if (b.error) return { error: b.error };
  if (!(a.v! > 0) || !(b.v! > 0) || a.v! > 1e6 || b.v! > 1e6) return { error: 'L1 and L2 are positive inductances in mH, up to 1,000,000.' };
  const c = num(k, 'The coupling coefficient k');
  if (c.error) return { error: c.error };
  if (c.v! < 0 || c.v! > 1) return { error: 'The coupling coefficient k is from 0 (no coupling) to 1 (every flux line links both coils).' };
  const i = num(I, 'The current I');
  if (i.error) return { error: i.error };
  if (i.v! < 0 || i.v! > 1000) return { error: 'The current I is from 0 to 1,000 A.' };
  if (!MUTUAL_CONNS.some((x) => x.id === conn)) return { error: 'Choose a connection: series aiding, series opposing, parallel aiding or parallel opposing.' };
  return { values: { L1: a.v!, L2: b.v!, k: c.v!, I: i.v!, conn: conn as MutualConn } };
}

export function solveMutual(input: MutualInput): MutualResult {
  const { L1, L2, k, I, conn } = input;
  const Mmax = Math.sqrt(L1 * L2);
  const M = k * Mmax;
  const top = L1 * L2 - M * M;
  const denA = L1 + L2 - 2 * M;
  // Only identical, perfectly coupled coils make 0/0; then both carry half the current and L = (L + M)/2 = L.
  const degenerate = denA <= 1e-9 * (L1 + L2);
  const pa = degenerate ? (L1 + M) / 2 : Math.max(0, top) / denA;
  const L: Record<MutualConn, number> = {
    sa: L1 + L2 + 2 * M,
    so: Math.max(0, L1 + L2 - 2 * M),
    pa,
    po: Math.max(0, top) / (L1 + L2 + 2 * M),
  };
  const Leq = L[conn];
  const energy = 0.5 * Leq * I * I;
  const name = MUTUAL_CONNS.find((x) => x.id === conn)!.name;
  const steps = [
    `M = k√(L1 L2) = ${S(k)} × √(${S(L1)} × ${S(L2)}) = ${S(M)} mH. The most it can be is √(L1 L2) = ${S(Mmax)} mH, when every flux line of one coil links the other (k = 1).`,
    `Series aiding (the current enters both dotted ends, so the fluxes add): L = L1 + L2 + 2M = ${S(L1)} + ${S(L2)} + ${S(2 * M)} = ${S(L.sa)} mH.`,
    `Series opposing (it enters one dotted end and leaves the other): L = L1 + L2 − 2M = ${S(L1)} + ${S(L2)} − ${S(2 * M)} = ${S(L.so)} mH.`,
    degenerate
      ? `Parallel aiding: L1 L2 − M² and L1 + L2 − 2M are both 0, because the coils are identical and perfectly coupled. They share the current equally, so L = (L1 + M)/2 = ${S(L.pa)} mH.`
      : `Parallel aiding: L = (L1 L2 − M²)/(L1 + L2 − 2M) = ${S(top)}/${S(denA)} = ${S(L.pa)} mH.`,
    `Parallel opposing: L = (L1 L2 − M²)/(L1 + L2 + 2M) = ${S(top)}/${S(L1 + L2 + 2 * M)} = ${S(L.po)} mH.`,
    `Energy stored with ${S(I)} A flowing into the ${name} pair: W = ½ L I² = ½ × ${S(Leq)} × ${S(I)}² = ${S(energy)} mJ.`,
  ];
  const answer = `M = ${S(M)} mH, so the ${name} pair acts as ${S(Leq)} mH and stores ${S(energy)} mJ at ${S(I)} A.`;
  return { input, M, Mmax, L, Leq, energy, steps, answer };
}
