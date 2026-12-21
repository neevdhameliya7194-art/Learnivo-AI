/**
 * Study material for a PYQ chapter (ADR-280): the matching chapters of the free NCERT textbooks, linked
 * to NCERT's own PDFs (never copied). Book codes and chapter counts were checked against ncert.nic.in
 * on 2026-12-18 (rationalised books: e.g. Class 11 Physics Part I has 7 chapters, keph101–keph107).
 */
import { pyqChapter } from './pyqSyllabus';

interface NcertBook {
  code: string;
  title: string;
  cls: 11 | 12;
  /** Chapter number in the whole book of the first chapter in this part (Part II continues Part I). */
  first: number;
  count: number;
}

export const NCERT_BOOKS: readonly NcertBook[] = [
  { code: 'keph1', title: 'Physics Part I', cls: 11, first: 1, count: 7 },
  { code: 'keph2', title: 'Physics Part II', cls: 11, first: 8, count: 7 },
  { code: 'leph1', title: 'Physics Part I', cls: 12, first: 1, count: 8 },
  { code: 'leph2', title: 'Physics Part II', cls: 12, first: 9, count: 6 },
  { code: 'kech1', title: 'Chemistry Part I', cls: 11, first: 1, count: 6 },
  { code: 'kech2', title: 'Chemistry Part II', cls: 11, first: 7, count: 3 },
  { code: 'lech1', title: 'Chemistry Part I', cls: 12, first: 1, count: 5 },
  { code: 'lech2', title: 'Chemistry Part II', cls: 12, first: 6, count: 5 },
  { code: 'kemh1', title: 'Mathematics', cls: 11, first: 1, count: 14 },
  { code: 'lemh1', title: 'Mathematics Part I', cls: 12, first: 1, count: 6 },
  { code: 'lemh2', title: 'Mathematics Part II', cls: 12, first: 7, count: 7 },
  { code: 'kebo1', title: 'Biology', cls: 11, first: 1, count: 19 },
  { code: 'lebo1', title: 'Biology', cls: 12, first: 1, count: 13 },
];

/** [book code, chapter number within that PDF part, NCERT chapter title]. */
type Ref = readonly [code: string, n: number, title: string];
const R = (code: string, n: number, title: string): Ref => [code, n, title];

