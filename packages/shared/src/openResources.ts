/**
 * Free study resources (ADR: free resources library).
 *
 * A hand-checked list of free courses and textbooks for each study area. Learnivo only LINKS to them:
 * nothing is copied into the app. Every entry names its provider and its licence as stated on the
 * provider's own site (checked 2026-12-11). `open` is true only when that licence lets anyone reuse
 * and share the material (Creative Commons and similar); "Free to read online" means the author
 * lets anyone read it for free but keeps the copyright.
 *
 * Areas match the Visual Lab subjects, so each area can lead to its labs and lab practice.
 */

export type ResourceKind = 'Course' | 'Textbook' | 'Lecture videos';

export interface OpenResource {
  id: string;
  title: string;
  provider: string;
  url: string;
  kind: ResourceKind;
  /** Licence as the provider states it, e.g. "CC BY-NC-SA 4.0" or "Free to read online". */
  licence: string;
  /** True when the licence allows reuse and sharing (Creative Commons and similar). */
  open: boolean;
  /** One line: what it is good for. */
  note: string;
}

export interface StudyArea {
  id: string;
  name: string;
  /** The Visual Lab subject tag for this area. */
  labTag: string;
  /** Lab-practice subject names (PRACTICE_TOPICS[].subject) that belong to this area. */
  practiceSubjects: string[];
  /** Lower-case words that identify a student's own subject name as this area. */
  keywords: string[];
  resources: OpenResource[];
}

const NPTEL = 'NPTEL (IITs and IISc)';
const NPTEL_LICENCE = 'CC BY-NC-SA';
const OCW = 'MIT OpenCourseWare';
const OCW_LICENCE = 'CC BY-NC-SA 4.0';
const FREE = 'Free to read online';

const nptel = (id: string, title: string, note: string): OpenResource => ({
  id: `nptel-${id}`,
  title,
  provider: NPTEL,
  url: `https://nptel.ac.in/courses/${id}`,
  kind: 'Lecture videos',
  licence: NPTEL_LICENCE,
  open: true,
  note,
});

const ocw = (slug: string, title: string, note: string): OpenResource => ({
  id: `ocw-${slug.split('-').slice(0, 2).join('-')}`,
  title,
  provider: OCW,
  url: `https://ocw.mit.edu/courses/${slug}/`,
  kind: 'Course',
  licence: OCW_LICENCE,
  open: true,
  note,
});

const book = (id: string, title: string, provider: string, url: string, licence: string, note: string): OpenResource => ({
  id,
  title,
  provider,
  url,
  kind: 'Textbook',
  licence,
  open: licence !== FREE,
  note,
});

const openstax = (slug: string, title: string, licence: 'CC BY 4.0' | 'CC BY-NC-SA 4.0', note: string): OpenResource =>
  book(`openstax-${slug}`, title, 'OpenStax (Rice University)', `https://openstax.org/details/books/${slug}`, licence, note);

