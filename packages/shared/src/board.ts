/**
 * CBSE board-exam preparation, Class 8–12: the chapter map (current rationalised NCERT books) and the
 * shared question types.
 *
 * - Class 9 and 10 Mathematics and Science follow the chapter list of the rationalised NCERT books
 *   (2023-24 onwards). Chapters removed in the rationalisation (for example Class 10 "Periodic
 *   Classification of Elements" and "Sources of Energy", Class 9 "Diversity in Living Organisms") are
 *   left out.
 * - Class 8 moved to the new NCERT books ("Ganita Prakash" for Mathematics, "Curiosity" for Science).
 *   The exact chapter titles of those books are not reproduced here: the chapters are named by their
 *   topic so a student can match them to their book. UNCERTAIN: the split of topics across the new
 *   Class 8 books (and Part 1 / Part 2 of Ganita Prakash) may differ slightly from this list.
 * - Class 11 and 12 Physics, Chemistry, Mathematics and Biology reuse the JEE/NEET chapter map
 *   (competitive.ts) chapter ids, so practice for those classes draws on the same offline bank.
 *
 * `boardWeight` marks chapters that usually sit in high-mark units of the CBSE syllabus. It is a study
 * hint, not CBSE's official weightage (which is published per unit, every year, in the curriculum
 * document); the screen says so.
 */
import { COMP_CHAPTERS, type CompSubject } from './competitive';
import type { QuizQuestion } from './quiz';

export type BoardClass = 8 | 9 | 10 | 11 | 12;
export type BoardSubject = 'maths' | 'science' | CompSubject;

export interface BoardChapter {
  id: string;
  cls: BoardClass;
  subject: BoardSubject;
  name: string;
  /** Usually in a high-mark unit (hint only, not official weightage). */
  boardWeight?: boolean;
}

/** One MCQ of the board bank (written or generated); same shape as a quiz question plus its chapter. */
export interface BoardQuestion extends QuizQuestion {
  chapter: string;
  /** 'original' = written for Learnivo in NCERT style (never CBSE's own question); 'generated' = made on the device. */
  source: 'original' | 'generated';
}

/** A board-style short-answer question with a model answer and marking points for self-marking. */
export interface BoardShort {
  id: string;
  chapter: string;
  marks: 2 | 3;
  prompt: string;
  /** A model answer an examiner would give full marks to. */
  model: string;
  /** 2–4 points the marks are given for. */
  points: string[];
}

export const BOARD_CLASSES: readonly BoardClass[] = [8, 9, 10, 11, 12];

export const BOARD_SUBJECT_NAMES: Record<BoardSubject, string> = {
  maths: 'Mathematics',
  science: 'Science',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
};

/** Subjects offered for a class: Mathematics and Science up to Class 10, then PCMB. */
export function boardSubjects(cls: BoardClass): BoardSubject[] {
  return cls <= 10 ? ['maths', 'science'] : ['physics', 'chemistry', 'maths', 'biology'];
}

type Row = [id: string, name: string, weight?: 1];

function rows(cls: BoardClass, subject: BoardSubject, list: Row[]): BoardChapter[] {
  return list.map(([id, name, w]) => (w ? { id, cls, subject, name, boardWeight: true } : { id, cls, subject, name }));
}

/** Class 8: no board exam, so no weight hints. Topic names (see the note at the top). */
const CLASS8: BoardChapter[] = [
  ...rows(8, 'maths', [
    ['m8-squares', 'Squares, cubes and their roots'],
    ['m8-exponents', 'Exponents and powers'],
    ['m8-numbers', 'Number play: divisibility and patterns'],
    ['m8-algebra', 'Algebraic expressions and identities'],
    ['m8-linear', 'Linear equations in one variable'],
    ['m8-ratio', 'Ratio, percentages and proportional reasoning'],
    ['m8-quadrilaterals', 'Quadrilaterals'],
    ['m8-pythagoras', 'Baudhayana–Pythagoras theorem'],
    ['m8-area', 'Area and mensuration'],
  ]),
  ...rows(8, 'science', [
    ['s8-micro', 'Microorganisms: the invisible living world'],
    ['s8-health', 'Health and disease'],
    ['s8-electricity', 'Electricity: magnetic and heating effects'],
    ['s8-force', 'Force and pressure'],
    ['s8-particles', 'Particulate nature of matter'],
    ['s8-matter', 'Elements, compounds and mixtures'],
    ['s8-solutions', 'Solutes, solvents and solutions'],
    ['s8-light', 'Light: mirrors and lenses'],
    ['s8-sky', 'Keeping time with the sky'],
  ]),
];

