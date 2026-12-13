/**
 * Defect removal efficiency (DRE), as in Pressman's software quality metrics.
 *   Overall:    DRE = E / (E + D)
 *     E = defects found before release (all review and test steps), D = defects found after release.
 *   Per step:   DRE_i = E_i / (E_i + E_(i+1))
 *     E_i = defects found in step i, E_(i+1) = defects found in the next step, counted as escapes
 *     from step i (after the last step, the defects found after release).
 *   Defect density = defects / KLOC (all defects, and those delivered to users).
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const DRE_LIMITS = { minSteps: 2, maxSteps: 8, maxDefects: 100000, maxName: 24, maxKloc: 100000 } as const;

export interface DreStep {
  name: string;
  found: number;
}

export interface DreInput {
  steps: DreStep[];
  /** Defects found after release. */
  field: number;
  /** Size in thousands of lines of code. */
  kloc: number;
}

export interface DreStepResult {
  name: string;
  found: number;
  /** Defects found in the next step (or after release for the last step). */
  next: number;
  /** DRE of this step as a fraction, or null when it and the next step found nothing. */
  dre: number | null;
}

export interface DreResult {
  input: DreInput;
  rows: DreStepResult[];
  /** Defects found before release. */
  before: number;
  total: number;
  /** Overall DRE as a fraction, or null when there were no defects at all. */
  dre: number | null;
  /** Index of the step with the lowest DRE (null when no step has one). */
  weakest: number | null;
  density: number;
  deliveredDensity: number;
  steps: string[];
  answer: string;
}

/** A fraction as a percentage with 4 significant figures. */
export function drePercent(f: number): string {
  return `${sig4(f * 100)}%`;
}

export function parseDre(stepsText: string, fieldText: string, klocText: string): { values?: DreInput; error?: string } {
  const L = DRE_LIMITS;
  const lines = stepsText
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter((l) => l !== '');
  if (lines.length < L.minSteps || lines.length > L.maxSteps) return { error: 'Give 2 to 8 review or test steps, one per line, like "Design review 18".' };
  const steps: DreStep[] = [];
  for (const line of lines) {
    const m = /^(.*?)[\s:=,]+(\S+)$/.exec(line);
    if (!m || m[1]!.trim() === '') return { error: `"${line}" needs a step name and then the number of defects found, like "Unit test 25".` };
    const name = m[1]!.trim();
    if (name.length > L.maxName) return { error: `The step name "${name}" is too long: use at most 24 characters.` };
    const found = Number(m[2]);
    if (!Number.isInteger(found) || found < 0 || found > L.maxDefects) return { error: `The defects found in "${name}" must be a whole number from 0 to 100,000.` };
    if (steps.some((s) => s.name.toLowerCase() === name.toLowerCase())) return { error: `The step "${name}" appears twice: give each step a different name.` };
    steps.push({ name, found });
  }
  const fieldT = fieldText.trim();
  const field = fieldT === '' ? NaN : Number(fieldT.replace(/,/g, ''));
  if (!Number.isInteger(field) || field < 0 || field > L.maxDefects) return { error: 'The defects found after release must be a whole number from 0 to 100,000.' };
  const klocT = klocText.trim();
  const kloc = klocT === '' ? NaN : Number(klocT.replace(/,/g, ''));
  if (!Number.isFinite(kloc) || kloc <= 0 || kloc > L.maxKloc) return { error: 'The size must be more than 0 and at most 100,000 KLOC.' };
  return { values: { steps, field, kloc } };
}

export function solveDre(input: DreInput): DreResult {
  const { steps: phases, field, kloc } = input;
  const s = sig4;
  const rows: DreStepResult[] = phases.map((p, i) => {
    const next = i + 1 < phases.length ? phases[i + 1]!.found : field;
    const sum = p.found + next;
    return { name: p.name, found: p.found, next, dre: sum === 0 ? null : p.found / sum };
  });
  const before = phases.reduce((a, p) => a + p.found, 0);
  const total = before + field;
  const dre = total === 0 ? null : before / total;
  let weakest: number | null = null;
  rows.forEach((row, i) => {
    if (row.dre !== null && (weakest === null || row.dre < rows[weakest]!.dre!)) weakest = i;
  });
  const density = total / kloc;
  const deliveredDensity = field / kloc;
  const lines = [
    `Defects found before release: E = ${phases.map((p) => p.found).join(' + ')} = ${before}. Found after release: D = ${field}.`,
    dre === null
      ? 'No defects were found at all, so the overall DRE is undefined (there was nothing to remove).'
      : `Overall DRE = E / (E + D) = ${before} / (${before} + ${field}) = ${s(dre)} = ${drePercent(dre)}.`,
    ...rows.map((row, i) => {
      const later = i + 1 < rows.length ? `in ${rows[i + 1]!.name}` : 'after release';
      return row.dre === null
        ? `${row.name}: nothing was found in it or ${later}, so its DRE is undefined.`
        : `${row.name}: DRE = ${row.found} / (${row.found} + ${row.next} found ${later}) = ${drePercent(row.dre)}.`;
    }),
    `Defect density = ${total} / ${s(kloc)} KLOC = ${s(density)} per KLOC; delivered to users ${field} / ${s(kloc)} = ${s(deliveredDensity)} per KLOC.`,
    ...(weakest !== null ? [`Weakest filter: ${rows[weakest]!.name} (${drePercent(rows[weakest]!.dre!)}). Improving it catches defects earlier, where they are cheaper to fix.`] : []),
  ];
  const answer =
    dre === null
      ? `No defects found before or after release: DRE is undefined. Defect density 0 per KLOC.`
      : `DRE = ${drePercent(dre)}: ${before} of ${total} defects removed before release, ${field} escaped to users (${s(deliveredDensity)} per KLOC).`;
  return { input, rows, before, total, dre, weakest, density, deliveredDensity, steps: lines, answer };
}