const NCERT: Readonly<Record<string, readonly Ref[]>> = {
  'p-units': [R('keph1', 1, 'Units and Measurement')],
  'p-1d': [R('keph1', 2, 'Motion in a Straight Line')],
  'p-2d': [R('keph1', 3, 'Motion in a Plane')],
  'p-nlm': [R('keph1', 4, 'Laws of Motion')],
  'p-wpe': [R('keph1', 5, 'Work, Energy and Power')],
  'p-com': [R('keph1', 6, 'System of Particles and Rotational Motion')],
  'p-rot': [R('keph1', 6, 'System of Particles and Rotational Motion')],
  'p-grav': [R('keph1', 7, 'Gravitation')],
  'p-solids': [R('keph2', 1, 'Mechanical Properties of Solids')],
  'p-fluids': [R('keph2', 2, 'Mechanical Properties of Fluids')],
  'p-thermal': [R('keph2', 3, 'Thermal Properties of Matter')],
  'p-thermo': [R('keph2', 4, 'Thermodynamics')],
  'p-ktg': [R('keph2', 5, 'Kinetic Theory')],
  'p-shm': [R('keph2', 6, 'Oscillations')],
  'p-waves': [R('keph2', 7, 'Waves')],
  'p-estat': [R('leph1', 1, 'Electric Charges and Fields'), R('leph1', 2, 'Electrostatic Potential and Capacitance')],
  'p-cap': [R('leph1', 2, 'Electrostatic Potential and Capacitance')],
  'p-current': [R('leph1', 3, 'Current Electricity')],
  'p-mag': [R('leph1', 4, 'Moving Charges and Magnetism')],
  'p-magmat': [R('leph1', 5, 'Magnetism and Matter')],
  'p-emi': [R('leph1', 6, 'Electromagnetic Induction')],
  'p-ac': [R('leph1', 7, 'Alternating Current')],
  'p-emw': [R('leph1', 8, 'Electromagnetic Waves')],
  'p-ray': [R('leph2', 1, 'Ray Optics and Optical Instruments')],
  'p-wave-optics': [R('leph2', 2, 'Wave Optics')],
  'p-dual': [R('leph2', 3, 'Dual Nature of Radiation and Matter')],
  'p-atoms': [R('leph2', 4, 'Atoms')],
  'p-nuclear': [R('leph2', 5, 'Nuclei')],
  'p-semi': [R('leph2', 6, 'Semiconductor Electronics')],

  'c-mole': [R('kech1', 1, 'Some Basic Concepts of Chemistry')],
  'c-atom': [R('kech1', 2, 'Structure of Atom')],
  'c-periodic': [R('kech1', 3, 'Classification of Elements and Periodicity in Properties')],
  'c-bonding': [R('kech1', 4, 'Chemical Bonding and Molecular Structure')],
  'c-thermo': [R('kech1', 5, 'Thermodynamics')],
  'c-equil': [R('kech1', 6, 'Equilibrium')],
  'c-ionic': [R('kech1', 6, 'Equilibrium')],
  'c-redox': [R('kech2', 1, 'Redox Reactions')],
  'c-goc': [R('kech2', 2, 'Organic Chemistry – Some Basic Principles and Techniques')],
  'c-hydrocarbons': [R('kech2', 3, 'Hydrocarbons')],
  'c-solutions': [R('lech1', 1, 'Solutions')],
  'c-electro': [R('lech1', 2, 'Electrochemistry')],
  'c-kinetics': [R('lech1', 3, 'Chemical Kinetics')],
  'c-dblock': [R('lech1', 4, 'The d- and f-Block Elements')],
  'c-coord': [R('lech1', 5, 'Coordination Compounds')],
  'c-halo': [R('lech2', 1, 'Haloalkanes and Haloarenes')],
  'c-alcohols': [R('lech2', 2, 'Alcohols, Phenols and Ethers')],
  'c-carbonyl': [R('lech2', 3, 'Aldehydes, Ketones and Carboxylic Acids')],
  'c-acids': [R('lech2', 3, 'Aldehydes, Ketones and Carboxylic Acids')],
  'c-amines': [R('lech2', 4, 'Amines')],
  'c-bio': [R('lech2', 5, 'Biomolecules')],

  'm-sets': [R('kemh1', 1, 'Sets'), R('kemh1', 2, 'Relations and Functions')],
  'm-functions': [R('kemh1', 2, 'Relations and Functions'), R('lemh1', 1, 'Relations and Functions')],
  'm-basic': [R('kemh1', 5, 'Linear Inequalities')],
  'm-trig': [R('kemh1', 3, 'Trigonometric Functions')],
  'm-trig-eq': [R('kemh1', 3, 'Trigonometric Functions')],
  'm-complex': [R('kemh1', 4, 'Complex Numbers and Quadratic Equations')],
  'm-quadratic': [R('kemh1', 4, 'Complex Numbers and Quadratic Equations')],
  'm-pnc': [R('kemh1', 6, 'Permutations and Combinations')],
  'm-binomial': [R('kemh1', 7, 'Binomial Theorem')],
  'm-sequences': [R('kemh1', 8, 'Sequences and Series')],
  'm-lines': [R('kemh1', 9, 'Straight Lines')],
  'm-circle': [R('kemh1', 10, 'Conic Sections')],
  'm-parabola': [R('kemh1', 10, 'Conic Sections')],
  'm-ellipse': [R('kemh1', 10, 'Conic Sections')],
  'm-hyperbola': [R('kemh1', 10, 'Conic Sections')],
  'm-limits': [R('kemh1', 12, 'Limits and Derivatives')],
  'm-stats': [R('kemh1', 13, 'Statistics')],
  'm-itf': [R('lemh1', 2, 'Inverse Trigonometric Functions')],
  'm-matrices': [R('lemh1', 3, 'Matrices')],
  'm-det': [R('lemh1', 4, 'Determinants')],
  'm-cd': [R('lemh1', 5, 'Continuity and Differentiability')],
  'm-diff': [R('lemh1', 5, 'Continuity and Differentiability')],
  'm-aod': [R('lemh1', 6, 'Application of Derivatives')],
  'm-indef': [R('lemh2', 1, 'Integrals')],
  'm-def': [R('lemh2', 1, 'Integrals')],
  'm-area': [R('lemh2', 2, 'Application of Integrals')],
  'm-de': [R('lemh2', 3, 'Differential Equations')],
  'm-vectors': [R('lemh2', 4, 'Vector Algebra')],
  'm-3d': [R('kemh1', 11, 'Introduction to Three Dimensional Geometry'), R('lemh2', 5, 'Three Dimensional Geometry')],
  'm-prob': [R('kemh1', 14, 'Probability'), R('lemh2', 7, 'Probability')],

  'b-living': [R('kebo1', 1, 'The Living World')],
  'b-classification': [R('kebo1', 2, 'Biological Classification')],
  'b-plants': [R('kebo1', 3, 'Plant Kingdom')],
  'b-animals': [R('kebo1', 4, 'Animal Kingdom')],
  'b-morph': [R('kebo1', 5, 'Morphology of Flowering Plants')],
  'b-anatomy': [R('kebo1', 6, 'Anatomy of Flowering Plants')],
  'b-animal-tissue': [R('kebo1', 7, 'Structural Organisation in Animals')],
  'b-cell': [R('kebo1', 8, 'Cell: The Unit of Life')],
  'b-biomolecules': [R('kebo1', 9, 'Biomolecules')],
  'b-division': [R('kebo1', 10, 'Cell Cycle and Cell Division')],
  'b-photosynthesis': [R('kebo1', 11, 'Photosynthesis in Higher Plants')],
  'b-respiration-plants': [R('kebo1', 12, 'Respiration in Plants')],
  'b-growth': [R('kebo1', 13, 'Plant Growth and Development')],
  'b-breathing': [R('kebo1', 14, 'Breathing and Exchange of Gases')],
  'b-circulation': [R('kebo1', 15, 'Body Fluids and Circulation')],
  'b-excretion': [R('kebo1', 16, 'Excretory Products and their Elimination')],
  'b-locomotion': [R('kebo1', 17, 'Locomotion and Movement')],
  'b-neural': [R('kebo1', 18, 'Neural Control and Coordination')],
  'b-chemical': [R('kebo1', 19, 'Chemical Coordination and Integration')],
  'b-sexual-plants': [R('lebo1', 1, 'Sexual Reproduction in Flowering Plants')],
  'b-human-repro': [R('lebo1', 2, 'Human Reproduction')],
  'b-repro-health': [R('lebo1', 3, 'Reproductive Health')],
  'b-inheritance': [R('lebo1', 4, 'Principles of Inheritance and Variation')],
  'b-molecular': [R('lebo1', 5, 'Molecular Basis of Inheritance')],
  'b-evolution': [R('lebo1', 6, 'Evolution')],
  'b-health': [R('lebo1', 7, 'Human Health and Disease')],
  'b-microbes': [R('lebo1', 8, 'Microbes in Human Welfare')],
  'b-biotech-principles': [R('lebo1', 9, 'Biotechnology: Principles and Processes')],
  'b-biotech-apps': [R('lebo1', 10, 'Biotechnology and its Applications')],
  'b-organisms': [R('lebo1', 11, 'Organisms and Populations')],
  'b-ecosystem': [R('lebo1', 12, 'Ecosystem')],
  'b-biodiversity': [R('lebo1', 13, 'Biodiversity and Conservation')],
};

export interface NcertLink {
  /** e.g. "NCERT Class 11 Physics Part I · Ch 4 Laws of Motion" */
  label: string;
  book: string;
  cls: 11 | 12;
  chapterNumber: number;
  chapterTitle: string;
  /** NCERT's own PDF of that chapter. */
  url: string;
}

/** The NCERT chapters behind a PYQ chapter; empty when the topic is not in the current NCERT books. */
export function ncertLinks(chapterId: string): NcertLink[] {
  if (!pyqChapter(chapterId)) return [];
  return (NCERT[chapterId] ?? []).map(([code, n, title]) => {
    const b = NCERT_BOOKS.find((x) => x.code === code)!;
    const number = b.first + n - 1;
    return {
      label: `NCERT Class ${b.cls} ${b.title} · Ch ${number} ${title}`,
      book: `Class ${b.cls} ${b.title}`,
      cls: b.cls,
      chapterNumber: number,
      chapterTitle: title,
      url: `https://ncert.nic.in/textbook/pdf/${code}${String(n).padStart(2, '0')}.pdf`,
    };
  });
}

/** Every NCERT reference, for tests. */
export const NCERT_REFS: Readonly<Record<string, readonly Ref[]>> = NCERT;