const CLASS9: BoardChapter[] = [
  ...rows(9, 'maths', [
    ['m9-number', 'Number systems'],
    ['m9-poly', 'Polynomials', 1],
    ['m9-coord', 'Coordinate geometry'],
    ['m9-linear', 'Linear equations in two variables', 1],
    ['m9-euclid', "Introduction to Euclid's geometry"],
    ['m9-lines', 'Lines and angles', 1],
    ['m9-triangles', 'Triangles', 1],
    ['m9-quad', 'Quadrilaterals', 1],
    ['m9-circles', 'Circles', 1],
    ['m9-heron', "Heron's formula"],
    ['m9-surface', 'Surface areas and volumes', 1],
    ['m9-stats', 'Statistics', 1],
  ]),
  ...rows(9, 'science', [
    ['s9-matter', 'Matter in our surroundings', 1],
    ['s9-pure', 'Is matter around us pure?', 1],
    ['s9-atoms', 'Atoms and molecules', 1],
    ['s9-atom', 'Structure of the atom', 1],
    ['s9-cell', 'The fundamental unit of life', 1],
    ['s9-tissues', 'Tissues', 1],
    ['s9-motion', 'Motion', 1],
    ['s9-force', 'Force and laws of motion', 1],
    ['s9-gravitation', 'Gravitation'],
    ['s9-work', 'Work and energy'],
    ['s9-sound', 'Sound'],
    ['s9-food', 'Improvement in food resources'],
  ]),
];

const CLASS10: BoardChapter[] = [
  ...rows(10, 'maths', [
    ['m10-real', 'Real numbers'],
    ['m10-poly', 'Polynomials', 1],
    ['m10-pair', 'Pair of linear equations in two variables', 1],
    ['m10-quadratic', 'Quadratic equations', 1],
    ['m10-ap', 'Arithmetic progressions', 1],
    ['m10-triangles', 'Triangles', 1],
    ['m10-coord', 'Coordinate geometry'],
    ['m10-trig', 'Introduction to trigonometry', 1],
    ['m10-heights', 'Some applications of trigonometry'],
    ['m10-circles', 'Circles'],
    ['m10-areas', 'Areas related to circles'],
    ['m10-surface', 'Surface areas and volumes', 1],
    ['m10-stats', 'Statistics', 1],
    ['m10-prob', 'Probability'],
  ]),
  ...rows(10, 'science', [
    ['s10-reactions', 'Chemical reactions and equations', 1],
    ['s10-acids', 'Acids, bases and salts', 1],
    ['s10-metals', 'Metals and non-metals', 1],
    ['s10-carbon', 'Carbon and its compounds', 1],
    ['s10-life', 'Life processes', 1],
    ['s10-control', 'Control and coordination'],
    ['s10-reproduce', 'How do organisms reproduce?', 1],
    ['s10-heredity', 'Heredity'],
    ['s10-light', 'Light: reflection and refraction', 1],
    ['s10-eye', 'The human eye and the colourful world'],
    ['s10-electricity', 'Electricity', 1],
    ['s10-magnetic', 'Magnetic effects of electric current'],
    ['s10-environment', 'Our environment'],
  ]),
];

/**
 * Class 11–12 chapters that usually sit in high-mark units of the CBSE syllabus (a hint: e.g. Class 12
 * Calculus, Optics, Electrostatics, Genetics and Evolution, Reproduction; Class 11 Mechanics, Human and
 * Plant Physiology). Different from the JEE/NEET "often asked" flag.
 */
const SENIOR_WEIGHT = new Set([
  'phy-kinematics', 'phy-nlm', 'phy-wep', 'phy-rotation', 'phy-thermo',
  'phy-electrostatics', 'phy-current', 'phy-magnetism', 'phy-optics',
  'chem-bonding', 'chem-equilibrium', 'chem-goc', 'chem-thermo',
  'chem-redox-electro', 'chem-organic', 'chem-solutions',
  'math-functions', 'math-sequences', 'math-coordinate',
  'math-integration', 'math-derivatives', 'math-vectors-3d', 'math-matrices', 'math-probability',
  'bio-cell', 'bio-plant-phys', 'bio-human-phys',
  'bio-reproduction', 'bio-genetics', 'bio-molecular', 'bio-biotech',
]);

const SENIOR: BoardChapter[] = COMP_CHAPTERS.map((c) => {
  const base = { id: c.id, cls: c.cls, subject: c.subject, name: c.name };
  return SENIOR_WEIGHT.has(c.id) ? { ...base, boardWeight: true } : base;
});

export const BOARD_CHAPTERS: readonly BoardChapter[] = [...CLASS8, ...CLASS9, ...CLASS10, ...SENIOR];

/** Chapters of a class (and subject), in book order. */
export function boardChapters(cls: BoardClass, subject?: BoardSubject): BoardChapter[] {
  return BOARD_CHAPTERS.filter((c) => c.cls === cls && (!subject || c.subject === subject));
}

export function boardChapter(id: string): BoardChapter | undefined {
  return BOARD_CHAPTERS.find((c) => c.id === id);
}

/** True for Class 11–12 chapters, whose questions come from the JEE/NEET bank. */
export function isSeniorChapter(id: string): boolean {
  return COMP_CHAPTERS.some((c) => c.id === id);
}

/** The student's class from a profile grade ('8'…'12'); Dropper and unknown grades fall back to `fallback`. */
export function boardClassOf(grade: string | null | undefined, fallback: BoardClass = 10): BoardClass {
  const g = Number(grade);
  return g === 8 || g === 9 || g === 10 || g === 11 || g === 12 ? g : fallback;
}
