/**
 * Chapter syllabus for the chapter-wise question banks (ADR-279): JEE Main, JEE Advanced and NEET.
 * Chapters follow the official syllabi (NTA's JEE Main and NEET syllabi, the IITs' JEE Advanced syllabus,
 * NCERT chapter order), at the fine level students practise by. Each chapter carries its NCERT class, a
 * unit for filtering, its topics, and a rough effort (how much there is to learn) for the importance view.
 */

export type PyqExamId = 'jee-main' | 'jee-adv' | 'neet';
export type PyqSubject = 'physics' | 'chemistry' | 'maths' | 'zoology' | 'botany';
/** 1 short, 2 medium, 3 long chapter. */
export type PyqEffort = 1 | 2 | 3;

export interface PyqChapter {
  id: string;
  subject: PyqSubject;
  name: string;
  cls: 11 | 12;
  unit: string;
  topics: readonly string[];
  effort: PyqEffort;
  /** Exams whose current syllabus includes it. */
  exams: readonly PyqExamId[];
  /** Exams that dropped it from the current syllabus (old papers still have questions on it). */
  removedFrom?: readonly PyqExamId[];
}

export interface PyqExam {
  id: PyqExamId;
  name: string;
  short: string;
  subjects: readonly PyqSubject[];
  /** Marking for a single-correct question: right, wrong. */
  marks: { right: number; wrong: number };
  /** Minutes for a full paper and its number of questions, for a test's recommended time. */
  paper: { minutes: number; questions: number };
}

export const PYQ_EXAMS: readonly PyqExam[] = [
  { id: 'jee-main', name: 'JEE Main', short: 'Main', subjects: ['physics', 'chemistry', 'maths'], marks: { right: 4, wrong: -1 }, paper: { minutes: 180, questions: 75 } },
  { id: 'jee-adv', name: 'JEE Advanced', short: 'Advanced', subjects: ['physics', 'chemistry', 'maths'], marks: { right: 3, wrong: -1 }, paper: { minutes: 180, questions: 51 } },
  { id: 'neet', name: 'NEET', short: 'NEET', subjects: ['physics', 'chemistry', 'zoology', 'botany'], marks: { right: 4, wrong: -1 }, paper: { minutes: 180, questions: 180 } },
];

export const PYQ_SUBJECT_LABEL: Record<PyqSubject, string> = { physics: 'Physics', chemistry: 'Chemistry', maths: 'Maths', zoology: 'Zoology', botany: 'Botany' };
/** Short tab labels. */
export const PYQ_SUBJECT_SHORT: Record<PyqSubject, string> = { physics: 'Phy', chemistry: 'Chem', maths: 'Math', zoology: 'Zoo', botany: 'Bot' };

export const PYQ_UNITS: Record<PyqSubject, readonly string[]> = {
  physics: ['Mechanics', 'Properties of matter', 'Heat and thermodynamics', 'Oscillations and waves', 'Electricity and magnetism', 'Optics', 'Modern physics'],
  chemistry: ['Physical chemistry', 'Inorganic chemistry', 'Organic chemistry'],
  maths: ['Algebra', 'Trigonometry', 'Coordinate geometry', 'Calculus', 'Vectors and 3D', 'Statistics and probability'],
  zoology: ['Structural organisation', 'Human physiology', 'Reproduction', 'Genetics and evolution', 'Biology in human welfare', 'Biotechnology', 'Ecology'],
  botany: ['Diversity of life', 'Cell biology', 'Plant physiology', 'Reproduction', 'Ecology'],
};

const ALL: readonly PyqExamId[] = ['jee-main', 'jee-adv', 'neet'];
const JEE: readonly PyqExamId[] = ['jee-main', 'jee-adv'];
const MAIN: readonly PyqExamId[] = ['jee-main'];
const NEET: readonly PyqExamId[] = ['neet'];

type Row = [id: string, name: string, cls: 11 | 12, unit: string, effort: PyqEffort, exams: readonly PyqExamId[], topics: string, removedFrom?: readonly PyqExamId[]];
const make = (subject: PyqSubject, rows: readonly Row[]): PyqChapter[] =>
  rows.map(([id, name, cls, unit, effort, exams, topics, removedFrom]) => ({ id, subject, name, cls, unit, effort, exams, topics: topics.split('; '), ...(removedFrom ? { removedFrom } : {}) }));