export const STUDY_AREAS: StudyArea[] = [
  {
    id: 'dsa',
    name: 'Data structures and algorithms',
    labTag: 'DSA',
    practiceSubjects: ['Data Structures', 'Algorithms'],
    keywords: ['data structure', 'algorithm', 'dsa', 'daa', 'programming'],
    resources: [
      nptel('106102064', 'Data Structures and Algorithms', 'Classic IIT Delhi lectures: lists, trees, heaps, hashing, sorting and graphs.'),
      nptel('106106131', 'Design and Analysis of Algorithms', 'Greedy, divide and conquer, dynamic programming and graph algorithms.'),
      nptel('106106145', 'Programming, Data Structures and Algorithms using Python', 'A gentler start if you are new to coding.'),
      ocw('6-006-introduction-to-algorithms-spring-2020', 'Introduction to Algorithms (6.006)', 'Lecture notes, problem sets and exams with solutions.'),
      book('erickson-algorithms', 'Algorithms', 'Jeff Erickson (University of Illinois)', 'https://jeffe.cs.illinois.edu/teaching/algorithms/', 'CC BY 4.0', 'A clear, full textbook on recursion, DP, graphs and NP-hardness.'),
      book('open-data-structures', 'Open Data Structures', 'Pat Morin (Carleton University)', 'https://opendatastructures.org/', 'CC BY 2.5', 'Each structure explained with working code and its running times.'),
    ],
  },
  {
    id: 'os',
    name: 'Operating systems',
    labTag: 'Operating systems',
    practiceSubjects: ['Operating Systems', 'Distributed Systems'],
    keywords: ['operating system', 'os', 'distributed'],
    resources: [
      nptel('106106144', 'Introduction to Operating Systems', 'Processes, scheduling, memory, files and concurrency (IIT Madras).'),
      nptel('106105214', 'Operating System Fundamentals', 'The same syllabus from IIT Kharagpur, with many worked examples.'),
      nptel('106106168', 'Distributed Systems', 'Clocks, consensus, replication and fault tolerance.'),
      book('ostep', 'Operating Systems: Three Easy Pieces', 'Remzi and Andrea Arpaci-Dusseau (UW–Madison)', 'https://pages.cs.wisc.edu/~remzi/OSTEP/', FREE, 'The most readable OS book: virtualisation, concurrency, persistence.'),
      ocw('6-828-operating-system-engineering-fall-2012', 'Operating System Engineering (6.828)', 'For going deeper: build parts of a real teaching OS.'),
    ],
  },
  {
    id: 'cn',
    name: 'Computer networks',
    labTag: 'Computer networks',
    practiceSubjects: ['Computer Networks'],
    keywords: ['network', 'cn', 'internet', 'tcp'],
    resources: [
      nptel('106105183', 'Computer Networks and Internet Protocol', 'Layers, TCP/IP, routing and congestion control (IIT Kharagpur).'),
      nptel('106106091', 'Computer Networks', 'A second full course, from IIT Madras.'),
      book('systems-approach', 'Computer Networks: A Systems Approach', 'Larry Peterson and Bruce Davie', 'https://book.systemsapproach.org/', 'CC BY 4.0', 'A respected textbook, free and openly licensed.'),
      ocw('6-829-computer-networks-fall-2002', 'Computer Networks (6.829)', 'Graduate-level notes and readings for deeper study.'),
    ],
  },
  {
    id: 'dbms',
    name: 'Database management systems',
    labTag: 'DBMS',
    practiceSubjects: ['Databases', 'Database Management Systems'],
    keywords: ['database', 'dbms', 'sql', 'rdbms'],
    resources: [
      nptel('106105175', 'Data Base Management System', 'ER models, SQL, normalisation, transactions and indexing (IIT Kharagpur).'),
      nptel('106106093', 'Database Design', 'Relational design and normal forms (IIT Madras).'),
      nptel('106106095', 'Introduction to Database Systems and Design', 'Another full course with query processing and recovery.'),
      book('bc-database-design', 'Database Design, 2nd Edition', 'BCcampus Open Textbook Project', 'https://opentextbc.ca/dbdesign01/', FREE, 'Short, beginner-friendly chapters on modelling and SQL.'),
      ocw('6-830-database-systems-fall-2010', 'Database Systems (6.830)', 'How databases work inside: storage, query plans, concurrency.'),
    ],
  },
  {
    id: 'coa',
    name: 'Computer organisation and architecture',
    labTag: 'Computer organisation',
    practiceSubjects: ['Computer Organisation'],
    keywords: ['organisation', 'organization', 'architecture', 'coa', 'microprocessor', 'cao'],
    resources: [
      nptel('106103068', 'Computer Organization and Architecture', 'Instruction sets, pipelining, memory hierarchy and I/O (IIT Guwahati).'),
      nptel('106105163', 'Computer Architecture and Organization', 'A second course with many numericals (IIT Kharagpur).'),
      ocw('6-004-computation-structures-spring-2017', 'Computation Structures (6.004)', 'From gates to a working processor, with worked problems.'),
      book('nand2tetris', 'Nand to Tetris', 'Noam Nisan and Shimon Schocken', 'https://www.nand2tetris.org/', FREE, 'Build a computer from logic gates up, one project at a time.'),
    ],
  },
  {
    id: 'digital',
    name: 'Digital logic',
    labTag: 'Digital logic',
    practiceSubjects: ['Digital Logic', 'Digital Electronics'],
    keywords: ['digital', 'logic design', 'switching', 'stld', 'dld'],
    resources: [
      nptel('108105132', 'Digital Electronic Circuits', 'Boolean algebra, combinational and sequential circuits (IIT Kharagpur).'),
      nptel('108105113', 'Digital Circuits', 'Another full course with many design examples.'),
      book('wikibooks-digital-circuits', 'Digital Circuits', 'Wikibooks', 'https://en.wikibooks.org/wiki/Digital_Circuits', 'CC BY-SA 4.0', 'Short reference pages on gates, K-maps, flip-flops and counters.'),
      ocw('6-111-introductory-digital-systems-laboratory-spring-2006', 'Introductory Digital Systems Laboratory (6.111)', 'Lab-style notes on designing real digital systems.'),
    ],
  },
  {
    id: 'circuits',
    name: 'Circuits and electrical engineering',
    labTag: 'Circuits',
    practiceSubjects: ['Basic Electrical Engineering', 'Circuit Theory'],
    keywords: ['circuit', 'electrical', 'bee', 'network theory', 'electronics'],
    resources: [
      nptel('108105112', 'Fundamentals of Electrical Engineering', 'DC and AC circuits, machines and measurements (IIT Kharagpur).'),
      nptel('108102042', 'Circuit Theory', 'Network theorems, transients and two-port networks (IIT Delhi).'),
      nptel('108106075', 'Networks and Systems', 'Circuit analysis with Laplace transforms (IIT Madras).'),
      ocw('6-002-circuits-and-electronics-spring-2007', 'Circuits and Electronics (6.002)', 'Lumped circuits, amplifiers and transients with problem sets.'),
      openstax('university-physics-volume-2', 'University Physics Volume 2', 'CC BY-NC-SA 4.0', 'Electricity and magnetism background for circuits.'),
    ],
  },
  {
    id: 'signals',
    name: 'Signals and control systems',
    labTag: 'Signals and control',
    practiceSubjects: ['Signals and Systems', 'Control Systems'],
    keywords: ['signal', 'signal processing', 'control', 'dsp'],
    resources: [
      nptel('108104100', 'Principles of Signals and Systems', 'Convolution, Fourier, Laplace and z-transforms (IIT Kanpur).'),
      nptel('108102043', 'Control Engineering', 'Transfer functions, stability, root locus and frequency response (IIT Delhi).'),
      nptel('107106081', 'Control Systems', 'A second control course, from IIT Madras.'),
      ocw('6-003-signals-and-systems-fall-2011', 'Signals and Systems (6.003)', 'Lecture notes and solved problem sets.'),
      book('think-dsp', 'Think DSP', 'Allen Downey (Green Tea Press)', 'https://greenteapress.com/wp/think-dsp/', FREE, 'Signal processing learned by writing small Python programs.'),
    ],
  },
  {
    id: 'toc',
    name: 'Automata and compilers',
    labTag: 'Automata and compilers',
    practiceSubjects: ['Theory of Computation'],
    keywords: ['automata', 'computation', 'toc', 'flat', 'compiler', 'formal language'],
    resources: [
      nptel('106106049', 'Theory of Automata, Formal Languages and Computation', 'DFA, NFA, grammars, Turing machines and decidability (IIT Madras).'),
      ocw('6-045j-automata-computability-and-complexity-spring-2011', 'Automata, Computability, and Complexity (6.045J)', 'Notes and problem sets on the same syllabus.'),
      ocw('6-035-computer-language-engineering-spring-2010', 'Computer Language Engineering (6.035)', 'How compilers are built: parsing to code generation.'),
      book('maheshwari-smid-toc', 'Introduction to Theory of Computation', 'Anil Maheshwari and Michiel Smid (Carleton University)', 'https://cglab.ca/~michiel/TheoryOfComputation/', 'CC BY-SA 4.0', 'A compact textbook with exercises.'),
      book('crafting-interpreters', 'Crafting Interpreters', 'Robert Nystrom', 'https://craftinginterpreters.com/', FREE, 'Build a full language interpreter, step by step.'),
    ],
  },
  {
    id: 'discrete',
    name: 'Discrete mathematics',
    labTag: 'Discrete maths',
    practiceSubjects: ['Discrete Mathematics'],
    keywords: ['discrete', 'discrete math', 'combinatorics', 'graph theory', 'dms'],
    resources: [
      nptel('106106183', 'Discrete Mathematics', 'Logic, sets, relations, counting and graphs (IIT Madras).'),
      nptel('106103205', 'Discrete Mathematics (IIT Guwahati)', 'The same syllabus with a different teacher.'),
      ocw('6-042j-mathematics-for-computer-science-fall-2010', 'Mathematics for Computer Science (6.042J)', 'Proofs, number theory, graphs, counting and probability.'),
      book('levin-discrete', 'Discrete Mathematics: An Open Introduction', 'Oscar Levin (University of Northern Colorado)', 'https://discrete.openmathbooks.org/', 'CC BY-NC-SA 4.0', 'Friendly textbook with many exercises and hints.'),
    ],
  },
  {
    id: 'maths',
    name: 'Engineering mathematics',
    labTag: 'Maths',
    practiceSubjects: ['Engineering Mathematics', 'Linear Algebra'],
    keywords: ['math', 'maths', 'mathematics', 'calculus', 'linear algebra', 'matrices', 'differential', 'numerical'],
    resources: [
      nptel('111106051', 'Linear Algebra', 'Vector spaces, matrices, eigenvalues (IIT Madras).'),
      ocw('18-06-linear-algebra-spring-2010', 'Linear Algebra (18.06)', 'Gilbert Strang’s famous course: lectures, notes and exams.'),
      openstax('calculus-volume-1', 'Calculus Volume 1', 'CC BY-NC-SA 4.0', 'Limits, derivatives and integrals.'),
      openstax('calculus-volume-2', 'Calculus Volume 2', 'CC BY-NC-SA 4.0', 'Integration techniques, sequences and series.'),
      openstax('calculus-volume-3', 'Calculus Volume 3', 'CC BY-NC-SA 4.0', 'Multivariable and vector calculus.'),
      book('hefferon-linear-algebra', 'Linear Algebra', 'Jim Hefferon', 'https://hefferon.net/linearalgebra/', FREE, 'A full textbook with answers to the exercises.'),
    ],
  },
  {
    id: 'probability',
    name: 'Probability and statistics',
    labTag: 'Probability and statistics',
    practiceSubjects: ['Probability and Statistics'],
    keywords: ['probability', 'statistic', 'random'],
    resources: [
      nptel('111105041', 'Probability and Statistics', 'Random variables, distributions, estimation and tests (IIT Kharagpur).'),
      nptel('111104079', 'Probability Theory and Applications', 'A second course with more applications.'),
      ocw('18-05-introduction-to-probability-and-statistics-spring-2022', 'Introduction to Probability and Statistics (18.05)', 'Readings, class problems and exams with solutions.'),
      openstax('introductory-statistics-2e', 'Introductory Statistics 2e', 'CC BY-NC-SA 4.0', 'Descriptive statistics to hypothesis tests and regression.'),
      book('think-stats', 'Think Stats', 'Allen Downey (Green Tea Press)', 'https://greenteapress.com/thinkstats2/', FREE, 'Statistics learned through Python and real data.'),
    ],
  },
  {
    id: 'aiml',
    name: 'AI and machine learning',
    labTag: 'AI / ML',
    practiceSubjects: ['Machine Learning', 'Artificial Intelligence'],
    keywords: ['machine learning', 'artificial intelligence', 'ai', 'ml', 'deep learning', 'neural', 'data science'],
    resources: [
      nptel('106106139', 'Introduction to Machine Learning', 'Regression, classification, SVMs, trees and clustering (IIT Madras).'),
      nptel('106106184', 'Deep Learning', 'Neural networks, CNNs and sequence models (IIT Ropar).'),
      nptel('106105078', 'Artificial Intelligence', 'Search, logic, planning and uncertainty (IIT Kharagpur).'),
      ocw('6-036-introduction-to-machine-learning-fall-2020', 'Introduction to Machine Learning (6.036)', 'Notes and exercises from MIT’s main ML course.'),
      book('d2l', 'Dive into Deep Learning', 'Aston Zhang, Zachary Lipton, Mu Li and Alexander Smola', 'https://d2l.ai/', 'CC BY-SA 4.0', 'Every idea with runnable code.'),
      book('islp', 'An Introduction to Statistical Learning', 'James, Witten, Hastie, Tibshirani and Taylor', 'https://www.statlearning.com/', FREE, 'The standard first book on ML methods; free PDF.'),
      book('mml', 'Mathematics for Machine Learning', 'Deisenroth, Faisal and Ong', 'https://mml-book.github.io/', FREE, 'The linear algebra, calculus and probability behind ML.'),
    ],
  },
  {
    id: 'se',
    name: 'Software engineering',
    labTag: 'Software engineering',
    practiceSubjects: ['Software Engineering'],
    keywords: ['software engineering', 'software', 'testing', 'project management', 'sepm'],
    resources: [
      nptel('106105182', 'Software Engineering', 'Life cycle models, requirements, design, testing (IIT Kharagpur).'),
      nptel('106105218', 'Software Project Management', 'Estimation, scheduling and risk.'),
      ocw('6-005-software-construction-spring-2016', 'Software Construction (6.005)', 'Readings on testing, specifications and design.'),
      book('swe-at-google', 'Software Engineering at Google', 'Titus Winters, Tom Manshreck and Hyrum Wright', 'https://abseil.io/resources/swe-book', 'CC BY-NC-ND 4.0', 'How a large company tests, reviews and maintains code.'),
    ],
  },
  {
    id: 'mechanics',
    name: 'Mechanics and structures',
    labTag: 'Mechanics and structures',
    practiceSubjects: ['Engineering Mechanics', 'Mechanics of Solids'],
    keywords: ['mechanics', 'statics', 'dynamics', 'solid', 'strength of materials', 'structural', 'som'],
    resources: [
      nptel('112103108', 'Engineering Mechanics', 'Statics and dynamics of particles and rigid bodies (IIT Guwahati).'),
      nptel('112106180', 'Engineering Mechanics: Statics and Dynamics', 'A second course from IIT Madras.'),
      nptel('112102284', 'Solid Mechanics', 'Stress, strain, bending and torsion (IIT Delhi).'),
      ocw('2-001-mechanics-materials-i-fall-2006', 'Mechanics and Materials I (2.001)', 'Notes and problem sets on stress and deformation.'),
      book('engineering-statics', 'Engineering Statics: Open and Interactive', 'Daniel Baker and William Haynes', 'https://engineeringstatics.org/', FREE, 'Interactive diagrams for forces, moments and trusses.'),
      openstax('university-physics-volume-1', 'University Physics Volume 1', 'CC BY-NC-SA 4.0', 'Mechanics from Newton’s laws to rotation and oscillation.'),
    ],
  },
  {
    id: 'thermo',
    name: 'Thermodynamics and fluids',
    labTag: 'Thermodynamics and fluids',
    practiceSubjects: ['Thermodynamics', 'Fluid Mechanics'],
    keywords: ['thermodynamic', 'fluid', 'fluid mechanics', 'heat', 'thermal', 'hydraulics'],
    resources: [
      nptel('112105123', 'Basic Thermodynamics', 'Laws of thermodynamics, cycles and properties (IIT Kharagpur).'),
      nptel('112103275', 'Applied Thermodynamics for Engineers', 'Power and refrigeration cycles (IIT Guwahati).'),
      nptel('112104118', 'Fluid Mechanics', 'Fluid statics, Bernoulli, pipe flow and boundary layers (IIT Kanpur).'),
      book('libretexts-mechanical', 'Mechanical Engineering bookshelf', 'LibreTexts', 'https://eng.libretexts.org/Bookshelves/Mechanical_Engineering', FREE, 'Several open thermodynamics and fluids textbooks in one place (licence on each book).'),
    ],
  },
];

