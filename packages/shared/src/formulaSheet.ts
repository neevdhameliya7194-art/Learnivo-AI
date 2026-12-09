/**
 * Formula sheet (ADR-149): every formula line from a subject's notes on one page, grouped by note,
 * without repeats. Not AI: it reuses the same rules as the offline note extract (formulaLines).
 */
import { formulaLines } from './localgen';

export interface SheetSource {
  id: string;
  title: string;
  text: string;
}

export interface SheetSection {
  sourceId: string;
  title: string;
  formulas: string[];
}

const keyOf = (f: string) => f.replace(/\s+/g, '').replace(/^[-*•]+/, '').toLowerCase();

export function formulaSheet(sources: SheetSource[], perSource = 40): SheetSection[] {
  const seen = new Set<string>();
  const sections: SheetSection[] = [];
  for (const s of sources) {
    const formulas: string[] = [];
    for (const f of formulaLines(s.text, perSource)) {
      const clean = f.replace(/^\s*[-*•]\s+/, '').trim();
      const k = keyOf(clean);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      formulas.push(clean);
    }
    if (formulas.length) sections.push({ sourceId: s.id, title: s.title, formulas });
  }
  return sections;
}

/** Markdown for saving as a note, sharing or printing. */
export function formulaSheetMarkdown(title: string, sections: SheetSection[]): string {
  const parts = [`# ${title}`, ''];
  for (const s of sections) {
    parts.push(`## ${s.title}`, '');
    for (const f of s.formulas) parts.push(`- ${f}`);
    parts.push('');
  }
  return parts.join('\n').trimEnd() + '\n';
}