const M = 'Mechanics', PM = 'Properties of matter', HT = 'Heat and thermodynamics', OW = 'Oscillations and waves', EM = 'Electricity and magnetism', OP = 'Optics', MP = 'Modern physics';
const ADV: readonly PyqExamId[] = ['jee-adv'];
const MAIN_NEET: readonly PyqExamId[] = ['jee-main', 'neet'];
const ADV_NEET: readonly PyqExamId[] = ['jee-adv', 'neet'];
const MAIN_NEET_ = MAIN_NEET;
// Chapter names and order follow how students and question banks group JEE and NEET past papers.
const PHYSICS = make('physics', [
  ['p-math', 'Math in Physics', 11, M, 1, ALL, 'Vectors; Calculus in physics; Graphs'],
  ['p-units', 'Units & Dimensions', 11, M, 1, ALL, 'Units and dimensions; Dimensional analysis; Significant figures; Errors in measurement; Vernier and screw gauge'],
  ['p-1d', 'Motion in 1D', 11, M, 2, ALL, 'Displacement and velocity; Uniform acceleration; Motion graphs; Relative motion in 1D; Free fall'],
  ['p-2d', 'Motion in 2D', 11, M, 2, ALL, 'Projectile motion; Relative velocity; Circular motion kinematics; River and rain problems'],
  ['p-nlm', 'Laws of Motion', 11, M, 2, ALL, "Newton's laws; Free-body diagrams; Friction; Pulleys and constraints; Pseudo force; Circular dynamics"],
  ['p-wpe', 'Work Power Energy', 11, M, 2, ALL, 'Work by a force; Work-energy theorem; Potential energy; Conservation of energy; Power; Vertical circle'],
  ['p-com', 'COM & Collisions', 11, M, 2, ALL, 'Centre of mass; Momentum conservation; Elastic and inelastic collisions; Impulse; Variable mass'],
  ['p-rot', 'Rotational Motion', 11, M, 3, ALL, 'Moment of inertia; Torque; Angular momentum; Rolling motion; Rotational energy; Equilibrium of rigid bodies'],
  ['p-grav', 'Gravitation', 11, M, 2, ALL, "Newton's law of gravitation; Acceleration due to gravity; Gravitational potential; Satellites and escape speed; Kepler's laws"],
  ['p-solids', 'Properties of Solids', 11, PM, 1, ALL, "Stress and strain; Young's modulus; Bulk and shear modulus; Elastic energy"],
  ['p-fluids', 'Properties of Fluids', 11, PM, 2, ALL, "Pressure and buoyancy; Bernoulli's principle; Viscosity and Stokes' law; Surface tension; Capillarity"],
  ['p-thermal', 'Thermal Properties', 11, HT, 2, ALL, "Thermal expansion; Calorimetry; Conduction; Convection and radiation; Newton's law of cooling"],
  ['p-thermo', 'Thermodynamics', 11, HT, 2, ALL, 'First law; Thermodynamic processes; Heat engines; Second law and Carnot cycle; Specific heats'],
  ['p-ktg', 'KTG', 11, HT, 1, ALL, 'Ideal gas law; Kinetic interpretation of temperature; Degrees of freedom; Mean free path'],
  ['p-shm', 'Oscillations', 11, OW, 2, ALL, 'Simple harmonic motion; Spring-mass systems; Simple pendulum; Energy in SHM; Damped and forced oscillations'],
  ['p-waves', 'Waves & Sound', 11, OW, 2, ALL, 'Wave equation; Speed of waves; Superposition and standing waves; Strings and pipes; Beats; Doppler effect'],
  ['p-estat', 'Electrostatics', 12, EM, 3, ALL, "Coulomb's law; Electric field; Electric potential; Electric dipole; Gauss's law; Conductors"],
  ['p-cap', 'Capacitance', 12, EM, 2, ALL, 'Capacitors; Series and parallel; Dielectrics; Energy stored; RC circuits'],
  ['p-current', 'Current Electricity', 12, EM, 3, ALL, "Ohm's law and resistivity; Kirchhoff's laws; Wheatstone bridge and meter bridge; Potentiometer; Cells and EMF; Electrical power"],
  ['p-mag', 'Magnetic Effects of Current', 12, EM, 3, ALL, "Biot-Savart law; Ampère's law; Force on charges and wires; Torque on a loop; Galvanometer and conversions"],
  ['p-magmat', 'Magnetic Properties', 12, EM, 1, ALL, "Bar magnet; Earth's magnetism; Magnetic materials; Hysteresis"],
  ['p-emi', 'EMI', 12, EM, 2, ALL, "Faraday's and Lenz's laws; Motional EMF; Self and mutual inductance; Eddy currents"],
  ['p-ac', 'AC Circuits', 12, EM, 2, ALL, 'AC circuits; Phasors and impedance; Resonance; Power factor; Transformers'],
  ['p-emw', 'EM Waves', 12, EM, 1, ALL, 'Displacement current; Properties of EM waves; Electromagnetic spectrum'],
  ['p-ray', 'Ray Optics', 12, OP, 3, ALL, 'Reflection and mirrors; Refraction and lenses; Total internal reflection; Prism and dispersion; Optical instruments'],
  ['p-wave-optics', 'Wave Optics', 12, OP, 2, ALL, "Huygens' principle; Young's double slit; Diffraction; Polarisation"],
  ['p-dual', 'Dual Nature', 12, MP, 2, ALL, 'Photoelectric effect; de Broglie wavelength; Davisson-Germer experiment'],
  ['p-atoms', 'Atomic Physics', 12, MP, 1, ALL, 'Bohr model; Hydrogen spectrum; X-rays'],
  ['p-nuclear', 'Nuclear Physics', 12, MP, 2, ALL, 'Radioactivity; Nuclear binding energy; Fission and fusion'],
  ['p-semi', 'Semiconductors', 12, MP, 2, MAIN_NEET, 'Energy bands; p-n junction; Diodes and rectifiers; Zener diode; Logic gates'],
  ['p-exp', 'Experimental Physics', 12, MP, 1, ALL, 'Measuring instruments; Experiments in the syllabus; Error analysis'],
  ['p-comm', 'Communication System', 12, MP, 1, [], 'Modulation; Bandwidth; Propagation of waves', MAIN_NEET_],
]);

