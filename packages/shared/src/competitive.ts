/**
 * JEE Main and NEET practice: the chapter map (NCERT Class 11–12 syllabus) and the shared question type.
 *
 * "Often asked" marks chapters that common chapter-weightage analyses of recent papers keep listing among
 * the most repeated. It is a study hint, not a prediction: the weightage changes every year, and the
 * screen says so. Questions in this bank are ORIGINAL questions written in the pattern of past papers
 * ("PYQ-pattern"), never presented as the official questions; the official papers are linked instead.
 */
import type { QuizQuestion } from './quiz';

export type CompExam = 'jee' | 'neet';
export type CompSubject = 'physics' | 'chemistry' | 'maths' | 'biology';

export interface CompChapter {
  id: string;
  subject: CompSubject;
  name: string;
  /** Exams whose syllabus includes the chapter. */
  exams: readonly CompExam[];
  /** Listed among the most repeated chapters in common weightage analyses (varies by year). */
  often: boolean;
  /** NCERT class the chapter is taught in. */
  cls: 11 | 12;
}

const BOTH = ['jee', 'neet'] as const;
const JEE = ['jee'] as const;
const NEET = ['neet'] as const;

export const COMP_CHAPTERS: readonly CompChapter[] = [
  // Physics (both exams)
  { id: 'phy-units', subject: 'physics', name: 'Units, dimensions and errors', exams: BOTH, often: false, cls: 11 },
  { id: 'phy-kinematics', subject: 'physics', name: 'Kinematics', exams: BOTH, often: true, cls: 11 },
  { id: 'phy-nlm', subject: 'physics', name: 'Laws of motion', exams: BOTH, often: false, cls: 11 },
  { id: 'phy-wep', subject: 'physics', name: 'Work, energy and power', exams: BOTH, often: true, cls: 11 },
  { id: 'phy-rotation', subject: 'physics', name: 'Rotational motion', exams: BOTH, often: true, cls: 11 },
  { id: 'phy-gravitation', subject: 'physics', name: 'Gravitation', exams: BOTH, often: false, cls: 11 },
  { id: 'phy-matter', subject: 'physics', name: 'Properties of solids and fluids', exams: BOTH, often: false, cls: 11 },
  { id: 'phy-thermo', subject: 'physics', name: 'Thermodynamics and kinetic theory', exams: BOTH, often: true, cls: 11 },
  { id: 'phy-shm-waves', subject: 'physics', name: 'Oscillations and waves', exams: BOTH, often: false, cls: 11 },
  { id: 'phy-electrostatics', subject: 'physics', name: 'Electrostatics and capacitors', exams: BOTH, often: true, cls: 12 },
  { id: 'phy-current', subject: 'physics', name: 'Current electricity', exams: BOTH, often: true, cls: 12 },
  { id: 'phy-magnetism', subject: 'physics', name: 'Moving charges and magnetism', exams: BOTH, often: true, cls: 12 },
  { id: 'phy-emi-ac', subject: 'physics', name: 'EMI and alternating current', exams: BOTH, often: false, cls: 12 },
  { id: 'phy-optics', subject: 'physics', name: 'Ray and wave optics', exams: BOTH, often: true, cls: 12 },
  { id: 'phy-modern', subject: 'physics', name: 'Modern physics (dual nature, atoms, nuclei)', exams: BOTH, often: true, cls: 12 },
  { id: 'phy-semi', subject: 'physics', name: 'Semiconductors', exams: BOTH, often: false, cls: 12 },
  // Chemistry (both exams)
  { id: 'chem-mole', subject: 'chemistry', name: 'Mole concept and stoichiometry', exams: BOTH, often: true, cls: 11 },
  { id: 'chem-atomic', subject: 'chemistry', name: 'Atomic structure', exams: BOTH, often: false, cls: 11 },
  { id: 'chem-periodic', subject: 'chemistry', name: 'Periodic table and properties', exams: BOTH, often: false, cls: 11 },
  { id: 'chem-bonding', subject: 'chemistry', name: 'Chemical bonding', exams: BOTH, often: true, cls: 11 },
  { id: 'chem-thermo', subject: 'chemistry', name: 'Chemical thermodynamics', exams: BOTH, often: false, cls: 11 },
  { id: 'chem-equilibrium', subject: 'chemistry', name: 'Equilibrium (chemical and ionic)', exams: BOTH, often: true, cls: 11 },
  { id: 'chem-redox-electro', subject: 'chemistry', name: 'Redox and electrochemistry', exams: BOTH, often: true, cls: 12 },
  { id: 'chem-kinetics', subject: 'chemistry', name: 'Chemical kinetics', exams: BOTH, often: false, cls: 12 },
  { id: 'chem-solutions', subject: 'chemistry', name: 'Solutions', exams: BOTH, often: false, cls: 12 },
  { id: 'chem-pblock', subject: 'chemistry', name: 'p-block elements', exams: BOTH, often: true, cls: 12 },
  { id: 'chem-dfblock', subject: 'chemistry', name: 'd- and f-block elements', exams: BOTH, often: false, cls: 12 },
  { id: 'chem-coordination', subject: 'chemistry', name: 'Coordination compounds', exams: BOTH, often: true, cls: 12 },
  { id: 'chem-goc', subject: 'chemistry', name: 'General organic chemistry and hydrocarbons', exams: BOTH, often: true, cls: 11 },
  { id: 'chem-organic', subject: 'chemistry', name: 'Organic compounds with functional groups', exams: BOTH, often: true, cls: 12 },
  { id: 'chem-biomolecules', subject: 'chemistry', name: 'Biomolecules', exams: BOTH, often: false, cls: 12 },
  // Mathematics (JEE)
  { id: 'math-functions', subject: 'maths', name: 'Sets, relations and functions', exams: JEE, often: false, cls: 11 },
  { id: 'math-complex', subject: 'maths', name: 'Complex numbers', exams: JEE, often: true, cls: 11 },
  { id: 'math-quadratic', subject: 'maths', name: 'Quadratic equations', exams: JEE, often: false, cls: 11 },
  { id: 'math-sequences', subject: 'maths', name: 'Sequences and series', exams: JEE, often: true, cls: 11 },
  { id: 'math-pnc', subject: 'maths', name: 'Permutations and combinations', exams: JEE, often: false, cls: 11 },
  { id: 'math-binomial', subject: 'maths', name: 'Binomial theorem', exams: JEE, often: false, cls: 11 },
  { id: 'math-matrices', subject: 'maths', name: 'Matrices and determinants', exams: JEE, often: true, cls: 12 },
  { id: 'math-limits', subject: 'maths', name: 'Limits, continuity and differentiability', exams: JEE, often: false, cls: 12 },
  { id: 'math-derivatives', subject: 'maths', name: 'Applications of derivatives', exams: JEE, often: false, cls: 12 },
  { id: 'math-integration', subject: 'maths', name: 'Integration and areas', exams: JEE, often: true, cls: 12 },
  { id: 'math-de', subject: 'maths', name: 'Differential equations', exams: JEE, often: false, cls: 12 },
  { id: 'math-coordinate', subject: 'maths', name: 'Coordinate geometry', exams: JEE, often: true, cls: 11 },
  { id: 'math-vectors-3d', subject: 'maths', name: 'Vectors and 3D geometry', exams: JEE, often: true, cls: 12 },
  { id: 'math-probability', subject: 'maths', name: 'Probability and statistics', exams: JEE, often: true, cls: 12 },
  // Biology (NEET)
  { id: 'bio-diversity', subject: 'biology', name: 'Diversity of living organisms', exams: NEET, often: false, cls: 11 },
  { id: 'bio-plant-structure', subject: 'biology', name: 'Plant morphology and anatomy', exams: NEET, often: false, cls: 11 },
  { id: 'bio-cell', subject: 'biology', name: 'Cell structure and cell cycle', exams: NEET, often: true, cls: 11 },
  { id: 'bio-plant-phys', subject: 'biology', name: 'Plant physiology', exams: NEET, often: true, cls: 11 },
  { id: 'bio-human-phys', subject: 'biology', name: 'Human physiology', exams: NEET, often: true, cls: 11 },
  { id: 'bio-reproduction', subject: 'biology', name: 'Reproduction', exams: NEET, often: true, cls: 12 },
  { id: 'bio-genetics', subject: 'biology', name: 'Genetics and inheritance', exams: NEET, often: true, cls: 12 },
  { id: 'bio-molecular', subject: 'biology', name: 'Molecular basis of inheritance', exams: NEET, often: true, cls: 12 },
  { id: 'bio-evolution', subject: 'biology', name: 'Evolution', exams: NEET, often: false, cls: 12 },
  { id: 'bio-health', subject: 'biology', name: 'Human health and disease', exams: NEET, often: false, cls: 12 },
  { id: 'bio-biotech', subject: 'biology', name: 'Biotechnology', exams: NEET, often: true, cls: 12 },
  { id: 'bio-ecology', subject: 'biology', name: 'Ecology and environment', exams: NEET, often: true, cls: 12 },
];

/** One question of the practice bank (written or generated); same shape as a quiz question plus its place. */
export interface CompQuestion extends QuizQuestion {
  chapter: string;
  /** 'pattern' = original question in the style of past papers; never the official question text. */
  source: 'pattern' | 'generated';
}

export const COMP_EXAMS: { id: CompExam; name: string; subjects: CompSubject[]; note: string }[] = [
  { id: 'jee', name: 'JEE Main', subjects: ['physics', 'chemistry', 'maths'], note: 'Physics, Chemistry and Mathematics' },
  { id: 'neet', name: 'NEET UG', subjects: ['physics', 'chemistry', 'biology'], note: 'Physics, Chemistry and Biology' },
];

export const COMP_SUBJECT_NAMES: Record<CompSubject, string> = { physics: 'Physics', chemistry: 'Chemistry', maths: 'Mathematics', biology: 'Biology' };

export function compChapters(exam: CompExam, subject?: CompSubject): CompChapter[] {
  return COMP_CHAPTERS.filter((c) => c.exams.includes(exam) && (!subject || c.subject === subject));
}

export function compChapter(id: string): CompChapter | undefined {
  return COMP_CHAPTERS.find((c) => c.id === id);
}