/** All resources, each with its area id. */
export function allResources(): (OpenResource & { areaId: string })[] {
  return STUDY_AREAS.flatMap((a) => a.resources.map((r) => ({ ...r, areaId: a.id })));
}

export function studyArea(id: string): StudyArea | undefined {
  return STUDY_AREAS.find((a) => a.id === id);
}

/**
 * The study area a student's own subject name belongs to, or undefined.
 * Longer keyword matches win, so "Distributed operating systems" → OS and "Digital signal processing" → signals.
 */
export function matchStudyArea(subjectName: string): StudyArea | undefined {
  const name = ` ${subjectName.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  let best: { area: StudyArea; len: number } | undefined;
  for (const area of STUDY_AREAS) {
    for (const k of area.keywords) {
      // Short keywords (os, cn, ai, ml) must be whole words; longer ones may start a word ("thermodynamic" → "thermodynamics").
      const hit = k.length <= 4 ? name.includes(` ${k} `) : name.includes(` ${k}`);
      if (hit && (!best || k.length > best.len)) best = { area, len: k.length };
    }
  }
  return best?.area;
}

/** Search by words in title, provider, note, kind, licence or area name; every word must match. */
export function searchResources(query: string, areaId?: string | null): (OpenResource & { areaId: string })[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return allResources().filter((r) => {
    if (areaId && r.areaId !== areaId) return false;
    if (!words.length) return true;
    const area = studyArea(r.areaId)!;
    const hay = `${r.title} ${r.provider} ${r.note} ${r.kind} ${r.licence} ${area.name} ${area.labTag}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