const PC = 'Physical chemistry', IC = 'Inorganic chemistry', OC = 'Organic chemistry';
const CHEMISTRY = make('chemistry', [
  ['c-mole', 'Mole Concept', 11, PC, 2, ALL, 'Mole and molar mass; Stoichiometry; Limiting reagent; Concentration terms; Empirical formula'],
  ['c-atom', 'Atomic Structure', 11, PC, 2, ALL, 'Bohr model; Quantum numbers; Orbitals; Electronic configuration; Photoelectric effect and de Broglie'],
  ['c-periodic', 'Periodic Table', 11, IC, 1, ALL, 'Modern periodic table; Atomic and ionic radii; Ionisation enthalpy; Electron gain enthalpy; Electronegativity'],
  ['c-bonding', 'Chemical Bonding', 11, IC, 3, ALL, 'Ionic and covalent bonds; VSEPR and shapes; Hybridisation; Molecular orbital theory; Hydrogen bonding; Dipole moment'],
  ['c-thermo', 'Thermodynamics (C)', 11, PC, 2, ALL, "Enthalpy changes; Hess's law; Entropy; Gibbs energy and spontaneity; Bond enthalpy"],
  ['c-equil', 'Chemical Equilibrium', 11, PC, 2, ALL, "Kc and Kp; Le Chatelier's principle; Reaction quotient; Degree of dissociation"],
  ['c-ionic', 'Ionic Equilibrium', 11, PC, 2, ALL, 'pH and pOH; Acids and bases; Buffers; Salt hydrolysis; Solubility product'],
  ['c-redox', 'Redox Reactions', 11, PC, 1, ALL, 'Oxidation number; Balancing redox equations; Redox titrations; Equivalent weight'],
  ['c-pblock1', 'p Block (G13-14)', 11, IC, 1, ALL, 'Boron family; Carbon family; Borax and diborane; Silicates and silicones'],
  ['c-goc', 'GOC', 11, OC, 3, ALL, 'Nomenclature; Isomerism; Inductive and resonance effects; Reaction intermediates; Acidity and basicity'],
  ['c-hydrocarbons', 'Hydrocarbons', 11, OC, 2, ALL, 'Alkanes; Alkenes; Alkynes; Aromatic hydrocarbons; Electrophilic substitution'],
  ['c-solutions', 'Solutions', 12, PC, 2, ALL, "Concentration; Raoult's law; Colligative properties; Van 't Hoff factor"],
  ['c-electro', 'Electrochemistry', 12, PC, 2, ALL, 'Electrochemical cells; Nernst equation; Conductance; Electrolysis; Batteries and corrosion'],
  ['c-kinetics', 'Chemical Kinetics', 12, PC, 2, ALL, 'Rate law and order; Integrated rate equations; Half-life; Arrhenius equation; Collision theory'],
  ['c-surface', 'Surface Chemistry', 12, PC, 1, ADV_NEET, 'Adsorption; Colloids; Catalysis', MAIN],
  ['c-pblock2', 'p Block (G15-18)', 12, IC, 2, ALL, 'Nitrogen family; Oxygen family; Halogens; Noble gases; Oxoacids'],
  ['c-dblock', 'd & f Block', 12, IC, 2, ALL, 'Transition metal properties; KMnO4 and K2Cr2O7; Lanthanoids; Actinoids'],
  ['c-coord', 'Coordination Compounds', 12, IC, 2, ALL, "Werner's theory; Nomenclature; Isomerism; Valence bond theory; Crystal field theory"],
  ['c-halo', 'Haloalkanes & Haloarenes', 12, OC, 2, ALL, 'SN1 and SN2; Elimination; Haloarenes; Polyhalogen compounds'],
  ['c-alcohols', 'Alcohols, Phenols & Ethers', 12, OC, 2, ALL, 'Preparation of alcohols; Reactions of alcohols; Phenols; Ethers'],
  ['c-carbonyl', 'Aldehydes & Ketones', 12, OC, 2, ALL, 'Preparation; Nucleophilic addition; Aldol and Cannizzaro; Named reactions; Tests'],
  ['c-acids', 'Carboxylic Acids', 12, OC, 1, ALL, 'Acidity; Preparation; Reactions; Acid derivatives'],
  ['c-amines', 'Amines', 12, OC, 2, ALL, 'Basicity; Preparation; Reactions; Diazonium salts'],
  ['c-bio', 'Biomolecules', 12, OC, 1, ALL, 'Carbohydrates; Proteins; Nucleic acids; Vitamins; Enzymes'],
  ['c-practical', 'Practical Chemistry', 12, OC, 1, ALL, 'Detection of elements; Functional group tests; Salt analysis; Titrations; Purification methods'],
  ['c-states', 'States of Matter', 11, PC, 1, ADV, 'Gas laws; Real gases; Liquids', MAIN_NEET],
  ['c-hydrogen', 'Hydrogen', 11, IC, 1, ADV, 'Hydrogen; Water and hydrogen peroxide; Hydrides', MAIN_NEET],
  ['c-sblock', 's Block', 11, IC, 1, ADV, 'Alkali metals; Alkaline earth metals; Important compounds', MAIN_NEET],
  ['c-env', 'Env. Chemistry', 11, IC, 1, [], 'Air pollution; Water pollution; Green chemistry', MAIN_NEET],
  ['c-solid', 'Solid State', 12, PC, 1, ADV, 'Unit cells; Packing; Defects', MAIN_NEET],
  ['c-metallurgy', 'Metallurgy', 12, IC, 1, ADV, 'Concentration of ores; Extraction; Refining', MAIN_NEET],
  ['c-polymers', 'Polymers', 12, OC, 1, ADV, 'Classification; Polymerisation; Important polymers', MAIN_NEET],
  ['c-everyday', 'Everyday Chemistry', 12, OC, 1, ADV, 'Drugs; Food chemicals; Soaps and detergents', MAIN_NEET],
]);

