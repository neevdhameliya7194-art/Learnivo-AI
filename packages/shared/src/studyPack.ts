import { validateMindTree, type MindNode } from './mindmap';
import { parseStudyDiagram, parseStudyFigure, type StudyFigure, type StudyDiagram } from './studyDiagram';

/**
 * Learnivo's own chapter study packs (ADR-280): short notes, a formula sheet, flashcards, exam traps and
 * tips for one JEE / NEET chapter. Written at build time by one AI model and checked item by item by a
 * second one (doubtful items dropped); served as one small JSON file per chapter. Everything that comes
 * from the file is re-checked here before the app shows it.
 */
export interface StudyPack {
  overview: string;
  /** Topics, each with its notes, where numericals are asked one worked example, and where it helps a diagram. */
  sections: { title: string; points: string[]; example?: string; diagram?: StudyDiagram; figure?: StudyFigure }[];
  formulas: { name: string; tex: string; note: string }[];
  flashcards: { front: string; back: string }[];
  traps: string[];
  tips: string[];
  /** The chapter as a mind map (a tree; empty when the pack has none). */
  mindmap: MindNode[];
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const texts = (v: unknown, max: number, n: number): string[] => (Array.isArray(v) ? v.map((x) => text(x, max)).filter(Boolean).slice(0, n) : []);

/** A study pack from untrusted JSON, or null when it has too little to show. */
export function parseStudyPack(raw: unknown): StudyPack | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const sections = (Array.isArray(r.sections) ? r.sections : [])
    .map((s) => {
      if (!s || typeof s !== 'object') return null;
      const o = s as Record<string, unknown>;
      const example = text(o.example, 800);
      const diagram = parseStudyDiagram(o.diagram);
      const figure = parseStudyFigure(o.figure);
      return { title: text(o.title, 80), points: texts(o.points, 700, 14), ...(example ? { example } : {}), ...(diagram ? { diagram } : {}), ...(figure ? { figure } : {}) };
    })
    .filter((s): s is StudyPack['sections'][number] => !!s && !!s.title && s.points.length > 0)
    .slice(0, 16);
  const formulas = (Array.isArray(r.formulas) ? r.formulas : [])
    .map((f) => {
      const o = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
      return { name: text(o.name, 100), tex: text(o.tex, 300), note: text(o.note, 300) };
    })
    .filter((f) => f.name && f.tex)
    .slice(0, 40);
  const flashcards = (Array.isArray(r.flashcards) ? r.flashcards : [])
    .map((f) => {
      const o = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
      return { front: text(o.front, 240), back: text(o.back, 400) };
    })
    .filter((f) => f.front && f.back)
    .slice(0, 30);
  if (!sections.length && !flashcards.length) return null;
  const nodes = (Array.isArray(r.mindmap) ? r.mindmap : [])
    .map((n) => {
      const o = (n && typeof n === 'object' ? n : {}) as Record<string, unknown>;
      const note = text(o.note, 200);
      return { id: text(o.id, 20), label: text(o.label, 100), parentId: o.parentId === null ? null : text(o.parentId, 20), ...(note ? { note } : {}) };
    })
    .slice(0, 60);
  const mindmap = nodes.length > 1 && validateMindTree(nodes).length === 0 ? nodes : [];
  return { overview: text(r.overview, 400), sections, formulas, flashcards, traps: texts(r.traps, 300, 10), tips: texts(r.tips, 300, 6), mindmap };
}

/** How much a pack holds, for the Study tab tiles. */
export function studyPackCounts(p: StudyPack): { points: number; formulas: number; cards: number; traps: number; branches: number; examples: number; diagrams: number; figures: number } {
  return { figures: p.sections.filter((s) => s.figure).length, diagrams: p.sections.filter((s) => s.diagram).length, examples: p.sections.filter((s) => s.example).length, points: p.sections.reduce((a, s) => a + s.points.length, 0), formulas: p.formulas.length, cards: p.flashcards.length, traps: p.traps.length, branches: p.mindmap.length };
}