const AL = 'Algebra', TR = 'Trigonometry', CG = 'Coordinate geometry', CA = 'Calculus', V3 = 'Vectors and 3D', SP = 'Statistics and probability';
const MATHS = make('maths', [
  ['m-basic', 'Basic Math', 11, AL, 1, JEE, 'Inequalities; Modulus; Logarithms; Intervals'],
  ['m-functions', 'Functions', 11, AL, 2, JEE, 'Domain and range; Types of functions; Composite and inverse; Graph transformations'],
  ['m-trig', 'Trigonometry', 11, TR, 2, JEE, 'Trigonometric ratios; Identities; Compound and multiple angles; Range of expressions'],
  ['m-trig-eq', 'Trigonometric Equations', 11, TR, 1, ADV, 'General solutions; Equations in an interval; Inequalities', MAIN],
  ['m-triangles', 'Properties of Triangles', 11, TR, 1, ADV, 'Sine and cosine rules; Area of a triangle; Circumradius and inradius', MAIN],
  ['m-complex', 'Complex Numbers', 11, AL, 2, JEE, 'Algebra of complex numbers; Argand plane; Modulus and argument; Roots of unity'],
  ['m-quadratic', 'Quadratic Equations', 11, AL, 2, JEE, 'Roots and coefficients; Nature of roots; Location of roots; Common roots'],
  ['m-pnc', 'P&C', 11, AL, 2, JEE, 'Counting principle; Permutations; Combinations; Distributions'],
  ['m-binomial', 'Binomial Theorem', 11, AL, 1, JEE, 'General term; Middle term; Binomial coefficients; Sum of series'],
  ['m-sequences', 'Sequences & Series', 11, AL, 2, JEE, 'AP; GP; HP and means; Special series; AGP'],
  ['m-lines', 'Straight Lines', 11, CG, 2, JEE, 'Forms of a line; Angle between lines; Distance of a point; Locus; Family of lines'],
  ['m-pair-lines', 'Pair of Lines', 11, CG, 1, ADV, 'Homogeneous equations; Angle between the pair; Bisectors'],
  ['m-circle', 'Circle', 11, CG, 2, JEE, 'Equation of a circle; Tangents and normals; Chord of contact; Family of circles'],
  ['m-parabola', 'Parabola', 11, CG, 2, JEE, 'Standard parabola; Tangents and normals; Focal chord; Parametric form'],
  ['m-ellipse', 'Ellipse', 11, CG, 2, JEE, 'Standard ellipse; Eccentricity; Tangents and normals; Auxiliary circle'],
  ['m-hyperbola', 'Hyperbola', 11, CG, 1, JEE, 'Standard hyperbola; Asymptotes; Rectangular hyperbola; Tangents'],
  ['m-limits', 'Limits', 11, CA, 1, JEE, 'Standard limits; Indeterminate forms; L’Hôpital’s rule'],
  ['m-stats', 'Statistics', 11, SP, 1, JEE, 'Mean and median; Variance; Standard deviation'],
  ['m-sets', 'Sets & Relations', 11, AL, 1, JEE, 'Sets and Venn diagrams; Relations; Equivalence relations'],
  ['m-itf', 'ITF', 12, TR, 1, JEE, 'Principal values; Properties; Equations'],
  ['m-matrices', 'Matrices', 12, AL, 2, JEE, 'Types of matrices; Operations; Inverse; Rank and systems'],
  ['m-det', 'Determinants', 12, AL, 2, JEE, 'Properties; Cramer’s rule; Adjoint; Area using determinants'],
  ['m-cd', 'C&D', 12, CA, 2, JEE, 'Continuity; Differentiability; Points of discontinuity'],
  ['m-diff', 'Differentiation', 12, CA, 1, JEE, 'Rules of differentiation; Implicit and parametric; Higher derivatives'],
  ['m-aod', 'AOD', 12, CA, 3, JEE, 'Tangents and normals; Monotonicity; Maxima and minima; Rate of change; Rolle and mean value theorems'],
  ['m-indef', 'Indefinite Integration', 12, CA, 2, JEE, 'Standard integrals; Substitution; By parts; Partial fractions'],
  ['m-def', 'Definite Integration', 12, CA, 3, JEE, 'Properties; Leibniz rule; Limit as a sum; Reduction formulae'],
  ['m-area', 'Area Under Curves', 12, CA, 1, JEE, 'Area between curves; Area with lines and conics'],
  ['m-de', 'Differential Eqns', 12, CA, 2, JEE, 'Order and degree; Variable separable; Homogeneous; Linear equations'],
  ['m-vectors', 'Vector Algebra', 12, V3, 2, JEE, 'Vectors and components; Dot product; Cross product; Scalar triple product'],
  ['m-3d', '3D Geometry', 12, V3, 2, JEE, 'Direction cosines; Lines in space; Planes; Distances and angles'],
  ['m-prob', 'Probability', 12, SP, 2, JEE, "Classical probability; Conditional probability; Bayes' theorem; Random variables and binomial distribution"],
  ['m-heights', 'Heights & Distances', 11, TR, 1, [], 'Angles of elevation and depression; Problems in two and three dimensions', MAIN],
  ['m-induction', 'Math Induction', 11, AL, 1, [], 'Principle of induction; Proofs by induction', MAIN],
  ['m-reasoning', 'Mathematical Reasoning', 11, AL, 1, [], 'Statements; Logical connectives; Truth tables', MAIN],
]);

const SO = 'Structural organisation', HP = 'Human physiology', RE = 'Reproduction', GE = 'Genetics and evolution', HW = 'Biology in human welfare', BT = 'Biotechnology', EC = 'Ecology';
const ZOOLOGY = make('zoology', [
  ['b-animal-tissue', 'Structural Org in Animals', 11, SO, 1, NEET, 'Animal tissues; Cockroach; Frog; Earthworm'],
  ['b-breathing', 'Breathing & Exchange', 11, HP, 1, NEET, 'Respiratory organs; Mechanism of breathing; Gas exchange and transport; Disorders'],
  ['b-circulation', 'Body Fluids & Circulation', 11, HP, 2, NEET, 'Blood; Lymph; Human heart; Cardiac cycle; ECG; Disorders'],
  ['b-excretion', 'Excretion', 11, HP, 1, NEET, 'Nephron; Urine formation; Regulation; Disorders'],
  ['b-locomotion', 'Locomotion & Movement', 11, HP, 1, NEET, 'Muscle contraction; Skeletal system; Joints; Disorders'],
  ['b-neural', 'Neural Control', 11, HP, 2, NEET, 'Neuron and nerve impulse; Brain; Reflex action; Sense organs'],
  ['b-chemical', 'Chemical Coordination', 11, HP, 2, NEET, 'Endocrine glands; Hormones; Mechanism of hormone action'],
  ['b-human-repro', 'Human Reproduction', 12, RE, 2, NEET, 'Reproductive systems; Gametogenesis; Menstrual cycle; Fertilisation and development'],
  ['b-repro-health', 'Reproductive Health', 12, RE, 1, NEET, 'Contraception; STIs; Infertility and ART'],
  ['b-inheritance', 'Inheritance & Variation', 12, GE, 3, NEET, "Mendel's laws; Incomplete dominance; Linkage; Sex determination; Genetic disorders"],
  ['b-molecular', 'Molecular Inheritance', 12, GE, 3, NEET, 'DNA structure; Replication; Transcription; Genetic code and translation; Gene regulation; Human genome'],
  ['b-evolution', 'Evolution', 12, GE, 2, NEET, 'Origin of life; Evidence of evolution; Natural selection; Hardy-Weinberg; Human evolution'],
  ['b-health', 'Health & Diseases', 12, HW, 2, NEET, 'Pathogens and diseases; Immunity; AIDS and cancer; Drugs and alcohol'],
  ['b-microbes', 'Microbes & Welfare', 12, HW, 1, NEET, 'Household and industrial microbes; Sewage treatment; Biogas; Biocontrol and biofertilisers'],
  ['b-biotech-principles', 'Biotech Principles', 12, BT, 2, NEET, 'Restriction enzymes; Vectors; PCR; Gel electrophoresis; Recombinant DNA'],
  ['b-biotech-apps', 'Biotech Applications', 12, BT, 1, NEET, 'GM crops; Insulin and gene therapy; Transgenic animals; Ethical issues'],
  ['b-organisms', 'Organisms & Populations', 12, EC, 2, NEET, 'Population attributes; Population growth; Interactions'],
  ['b-digestion', 'Digestion & Absorption', 11, HP, 1, [], 'Digestive system; Digestion; Absorption; Disorders', NEET],
  ['b-food', 'Food Production Strategies', 12, HW, 1, [], 'Animal husbandry; Plant breeding; Tissue culture; Single-cell protein', NEET],
]);

const DL = 'Diversity of life', CB = 'Cell biology', PP = 'Plant physiology';
const BOTANY = make('botany', [
  ['b-living', 'Living World', 11, DL, 1, NEET, 'Characteristics of life; Taxonomic categories; Taxonomic aids'],
  ['b-classification', 'Bio Classification', 11, DL, 2, NEET, 'Five-kingdom classification; Monera; Protista; Fungi; Viruses and lichens'],
  ['b-plants', 'Plant Kingdom', 11, DL, 2, NEET, 'Algae; Bryophytes; Pteridophytes; Gymnosperms; Angiosperms; Life cycles'],
  ['b-animals', 'Animal Kingdom', 11, DL, 3, NEET, 'Basis of classification; Non-chordates; Chordates; Distinguishing features'],
  ['b-morph', 'Morphology of Plants', 11, DL, 2, NEET, 'Root, stem and leaf; Inflorescence; Flower; Fruit and seed; Floral formulae'],
  ['b-anatomy', 'Anatomy of Plants', 11, DL, 1, NEET, 'Tissues; Tissue systems; Dicot and monocot anatomy; Secondary growth'],
  ['b-cell', 'Cell - Unit of Life', 11, CB, 2, NEET, 'Cell theory; Prokaryotic cells; Eukaryotic cells; Cell organelles'],
  ['b-biomolecules', 'Biomolecules (B)', 11, CB, 2, NEET, 'Carbohydrates; Proteins; Lipids; Nucleic acids; Enzymes'],
  ['b-division', 'Cell Cycle & Division', 11, CB, 1, NEET, 'Cell cycle; Mitosis; Meiosis; Significance'],
  ['b-photosynthesis', 'Photosynthesis', 11, PP, 2, NEET, 'Light reactions; Calvin cycle; C4 pathway; Photorespiration; Factors affecting'],
  ['b-respiration-plants', 'Plant Respiration', 11, PP, 1, NEET, 'Glycolysis; Krebs cycle; Electron transport; Fermentation; Respiratory quotient'],
  ['b-growth', 'Plant Growth & Dev', 11, PP, 1, NEET, 'Growth phases; Plant hormones; Photoperiodism; Vernalisation'],
  ['b-sexual-plants', 'Reproduction in Plants', 12, RE, 2, NEET, 'Flower structure; Pollination; Double fertilisation; Seed and fruit; Apomixis'],
  ['b-ecosystem', 'Ecosystem', 12, EC, 1, NEET, 'Productivity; Decomposition; Energy flow; Ecological pyramids'],
  ['b-biodiversity', 'Biodiversity', 12, EC, 1, NEET, 'Patterns of biodiversity; Loss of biodiversity; In situ and ex situ conservation'],
  ['b-transport', 'Plant Transport', 11, PP, 1, [], 'Diffusion and osmosis; Water movement; Transpiration; Phloem transport', NEET],
  ['b-mineral', 'Mineral Nutrition', 11, PP, 1, [], 'Essential elements; Deficiency symptoms; Nitrogen metabolism', NEET],
  ['b-reproduction', 'Reproduction', 12, RE, 1, [], 'Asexual reproduction; Sexual reproduction; Events in sexual reproduction', NEET],
  ['b-env-issues', 'Environmental Issues', 12, EC, 1, [], 'Air and water pollution; Solid waste; Ozone depletion; Deforestation', NEET],
]);

/**
 * Chapters split since questions were first sorted: an old chapter id and topic index point to the new
 * chapter and its topic. Used when reading the build-time tags.
 */
export const PYQ_CHAPTER_SPLITS: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  'p-atoms': [['p-atoms', 0], ['p-atoms', 1], ['p-nuclear', 0], ['p-nuclear', 1], ['p-nuclear', 2]],
  'c-hydrogen': [['c-hydrogen', 0], ['c-sblock', 0], ['c-sblock', 1]],
  'c-polymers': [['c-polymers', 0], ['c-everyday', 0], ['c-everyday', 2]],
  'm-trig': [['m-trig', 0], ['m-trig-eq', 0], ['m-triangles', 0], ['m-heights', 0]],
  'm-lines': [['m-lines', 0], ['m-lines', 1], ['m-lines', 2], ['m-lines', 3], ['m-lines', 4], ['m-pair-lines', 0]],
};

export const PYQ_CHAPTERS: readonly PyqChapter[] = [...PHYSICS, ...CHEMISTRY, ...MATHS, ...ZOOLOGY, ...BOTANY];

const byId = new Map(PYQ_CHAPTERS.map((c) => [c.id, c]));
export const pyqChapter = (id: string): PyqChapter | undefined => byId.get(id);
export const pyqExam = (id: PyqExamId): PyqExam => PYQ_EXAMS.find((e) => e.id === id)!;

/** Chapters of a subject an exam can have questions on: in its syllabus now, or dropped but in old papers. */
export function pyqChaptersFor(exam: PyqExamId, subject: PyqSubject): PyqChapter[] {
  return PYQ_CHAPTERS.filter((c) => c.subject === subject && (c.exams.includes(exam) || c.removedFrom?.includes(exam)));
}

/** "as per syllabus" or "removed" for one exam. */
export const pyqSyllabusStatus = (c: PyqChapter, exam: PyqExamId): 'current' | 'removed' => (c.exams.includes(exam) ? 'current' : 'removed');
