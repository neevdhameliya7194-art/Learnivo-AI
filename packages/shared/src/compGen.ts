/**
 * JEE Main / NEET numerical practice that works offline: seeded question generators per chapter.
 * Same approach as the aptitude generators: numbers are chosen so the answer is exact (or cleanly
 * rounded), the three wrong options come from common mistakes (a lost factor of 2, the wrong formula,
 * a unit slip, a sign error), options are shuffled with the same seeded generator, and every question
 * carries a worked explanation. Same chapter + seed → same question.
 */
import { aptitudeRng, fmtNum } from './aptitude';
import type { CompQuestion } from './competitive';

/** 1 → "1st", 2 → "2nd", 11 → "11th", 21 → "21st". */
function ordinal(n: number): string {
  const t = n % 100;
  const suffix = t >= 11 && t <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

type Rng = () => number;
type Diff = 'easy' | 'medium' | 'hard';

interface Draft {
  prompt: string;
  answer: string;
  distractors: string[];
  explanation: string;
  difficulty: Diff;
  /** Extra wrong options when distractors coincide (called with i = 1, 2, 3 …); '' means skip. */
  fill?: (i: number) => string;
  /** Further plausible wrong options, used after `fill`. */
  extras?: readonly string[];
}

// ---------------------------------------------------------------------------------------------
// Small helpers

const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
const MINUS = '−';
/** Signed number with a proper minus sign, at most 2 decimals. */
const sn = (n: number) => fmtNum(n).replace('-', MINUS);
const withUnit = (u: string) => (n: number) => `${sn(n)} ${u}`;
/** 3-decimal variant for colligative properties (ΔTf values like 0.372). */
const sn3 = (n: number) => {
  const v = Math.round(n * 1000) / 1000;
  return (Object.is(v, -0) ? '0' : String(v)).replace('-', MINUS);
};
const offset = (i: number) => (i % 2 ? 1 : -1) * Math.ceil(i / 2);
/** Nearby values of a positive quantity, never zero or negative. */
const near = (value: number, by: number, format: (n: number) => string) => (i: number) => {
  const v = value + offset(i) * by;
  return v > 0 ? format(v) : '';
};
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
/** Reduced fraction of two integers with a proper minus sign: 3/4, −5/2, 7. */
function frac(n: number, d: number): string {
  if (d === 0) return '';
  if (n === 0) return '0';
  const s = Math.sign(n) * Math.sign(d);
  const g = gcd(Math.abs(n), Math.abs(d));
  const a = Math.abs(n) / g;
  const b = Math.abs(d) / g;
  return `${s < 0 ? MINUS : ''}${b === 1 ? a : `${a}/${b}`}`;
}
/** A decimal when it is exact to 2 places, otherwise a fraction. */
function fracOrDec(n: number, d: number): string {
  if (d === 0) return '';
  return (n * 100) % d === 0 ? sn(n / d) : frac(n, d);
}
/** √k in simplest surd form: √12 → 2√3, √16 → 4. */
function surd(k: number): string {
  if (k < 0) return '';
  if (k === 0) return '0';
  let out = 1;
  let rest = k;
  for (let f = 2; f * f <= rest; f++) {
    while (rest % (f * f) === 0) {
      out *= f;
      rest /= f * f;
    }
  }
  if (rest === 1) return String(out);
  return `${out === 1 ? '' : out}√${rest}`;
}
const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
const sup = (n: number) => [...String(n)].map((c) => SUP[c] ?? c).join('');
/** m × 10^e normalised to 1 ≤ m < 10. */
function sci(m: number, e: number): string {
  if (m === 0) return '0';
  let mm = Math.abs(m);
  let ee = e;
  while (mm >= 10) {
    mm /= 10;
    ee++;
  }
  while (mm < 1) {
    mm *= 10;
    ee--;
  }
  let s = fmtNum(mm);
  if (s === '10') {
    s = '1';
    ee++;
  }
  return `${m < 0 ? MINUS : ''}${s} × 10${sup(ee)}`;
}
/** Polynomial-style text: [[3,'x²'],[-2,'x'],[5,'']] → "3x² − 2x + 5". */
function poly(terms: readonly (readonly [number, string])[]): string {
  let out = '';
  for (const [c, v] of terms) {
    if (c === 0) continue;
    const abs = Math.abs(c);
    const body = v && abs === 1 ? v : `${fmtNum(abs)}${v}`;
    out += out ? ` ${c < 0 ? MINUS : '+'} ${body}` : `${c < 0 ? MINUS : ''}${body}`;
  }
  return out || '0';
}
const cx = (re: number, im: number) => poly([[re, ''], [im, 'i']]);
const vec = (x: number, y: number, z: number) => poly([[x, 'î'], [y, 'ĵ'], [z, 'k̂']]);
function fact(n: number): number {
  let x = 1;
  for (let i = 2; i <= n; i++) x *= i;
  return x;
}
const nCr = (n: number, k: number) => (k < 0 || k > n ? 0 : Math.round(fact(n) / (fact(k) * fact(n - k))));
/** "R/2", "2R/3", "R", "3R". */
function ofR(p: number, q: number, sym = 'R'): string {
  const g = gcd(p, q);
  const a = p / g;
  const b = q / g;
  return `${a === 1 ? '' : a}${sym}${b === 1 ? '' : `/${b}`}`;
}
/** "(n/d)·π" as text: π, 2π/5, π/10. */
function piFrac(n: number, d: number): string {
  const g = gcd(n, d);
  const a = n / g;
  const b = d / g;
  return `${a === 1 ? '' : a}π${b === 1 ? '' : `/${b}`}`;
}

// ---------------------------------------------------------------------------------------------
// Physics

const kinematics = [
  function uniformAcceleration(r: Rng): Draft {
    const u = int(r, 2, 20);
    const a = int(r, 1, 6);
    const t = int(r, 2, 10);
    const s = u * t + 0.5 * a * t * t;
    const m = withUnit('m');
    return {
      prompt: `A car moving at ${u} m/s accelerates uniformly at ${a} m/s² for ${t} s. How far does it travel in this time?`,
      answer: m(s),
      distractors: [m(u * t + a * t * t), m(u * t), m(u * t + 0.5 * a * t), m(0.5 * a * t * t)],
      explanation: `s = ut + ½at² = ${u} × ${t} + ½ × ${a} × ${t}² = ${u * t} + ${sn(0.5 * a * t * t)} = ${sn(s)} m. Common slips: dropping the ½, forgetting to square t, or ignoring the initial speed.`,
      difficulty: 'easy',
      fill: near(s, t, m),
    };
  },
  function projectileRange(r: Rng): Draft {
    const u = pick(r, [10, 20, 30, 40, 50]);
    const th = pick(r, [15, 30, 45, 60, 75]);
    const m = withUnit('m');
    const root3 = (c: number) => `${sn(c)}√3 m`;
    const q = (u * u) / 10; // u²/g
    let answer: string;
    let distractors: string[];
    let sin2: string;
    if (th === 30 || th === 60) {
      sin2 = '√3/2';
      answer = root3(q / 2);
      distractors = [root3(q), m(q / 2), root3(q / 4)];
    } else if (th === 45) {
      sin2 = '1';
      answer = m(q);
      distractors = [m(q / 2), m(2 * q), `${sn(q / 2)}√2 m`];
    } else {
      sin2 = '1/2';
      answer = m(q / 2);
      distractors = [m(q), root3(q / 2), m(q / 4)];
    }
    return {
      prompt: `A ball is projected from level ground with speed ${u} m/s at ${th}° to the horizontal. Find its horizontal range. (g = 10 m/s²)`,
      answer,
      distractors,
      explanation: `R = u² sin 2θ / g = ${u}² × sin ${2 * th}° / 10 = ${sn(q)} × ${sin2} = ${answer}. Note sin 2θ, not sin θ; angles θ and 90° − θ give the same range.`,
      difficulty: 'medium',
    };
  },
  function projectileHeight(r: Rng): Draft {
    const k = int(r, 1, 5);
    const u = 10 * k;
    const th = pick(r, [30, 45, 60]);
    const s2 = th === 30 ? 0.25 : th === 45 ? 0.5 : 0.75;
    const H = 5 * k * k * s2;
    const m = withUnit('m');
    return {
      prompt: `A stone is thrown with speed ${u} m/s at ${th}° above the horizontal. What is the maximum height it reaches? (g = 10 m/s²)`,
      answer: m(H),
      distractors: [m(2 * H), m(5 * k * k), m(5 * k * k * (1 - s2))],
      explanation: `H = u² sin²θ / (2g) = ${u}² × sin²${th}° / 20 = ${u * u} × ${fmtNum(s2)} / 20 = ${sn(H)} m. Only the vertical component u sin θ matters for the height.`,
      difficulty: 'medium',
      fill: near(H, 1.25, m),
    };
  },
];

const ATWOOD = [[3, 2], [4, 1], [3, 1], [7, 3], [9, 1], [5, 3], [6, 2], [6, 4], [8, 2]] as const;
const nlm = [
  function atwood(r: Rng): Draft {
    const [m1, m2] = pick(r, ATWOOD);
    const a = (10 * (m1 - m2)) / (m1 + m2);
    const T = (20 * m1 * m2) / (m1 + m2);
    const head = `Blocks of ${m1} kg and ${m2} kg hang from the two ends of a light string passing over a smooth, light pulley.`;
    if (r() < 0.5) {
      const u = withUnit('m/s²');
      return {
        prompt: `${head} Find the acceleration of the blocks. (g = 10 m/s²)`,
        answer: u(a),
        distractors: [u((10 * (m1 - m2)) / m1), u(10), u(2 * a)],
        explanation: `a = (m₁ − m₂)g / (m₁ + m₂) = (${m1} − ${m2}) × 10 / ${m1 + m2} = ${sn(a)} m/s². The net force acts on BOTH masses, so divide by the total mass.`,
        difficulty: 'easy',
        fill: near(a, 1, u),
      };
    }
    const u = withUnit('N');
    return {
      prompt: `${head} Find the tension in the string. (g = 10 m/s²)`,
      answer: u(T),
      distractors: [u(10 * m1), u(10 * m2), u(T / 2)],
      explanation: `T = 2m₁m₂g / (m₁ + m₂) = 2 × ${m1} × ${m2} × 10 / ${m1 + m2} = ${sn(T)} N. It lies between the two weights (${10 * m2} N and ${10 * m1} N).`,
      difficulty: 'medium',
      fill: near(T, 2, u),
    };
  },
  function frictionPull(r: Rng): Draft {
    const m = int(r, 2, 10);
    const mu = pick(r, [0.1, 0.2, 0.25, 0.3, 0.4, 0.5]);
    const a = int(r, 1, 5);
    const f = mu * m * 10;
    const F = m * a + f;
    const u = withUnit('m/s²');
    return {
      prompt: `A ${m} kg block on a rough horizontal floor (μ = ${mu}) is pulled by a horizontal force of ${sn(F)} N. Find its acceleration. (g = 10 m/s²)`,
      answer: u(a),
      distractors: [u(F / m), u((F - mu * 10) / m), u((F + f) / m)],
      explanation: `Kinetic friction = μmg = ${mu} × ${m} × 10 = ${sn(f)} N. Net force = ${sn(F)} − ${sn(f)} = ${sn(F - f)} N, so a = ${sn(F - f)} / ${m} = ${a} m/s².`,
      difficulty: 'easy',
      fill: near(a, 0.5, u),
    };
  },
];

const wep = [
  function workEnergySpeed(r: Rng): Draft {
    const m = pick(r, [2, 4, 6, 8, 10]);
    const v = int(r, 2, 10);
    const d = pick(r, [1, 2, 4, 5]);
    const F = (m * v * v) / (2 * d);
    const u = withUnit('m/s');
    return {
      prompt: `A ${m} kg block at rest on a smooth horizontal floor is pushed by a constant horizontal force of ${sn(F)} N through ${d} m. What is its final speed?`,
      answer: u(v),
      distractors: [u(v / Math.SQRT2), u(v * v), u(2 * v)],
      explanation: `Work done = Fd = ${sn(F)} × ${d} = ${sn(F * d)} J = ½mv². So v = √(2Fd/m) = √(2 × ${sn(F * d)} / ${m}) = √${v * v} = ${v} m/s.`,
      difficulty: 'easy',
      fill: near(v, 1, u),
    };
  },
  function liftPower(r: Rng): Draft {
    const m = 10 * int(r, 5, 50);
    const h = int(r, 5, 30);
    const t = pick(r, [2, 4, 5, 10, 20, 25, 50]);
    const P = (10 * m * h) / t;
    const u = withUnit('W');
    return {
      prompt: `A motor lifts a ${m} kg load through a height of ${h} m at constant speed in ${t} s. What is the power delivered? (g = 10 m/s²)`,
      answer: u(P),
      distractors: [u(P / 10), u(10 * m * h), u(2 * P)],
      explanation: `Work = mgh = ${m} × 10 × ${h} = ${10 * m * h} J. Power = work / time = ${10 * m * h} / ${t} = ${sn(P)} W.`,
      difficulty: 'easy',
      fill: near(P, P / 4, u),
    };
  },
  function springEnergy(r: Rng): Draft {
    const k = 200 * int(r, 1, 5);
    const x = int(r, 2, 15);
    const E = (k * x * x) / 20000;
    const u = withUnit('J');
    return {
      prompt: `A spring of force constant ${k} N/m is compressed by ${x} cm. How much elastic potential energy is stored in it?`,
      answer: u(E),
      distractors: [u(2 * E), u((k * x * x) / 2), u((k * x) / 200)],
      explanation: `U = ½kx² with x in metres: ½ × ${k} × (${fmtNum(x / 100)})² = ${sn(E)} J. Leaving x in cm gives an answer 10⁴ times too large.`,
      difficulty: 'easy',
      fill: near(E, E / 4, u),
    };
  },
];

const MI_BODIES = [
  { name: 'thin ring', axis: 'its central axis (perpendicular to its plane)', n: 1, d: 1, rod: false },
  { name: 'uniform disc', axis: 'its central axis (perpendicular to its plane)', n: 1, d: 2, rod: false },
  { name: 'solid sphere', axis: 'a diameter', n: 2, d: 5, rod: false },
  { name: 'thin hollow sphere', axis: 'a diameter', n: 2, d: 3, rod: false },
  { name: 'thin uniform rod', axis: 'a perpendicular axis through its centre', n: 1, d: 12, rod: true },
  { name: 'thin uniform rod', axis: 'a perpendicular axis through one end', n: 1, d: 3, rod: true },
] as const;
const ROLLING = [
  { name: 'ring', rot: [1, 2], tr: [1, 2] },
  { name: 'uniform disc', rot: [1, 3], tr: [2, 3] },
  { name: 'solid sphere', rot: [2, 7], tr: [5, 7] },
  { name: 'hollow sphere', rot: [2, 5], tr: [3, 5] },
] as const;
const rotation = [
  function momentOfInertia(r: Rng): Draft {
    const b = pick(r, MI_BODIES);
    const M = b.d * int(r, 1, 4);
    const L = b.rod ? pick(r, [1, 2, 3]) : pick(r, [0.5, 1, 2]);
    const I = (b.n / b.d) * M * L * L;
    const u = withUnit('kg m²');
    const coeffs = [1, 1 / 2, 2 / 5, 2 / 3, 1 / 12, 1 / 3, 7 / 5].filter((c) => Math.abs(c - b.n / b.d) > 1e-9);
    for (let i = coeffs.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [coeffs[i], coeffs[j]] = [coeffs[j]!, coeffs[i]!];
    }
    const size = b.rod ? `length ${fmtNum(L)} m` : `radius ${fmtNum(L)} m`;
    const sym = b.rod ? 'L' : 'R';
    return {
      prompt: `Find the moment of inertia of a ${b.name} of mass ${M} kg and ${size} about ${b.axis}.`,
      answer: u(I),
      distractors: coeffs.map((c) => u(c * M * L * L)),
      explanation: `For a ${b.name} about ${b.axis}, I = ${b.n === 1 && b.d === 1 ? '' : `(${b.n}/${b.d})`}M${sym}² = ${b.n === 1 && b.d === 1 ? '' : `(${b.n}/${b.d}) × `}${M} × ${fmtNum(L)}² = ${sn(I)} kg m².`,
      difficulty: 'easy',
    };
  },
  function angularKinematics(r: Rng): Draft {
    const w0 = int(r, 0, 10);
    const al = int(r, 1, 6);
    const t = int(r, 2, 10);
    const th = w0 * t + 0.5 * al * t * t;
    const u = withUnit('rad');
    const start = w0 === 0 ? 'starts from rest and' : `rotating at ${w0} rad/s`;
    return {
      prompt: `A wheel ${start} has a uniform angular acceleration of ${al} rad/s². Through what angle does it turn in the next ${t} s?`,
      answer: u(th),
      distractors: [u(w0 * t + al * t * t), u(w0 * t), u(w0 * t + 0.5 * al * t), u((w0 + al * t) * t * 2)],
      explanation: `θ = ω₀t + ½αt² = ${w0} × ${t} + ½ × ${al} × ${t}² = ${sn(th)} rad — the rotational twin of s = ut + ½at².`,
      difficulty: 'easy',
      fill: near(th, t, u),
    };
  },
  function rollingEnergy(r: Rng): Draft {
    const b = pick(r, ROLLING);
    const askRot = r() < 0.5;
    const [n, d] = askRot ? b.rot : b.tr;
    const [on, od] = askRot ? b.tr : b.rot;
    const others = ROLLING.filter((x) => x !== b).map((x) => {
      const [xn, xd] = askRot ? x.rot : x.tr;
      return frac(xn, xd);
    });
    return {
      prompt: `A ${b.name} rolls without slipping on a horizontal surface. What fraction of its total kinetic energy is ${askRot ? 'rotational' : 'translational'}?`,
      answer: frac(n, d),
      distractors: [frac(on, od), ...others],
      explanation: `KE = ½mv² + ½Iω² with v = Rω. For a ${b.name}, rotational : translational = I/(mR²) : 1, so the ${askRot ? 'rotational' : 'translational'} share is ${frac(n, d)}.`,
      difficulty: 'medium',
    };
  },
];

const H_RATIOS = [[1, 2], [1, 1], [2, 1], [3, 1], [1, 3]] as const;
const D_RATIOS = [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]] as const;
const ESCAPE = [[4, 1, 2], [8, 2, 2], [9, 1, 3], [2, 8, 0.5], [16, 4, 2], [18, 2, 3], [1, 4, 0.5], [12, 3, 2], [32, 2, 4]] as const;
const gFrac = (n: number, d: number) => {
  const g = gcd(n, d);
  const a = n / g;
  const b = d / g;
  return `${a === 1 ? '' : a}g${b === 1 ? '' : `/${b}`}`;
};
const gravitation = [
  function gAtHeight(r: Rng): Draft {
    const [p, q] = pick(r, H_RATIOS);
    // g' = g / (1 + p/q)² = g q² / (q + p)²
    return {
      prompt: `At what fraction of its surface value g is the acceleration due to gravity at a height h = ${ofR(p, q)} above the Earth's surface? (R = radius of the Earth)`,
      answer: gFrac(q * q, (q + p) * (q + p)),
      distractors: [gFrac(q, q + p), gFrac(q * q, p * p), gFrac((q + p) * (q + p), q * q)],
      explanation: `g' = g / (1 + h/R)² = g / (1 + ${frac(p, q)})² = g / (${frac(q + p, q)})² = ${gFrac(q * q, (q + p) * (q + p))}. Measure the distance from the Earth's centre, and remember the square.`,
      difficulty: 'medium',
    };
  },
  function gAtDepth(r: Rng): Draft {
    const [p, q] = pick(r, D_RATIOS);
    return {
      prompt: `What is the acceleration due to gravity at a depth d = ${ofR(p, q)} below the Earth's surface, in terms of its surface value g? (R = radius of the Earth)`,
      answer: gFrac(q - p, q),
      distractors: [gFrac((q - p) * (q - p), q * q), gFrac(p, q), gFrac(q * q, (q + p) * (q + p))],
      explanation: `Inside the Earth g' = g(1 − d/R) = g(1 − ${frac(p, q)}) = ${gFrac(q - p, q)}. It falls linearly with depth, unlike the inverse-square fall with height.`,
      difficulty: 'medium',
      extras: [gFrac(q + p, q), gFrac(q - p, 2 * q)],
    };
  },
  function escapeSpeed(r: Rng): Draft {
    const [a, b, k] = pick(r, ESCAPE);
    const u = withUnit('km/s');
    const v = 11.2 * k;
    return {
      prompt: `A planet has ${a} times the mass and ${b === 1 ? 'the same radius as' : `${b} times the radius of`} the Earth. If the escape speed from the Earth is 11.2 km/s, what is it from the planet?`,
      answer: u(v),
      distractors: [u((11.2 * a) / b), u(11.2 / k), u(11.2 * Math.sqrt(a))],
      explanation: `vₑ = √(2GM/R) ∝ √(M/R). Ratio = √(${a}/${b}) = ${fmtNum(k)}, so vₑ = 11.2 × ${fmtNum(k)} = ${sn(v)} km/s.`,
      difficulty: 'medium',
      fill: near(v, 5.6, u),
    };
  },
];

const CARNOT = [[400, 300], [500, 300], [600, 300], [800, 300], [1000, 300], [500, 200], [400, 200], [800, 200], [1000, 200], [500, 350], [1000, 350], [700, 350], [600, 450]] as const;
const thermo = [
  function carnot(r: Rng): Draft {
    const [TH, TC] = pick(r, CARNOT);
    const eta = 100 * (1 - TC / TH);
    const pc = withUnit('%');
    const th = TH - 273;
    const tc = TC - 273;
    const celsius = 100 * (1 - tc / th);
    const ds = [pc((100 * TC) / TH), pc((100 * (TH - TC)) / TC)];
    if (celsius > 0 && celsius < 100) ds.unshift(pc(celsius));
    return {
      prompt: `A Carnot engine works between a source at ${th} °C and a sink at ${sn(tc)} °C. What is its efficiency?`,
      answer: pc(eta),
      distractors: [...ds, pc(eta / 2)],
      explanation: `Convert to kelvin first: T_H = ${TH} K, T_C = ${TC} K. η = 1 − T_C/T_H = 1 − ${TC}/${TH} = ${sn(eta)}%. Using °C directly is the classic mistake.`,
      difficulty: 'medium',
      fill: near(eta, 5, pc),
    };
  },
  function isobaricWork(r: Rng): Draft {
    const P = pick(r, [100, 150, 200, 250, 300, 400]);
    const V1 = int(r, 2, 10);
    const V2 = V1 + int(r, 2, 10);
    const W = P * (V2 - V1);
    const u = withUnit('J');
    return {
      prompt: `A gas expands at a constant pressure of ${P} kPa from ${V1} L to ${V2} L. How much work does the gas do?`,
      answer: u(W),
      distractors: [u(1000 * W), u(P * V2), u(W / 1000)],
      explanation: `W = PΔV = (${P} × 10³ Pa) × (${V2 - V1} × 10⁻³ m³) = ${W} J. Use the change in volume, and convert both kPa and litres.`,
      difficulty: 'easy',
      fill: near(W, P, u),
    };
  },
  function firstLaw(r: Rng): Draft {
    const Q = 50 * int(r, 4, 20);
    const W = 10 * int(r, 5, Q / 10 - 5);
    const by = r() < 0.5;
    const dU = by ? Q - W : Q + W;
    const u = withUnit('J');
    return {
      prompt: `A gas absorbs ${Q} J of heat while ${W} J of work is done ${by ? 'by the gas on the surroundings' : 'on the gas'}. What is the change in its internal energy?`,
      answer: u(dU),
      distractors: by ? [u(Q + W), u(W - Q), u(Q)] : [u(Q - W), u(-(Q + W)), u(Q)],
      explanation: `First law: ΔU = Q − W_by gas. Here W_by gas = ${by ? W : -W} J, so ΔU = ${Q} − (${sn(by ? W : -W)}) = ${sn(dU)} J.`,
      difficulty: 'easy',
    };
  },
];

const shmWaves = [
  function springPeriod(r: Rng): Draft {
    const q = pick(r, [2, 5, 10, 20]);
    const m = pick(r, [0.5, 1, 2, 4]);
    const k = m * q * q;
    const s = (t: string) => `${t} s`;
    return {
      prompt: `A ${fmtNum(m)} kg mass attached to a spring of force constant ${sn(k)} N/m oscillates on a smooth floor. What is its period?`,
      answer: s(piFrac(2, q)),
      distractors: [s(piFrac(1, q)), s(piFrac(2 * q, 1)), s(piFrac(2, q * q)), s(piFrac(4, q))],
      explanation: `T = 2π√(m/k) = 2π√(${fmtNum(m)}/${sn(k)}) = 2π × 1/${q} = ${piFrac(2, q)} s. A stiffer spring or lighter mass gives a shorter period.`,
      difficulty: 'easy',
    };
  },
  function stringWave(r: Rng): Draft {
    const v = int(r, 10, 60);
    const mu = pick(r, [0.01, 0.02, 0.04, 0.05]);
    const T = v * v * mu;
    const u = withUnit('m/s');
    return {
      prompt: `A stretched string has linear mass density ${mu} kg/m and tension ${sn(T)} N. Find the speed of a transverse wave on it.`,
      answer: u(v),
      distractors: [u(v * v), u(v * mu), u(2 * v), u(v / 2)],
      explanation: `v = √(T/μ) = √(${sn(T)} / ${mu}) = √${v * v} = ${v} m/s.`,
      difficulty: 'easy',
      fill: near(v, 2, u),
    };
  },
  function pipeFundamental(r: Rng): Draft {
    const L = pick(r, [0.17, 0.25, 0.34, 0.5, 0.85]);
    const closed = r() < 0.5;
    const fc = 340 / (4 * L);
    const fo = 340 / (2 * L);
    const f = closed ? fc : fo;
    const u = withUnit('Hz');
    return {
      prompt: `What is the fundamental frequency of a pipe of length ${fmtNum(L * 100)} cm that is ${closed ? 'closed at one end' : 'open at both ends'}? (speed of sound = 340 m/s)`,
      answer: u(f),
      distractors: [u(closed ? fo : fc), u(340 / L), u(closed ? 3 * fc : 1.5 * fo)],
      explanation: `${closed ? 'Closed pipe: λ = 4L, so f = v/4L' : 'Open pipe: λ = 2L, so f = v/2L'} = 340 / (${closed ? 4 : 2} × ${fmtNum(L)}) = ${sn(f)} Hz.`,
      difficulty: 'easy',
      fill: near(f, 50, u),
    };
  },
];

const SERIES_PAIRS = [[2, 2], [3, 6], [4, 4], [6, 12], [2, 6], [4, 12], [10, 15], [12, 24], [5, 20], [6, 6]] as const;
const COULOMB_R = [3, 5, 6, 10, 15, 30] as const;
const electrostatics = [
  function coulomb(r: Rng): Draft {
    const q1 = int(r, 1, 10);
    const q2 = int(r, 1, 10);
    const d = pick(r, COULOMB_R);
    const F = (90 * q1 * q2) / (d * d);
    const u = withUnit('N');
    return {
      prompt: `Two point charges of +${q1} μC and +${q2} μC are placed ${d} cm apart in air. Find the force between them. (k = 9 × 10⁹ N m² C⁻²)`,
      answer: u(F),
      distractors: [u((F * d) / 100), u(F * 10), u(F / 10), u(2 * F)],
      explanation: `F = kq₁q₂/r² = 9 × 10⁹ × ${q1} × 10⁻⁶ × ${q2} × 10⁻⁶ / (${fmtNum(d / 100)})² = ${sn(F)} N. Convert μC and cm to SI, and square the distance.`,
      difficulty: 'easy',
      fill: near(F, F / 4, u),
    };
  },
  function capacitorNetwork(r: Rng): Draft {
    const [a, b] = pick(r, SERIES_PAIRS);
    const c = int(r, 1, 10);
    const s = (a * b) / (a + b);
    const u = withUnit('μF');
    return {
      prompt: `Capacitors of ${a} μF and ${b} μF are joined in series, and this combination is connected in parallel with a ${c} μF capacitor. Find the equivalent capacitance.`,
      answer: u(s + c),
      distractors: [u(a + b + c), u(((a + b) * c) / (a + b + c)), u(1 / (1 / a + 1 / b + 1 / c)), u(s)],
      explanation: `Series: 1/C = 1/${a} + 1/${b} → C = ${a * b}/${a + b} = ${sn(s)} μF. Parallel adds directly: ${sn(s)} + ${c} = ${sn(s + c)} μF. (Capacitors combine the opposite way to resistors.)`,
      difficulty: 'medium',
      fill: near(s + c, 1, u),
    };
  },
  function capacitorEnergy(r: Rng): Draft {
    const C = pick(r, [2, 4, 5, 10, 20]);
    const V = pick(r, [10, 20, 50, 100, 200]);
    const U = (C * V * V) / 2000;
    const u = withUnit('mJ');
    return {
      prompt: `A ${C} μF capacitor is charged to ${V} V. How much energy is stored in it?`,
      answer: u(U),
      distractors: [u(2 * U), u((C * V) / 2000), u(U * 1000), u(U / 2)],
      explanation: `U = ½CV² = ½ × ${C} × 10⁻⁶ × ${V}² = ${sn(U / 1000)} J = ${sn(U)} mJ.`,
      difficulty: 'easy',
      fill: near(U, U / 4, u),
    };
  },
];

const current = [
  function seriesParallelCurrent(r: Rng): Draft {
    const [a, b] = pick(r, SERIES_PAIRS);
    const c = int(r, 1, 10);
    const p = (a * b) / (a + b);
    const R = p + c;
    const I = pick(r, [0.5, 1, 1.5, 2, 2.5, 3]);
    const E = R * I;
    const u = withUnit('A');
    return {
      prompt: `Resistors of ${a} Ω and ${b} Ω are in parallel, and the pair is in series with a ${c} Ω resistor. The combination is connected to an ideal ${sn(E)} V battery. Find the current drawn from the battery.`,
      answer: u(I),
      distractors: [u(E / (a + b + c)), u(E / c), u(E / p), u(2 * I)],
      explanation: `Parallel: ${a} × ${b}/(${a} + ${b}) = ${sn(p)} Ω. Total = ${sn(p)} + ${c} = ${sn(R)} Ω. I = E/R = ${sn(E)} / ${sn(R)} = ${sn(I)} A.`,
      difficulty: 'medium',
      fill: near(I, 0.25, u),
    };
  },
  function bulbPower(r: Rng): Draft {
    const P = pick(r, [40, 60, 100, 200]);
    const V2 = pick(r, [110, 55, 176]);
    const ratio = V2 / 220;
    const P2 = P * ratio * ratio;
    const u = withUnit('W');
    return {
      prompt: `A bulb is rated ${P} W, 220 V. What power does it consume when connected to a ${V2} V supply? (Assume its resistance stays constant.)`,
      answer: u(P2),
      distractors: [u(P * ratio), u(P), u(P / (ratio * ratio))],
      explanation: `R = V²/P is fixed, so P' = P × (V'/V)² = ${P} × (${V2}/220)² = ${P} × ${fmtNum(ratio * ratio)} = ${sn(P2)} W.`,
      difficulty: 'easy',
    };
  },
  function wheatstone(r: Rng): Draft {
    const P = pick(r, [2, 4, 5, 10]);
    const Q = int(r, 1, 20);
    const R = int(r, 1, 20);
    const S = (Q * R) / P;
    const u = withUnit('Ω');
    return {
      prompt: `In a balanced Wheatstone bridge, the arms are P = ${P} Ω, Q = ${Q} Ω and R = ${R} Ω, with P/Q = R/S. Find the fourth resistance S.`,
      answer: u(S),
      distractors: [u((P * R) / Q), u((P * Q) / R), u(Q * R), u(P + Q + R)],
      explanation: `At balance P/Q = R/S, so S = QR/P = ${Q} × ${R} / ${P} = ${sn(S)} Ω. No current flows through the galvanometer.`,
      difficulty: 'easy',
      fill: near(S, 1, u),
    };
  },
];

const magnetism = [
  function chargeForce(r: Rng): Draft {
    const q = int(r, 1, 10);
    const a = int(r, 1, 9);
    const B = pick(r, [0.1, 0.2, 0.5, 1, 2]);
    const th = pick(r, [30, 90, 150]);
    const s = th === 90 ? 1 : 0.5;
    const F = 10 * q * a * B * s; // mN
    const u = withUnit('mN');
    return {
      prompt: `A charge of ${q} μC moves at ${a} × 10⁴ m/s at ${th}° to a uniform magnetic field of ${fmtNum(B)} T. Find the magnitude of the magnetic force on it.`,
      answer: u(F),
      distractors: [u(F / s), u(F * 1000), u(F / 10), u(2 * F)],
      explanation: `F = qvB sin θ = ${q} × 10⁻⁶ × ${a} × 10⁴ × ${fmtNum(B)} × sin ${th}° = ${sn(F / 1000)} N = ${sn(F)} mN.`,
      difficulty: 'easy',
      fill: near(F, F / 4, u),
    };
  },
  function wireField(r: Rng): Draft {
    const I = int(r, 1, 20);
    const d = pick(r, [1, 2, 4, 5, 10, 20]);
    const B = (20 * I) / d; // μT
    const u = withUnit('μT');
    return {
      prompt: `Find the magnetic field at a distance of ${d} cm from a long straight wire carrying ${I} A. (μ₀ = 4π × 10⁻⁷ T m/A)`,
      answer: u(B),
      distractors: [u(B * Math.PI), u(2 * B), u(B / 100), u(B / 2)],
      explanation: `B = μ₀I/(2πr) = (4π × 10⁻⁷ × ${I}) / (2π × ${fmtNum(d / 100)}) = ${sn(B)} × 10⁻⁶ T = ${sn(B)} μT.`,
      difficulty: 'easy',
      fill: near(B, B / 4, u),
    };
  },
  function loopField(r: Rng): Draft {
    const N = pick(r, [5, 10, 20, 50, 100]);
    const I = int(r, 1, 5);
    const R = pick(r, [0.05, 0.1, 0.2, 0.25, 0.5]);
    const k = (N * I) / (2 * R);
    const mu = (x: number) => `${sn(x)}μ₀ T`;
    return {
      prompt: `A circular coil of ${N} turns and radius ${fmtNum(R * 100)} cm carries a current of ${I} A. Find the magnetic field at its centre in terms of μ₀.`,
      answer: mu(k),
      distractors: [`${sn(k)}μ₀/π T`, mu(2 * k), mu(k / N), mu(k / 2)],
      explanation: `B = μ₀NI/(2R) = μ₀ × ${N} × ${I} / (2 × ${fmtNum(R)}) = ${sn(k)}μ₀ T. (μ₀I/2πr is for a long straight wire.)`,
      difficulty: 'easy',
    };
  },
];

const LENS = [[30, 20], [20, 15], [40, 20], [60, 20], [30, 10], [15, 10], [25, 20], [12, 10], [36, 12], [24, 12], [60, 40], [50, 25], [45, 30], [90, 30]] as const;
const MIRROR = [[30, 20], [15, 10], [30, 10], [20, 10], [40, 30], [60, 20], [25, 20], [12, 10], [45, 30], [40, 20], [50, 40], [36, 12], [24, 16], [60, 40], [24, 12]] as const;
const optics = [
  function convexLens(r: Rng): Draft {
    const [d, f] = pick(r, LENS);
    const v = (d * f) / (d - f);
    const u = withUnit('cm');
    return {
      prompt: `An object is placed ${d} cm in front of a convex lens of focal length ${f} cm. How far from the lens is the image formed?`,
      answer: u(v),
      distractors: [u((d * f) / (d + f)), u(d - f), u(d + f), u(v / 2)],
      explanation: `1/v − 1/u = 1/f with u = −${d} cm, f = +${f} cm: 1/v = 1/${f} − 1/${d} = ${frac(d - f, d * f)}, so v = +${sn(v)} cm (real image on the other side).`,
      difficulty: 'easy',
      fill: near(v, 5, u),
    };
  },
  function mirrorMagnification(r: Rng): Draft {
    const [d, f] = pick(r, MIRROR);
    const v = (d * f) / (d - f);
    const m = -v / d;
    return {
      prompt: `An object is placed ${d} cm in front of a concave mirror of focal length ${f} cm. What is the magnification of the image?`,
      answer: sn(m),
      distractors: [sn(-m), sn(1 / m), sn(-1 / m), sn(m - 1)],
      explanation: `1/v + 1/u = 1/f with u = −${d}, f = −${f}: v = −${sn(v)} cm. m = −v/u = −(−${sn(v)})/(−${d}) = ${sn(m)}. Negative means a real, inverted image.`,
      difficulty: 'medium',
      fill: (i) => {
        const x = m + offset(i) * 0.5;
        return x === 0 ? '' : sn(x);
      },
    };
  },
  function lensPower(r: Rng): Draft {
    const fs = [10, 20, 25, 40, 50, 100] as const;
    const f1 = pick(r, fs);
    let f2: number = -pick(r, fs);
    if (f1 + f2 === 0) f2 = f2 === -100 ? -50 : -100;
    const P1 = 100 / f1;
    const P2 = 100 / f2;
    const P = P1 + P2;
    const u = withUnit('D');
    return {
      prompt: `A convex lens of focal length ${f1} cm is placed in contact with a concave lens of focal length ${-f2} cm. What is the power of the combination?`,
      answer: u(P),
      distractors: [u(P1 - P2), u(100 / (f1 + f2)), u(P / 100), u(-P)],
      explanation: `Powers add for lenses in contact: P = 100/f₁ + 100/f₂ (f in cm) = ${sn(P1)} + (${sn(P2)}) = ${sn(P)} D. A concave lens has negative focal length and power.`,
      difficulty: 'medium',
    };
  },
];

const PHOTON = [[124, 10], [248, 5], [310, 4], [400, 3.1], [496, 2.5], [620, 2]] as const;
const WORK_FN = [1.8, 2.0, 2.1, 2.3, 2.5, 3.0, 4.2, 4.5] as const;
const modern = [
  function photoelectric(r: Rng): Draft {
    const [lam, E] = pick(r, PHOTON);
    const phi = pick(r, WORK_FN.filter((w) => w < E - 0.15));
    const K = Math.round((E - phi) * 100) / 100;
    const asV = r() < 0.5;
    const u = withUnit(asV ? 'V' : 'eV');
    return {
      prompt: `Light of wavelength ${lam} nm falls on a metal of work function ${fmtNum(phi)} eV. Find the ${asV ? 'stopping potential' : 'maximum kinetic energy of the emitted photoelectrons'}. (hc = 1240 eV nm)`,
      answer: u(K),
      distractors: [u(E + phi), u(E), u(phi), u(K / 2)],
      explanation: `Photon energy = 1240/${lam} = ${fmtNum(E)} eV. K_max = hν − φ = ${fmtNum(E)} − ${fmtNum(phi)} = ${sn(K)} eV${asV ? `, so the stopping potential is ${sn(K)} V` : ''}.`,
      difficulty: 'easy',
      fill: near(K, 0.5, u),
    };
  },
  function deBroglieScaling(r: Rng): Draft {
    const l0 = 144 * int(r, 1, 4);
    const [k, kText, root] = pick(r, [[4, '4V', 2], [9, '9V', 3], [16, '16V', 4], [0.25, 'V/4', 0.5]] as const);
    const l1 = l0 / root;
    const u = withUnit('pm');
    return {
      prompt: `An electron accelerated from rest through a potential difference V has a de Broglie wavelength of ${l0} pm. What is its wavelength if it is accelerated through ${kText} instead?`,
      answer: u(l1),
      distractors: [u(l0 / k), u(l0 * root), u(l0)],
      explanation: `λ = h/√(2meV) ∝ 1/√V. Multiplying V by ${fmtNum(k)} divides λ by √${fmtNum(k)} = ${fmtNum(root)}: ${l0} / ${fmtNum(root)} = ${sn(l1)} pm.`,
      difficulty: 'medium',
    };
  },
  function halfLife(r: Rng): Draft {
    const T = pick(r, [2, 5, 8, 10, 15, 20, 30]);
    const n = int(r, 2, 5);
    const p = 2 ** n;
    return {
      prompt: `A radioactive isotope has a half-life of ${T} days. What fraction of a sample remains undecayed after ${n * T} days?`,
      answer: frac(1, p),
      distractors: [frac(1, 2 * n), frac(p - 1, p), frac(1, p / 2), frac(1, 2 * p)],
      explanation: `${n * T} days = ${n} half-lives. Remaining fraction = (1/2)^${n} = 1/${p}. (${frac(p - 1, p)} is the fraction that has decayed.)`,
      difficulty: 'easy',
    };
  },
];

// ---------------------------------------------------------------------------------------------
// Chemistry

const ATOM_COMPOUNDS = [
  { f: 'H₂O', M: 18, atoms: 3 },
  { f: 'CO₂', M: 44, atoms: 3 },
  { f: 'NH₃', M: 17, atoms: 4 },
  { f: 'CH₄', M: 16, atoms: 5 },
  { f: 'O₂', M: 32, atoms: 2 },
  { f: 'N₂', M: 28, atoms: 2 },
  { f: 'SO₂', M: 64, atoms: 3 },
  { f: 'C₂H₆', M: 30, atoms: 8 },
] as const;
const SOLUTES = [
  { f: 'NaOH', M: 40 },
  { f: 'KOH', M: 56 },
  { f: 'glucose (C₆H₁₂O₆)', M: 180 },
  { f: 'urea (NH₂CONH₂)', M: 60 },
  { f: 'NaCl', M: 58.5 },
  { f: 'H₂SO₄', M: 98 },
] as const;
const exact2 = (x: number) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-9;
const PERCENT = [
  { f: 'NH₄NO₃', el: 'nitrogen', a: 14, n: 2, M: 80 },
  { f: 'CaCO₃', el: 'calcium', a: 40, n: 1, M: 100 },
  { f: 'CH₄', el: 'carbon', a: 12, n: 1, M: 16 },
  { f: 'urea, CO(NH₂)₂', el: 'nitrogen', a: 14, n: 2, M: 60 },
  { f: 'SO₃', el: 'sulphur', a: 32, n: 1, M: 80 },
  { f: 'Fe₂O₃', el: 'iron', a: 56, n: 2, M: 160 },
  { f: 'MgO', el: 'magnesium', a: 24, n: 1, M: 40 },
  { f: 'NaOH', el: 'sodium', a: 23, n: 1, M: 40 },
  { f: 'C₂H₆', el: 'hydrogen', a: 1, n: 6, M: 30 },
] as const;
const mole = [
  function atomsInMass(r: Rng): Draft {
    const c = pick(r, ATOM_COMPOUNDS);
    const n = pick(r, [0.1, 0.2, 0.25, 0.5, 1, 2, 3]);
    const mass = c.M * n;
    const atoms = n * c.atoms * 6; // × 10²³
    return {
      prompt: `How many atoms are present in ${fmtNum(mass)} g of ${c.f}? (N_A = 6 × 10²³ mol⁻¹; H = 1, C = 12, N = 14, O = 16, S = 32)`,
      answer: sci(atoms, 23),
      distractors: [sci(n * 6, 23), sci(mass * 6, 23), sci(n * (c.atoms + 1) * 6, 23)],
      explanation: `Moles = ${fmtNum(mass)}/${c.M} = ${fmtNum(n)} mol. Molecules = ${fmtNum(n)} × 6 × 10²³ = ${sci(n * 6, 23)}. Each ${c.f} has ${c.atoms} atoms, so atoms = ${sci(atoms, 23)}.`,
      difficulty: 'easy',
      extras: [sci(atoms * 2, 23), sci(atoms / 2, 23)],
    };
  },
  function molarity(r: Rng): Draft {
    let s = pick(r, SOLUTES);
    let Mc = pick(r, [0.1, 0.2, 0.25, 0.5, 1, 2]);
    let V = pick(r, [100, 200, 250, 500, 1000]);
    for (let i = 0; i < 20 && !exact2((s.M * Mc * V) / 1000); i++) {
      s = pick(r, SOLUTES);
      Mc = pick(r, [0.1, 0.2, 0.25, 0.5, 1, 2]);
      V = pick(r, [100, 200, 250, 500, 1000]);
    }
    if (!exact2((s.M * Mc * V) / 1000)) s = SOLUTES[0];
    const w = (s.M * Mc * V) / 1000;
    const n = (Mc * V) / 1000;
    const u = withUnit('mol/L');
    return {
      prompt: `${fmtNum(w)} g of ${s.f} (molar mass ${fmtNum(s.M)} g/mol) is dissolved in water to make ${V} mL of solution. What is the molarity?`,
      answer: u(Mc),
      distractors: [u((w * 1000) / V), u(n), u(2 * Mc), u(Mc / 2)],
      explanation: `Moles = ${fmtNum(w)}/${fmtNum(s.M)} = ${fmtNum(n)} mol. Volume = ${V} mL = ${fmtNum(V / 1000)} L. Molarity = ${fmtNum(n)}/${fmtNum(V / 1000)} = ${sn(Mc)} mol/L.`,
      difficulty: 'easy',
      fill: near(Mc, 0.05, u),
    };
  },
  function limitingReagent(r: Rng): Draft {
    const h = int(r, 1, 8);
    let o = pick(r, [0.5, 1, 1.5, 2, 2.5, 3, 4]);
    if (h === 2 * o) o += 0.5;
    const water = 18 * Math.min(h, 2 * o);
    const u = withUnit('g');
    return {
      prompt: `${2 * h} g of H₂ reacts with ${fmtNum(32 * o)} g of O₂: 2H₂ + O₂ → 2H₂O. What mass of water is formed? (H = 1, O = 16)`,
      answer: u(water),
      distractors: [u(18 * Math.max(h, 2 * o)), u(2 * h + 32 * o), u(18 * Math.min(h, o)), u(water / 2)],
      explanation: `Moles: H₂ = ${h}, O₂ = ${fmtNum(o)}. H₂ needed for all the O₂ = ${fmtNum(2 * o)} mol, so the limiting reagent is ${h < 2 * o ? 'H₂' : 'O₂'}. Water formed = ${fmtNum(Math.min(h, 2 * o))} mol × 18 = ${sn(water)} g.`,
      difficulty: 'medium',
      fill: near(water, 9, u),
    };
  },
  function percentComposition(r: Rng): Draft {
    const c = pick(r, PERCENT);
    const p = (100 * c.a * c.n) / c.M;
    const pc = withUnit('%');
    return {
      prompt: `What is the percentage by mass of ${c.el} in ${c.f}? (H = 1, C = 12, N = 14, O = 16, Na = 23, Mg = 24, S = 32, Ca = 40, Fe = 56)`,
      answer: pc(p),
      distractors: [pc((100 * c.a * (c.n === 1 ? 2 : 1)) / c.M), pc(100 - p), pc((100 * c.a * c.n) / (c.M - c.a * c.n))],
      explanation: `Molar mass of ${c.f} = ${c.M} g/mol, containing ${c.n} × ${c.a} = ${c.a * c.n} g of ${c.el}. % = ${c.a * c.n}/${c.M} × 100 = ${sn(p)}%.`,
      difficulty: 'easy',
      fill: near(p, 5, pc),
    };
  },
];

const PH_SPECIES = [
  { f: 'HCl', acid: true, n: 1 },
  { f: 'HNO₃', acid: true, n: 1 },
  { f: 'H₂SO₄', acid: true, n: 2 },
  { f: 'NaOH', acid: false, n: 1 },
  { f: 'KOH', acid: false, n: 1 },
  { f: 'Ba(OH)₂', acid: false, n: 2 },
] as const;
const decimal = (x: number, places: number) => x.toFixed(places).replace(/0+$/, '').replace(/\.$/, '');
const equilibrium = [
  function strongPH(r: Rng): Draft {
    const s = pick(r, PH_SPECIES);
    const k = int(r, 1, 4);
    const conc = s.n === 2 ? 5 * 10 ** -(k + 1) : 10 ** -k;
    const pH = s.acid ? k : 14 - k;
    const ion = s.acid ? '[H⁺]' : '[OH⁻]';
    const ds = s.acid
      ? [fmtNum(s.n === 2 ? k + 0.3 : k + 1), fmtNum(14 - k), fmtNum(k + 1), fmtNum(k + 2)]
      : [fmtNum(k), fmtNum(s.n === 2 ? 14 - k - 0.3 : 13 - k), fmtNum(15 - k), fmtNum(12 - k)];
    return {
      prompt: `What is the pH of a ${decimal(conc, k + 2)} M aqueous solution of ${s.f} at 25 °C? (Assume complete dissociation; log 2 ≈ 0.3.)`,
      answer: fmtNum(pH),
      distractors: ds,
      explanation: `${s.f} gives ${s.n} ${s.acid ? 'H⁺' : 'OH⁻'} per formula unit: ${ion} = ${s.n} × ${decimal(conc, k + 2)} = 10⁻${k} M. ${s.acid ? `pH = ${k}` : `pOH = ${k}, so pH = 14 − ${k} = ${14 - k}`}.`,
      difficulty: s.n === 2 ? 'medium' : 'easy',
    };
  },
  function kcFromConcentrations(r: Rng): Draft {
    const kind = pick(r, ['HI', 'PCl5', 'SO3'] as const);
    const c = () => int(r, 1, 9); // tenths of mol/L
    const t = (x: number) => fmtNum(x / 10);
    if (kind === 'HI') {
      const hi = c();
      const h = c();
      const i = c();
      return {
        prompt: `For H₂(g) + I₂(g) ⇌ 2HI(g), the equilibrium concentrations are [H₂] = ${t(h)} M, [I₂] = ${t(i)} M and [HI] = ${t(hi)} M. Find Kc.`,
        answer: fracOrDec(hi * hi, h * i),
        distractors: [fracOrDec(h * i, hi * hi), fracOrDec(10 * hi, h * i), fracOrDec(20 * hi, h * i)],
        explanation: `Kc = [HI]² / ([H₂][I₂]) = ${t(hi)}² / (${t(h)} × ${t(i)}) = ${fracOrDec(hi * hi, h * i)}. Stoichiometric coefficients become powers.`,
        difficulty: 'medium',
        extras: [fracOrDec(hi * hi, 2 * h * i), fracOrDec(2 * hi * hi, h * i)],
      };
    }
    if (kind === 'PCl5') {
      const p5 = c();
      const p3 = c();
      const cl = c();
      return {
        prompt: `For PCl₅(g) ⇌ PCl₃(g) + Cl₂(g), the equilibrium concentrations are [PCl₅] = ${t(p5)} M, [PCl₃] = ${t(p3)} M and [Cl₂] = ${t(cl)} M. Find Kc.`,
        answer: fracOrDec(p3 * cl, 10 * p5),
        distractors: [fracOrDec(10 * p5, p3 * cl), fracOrDec(p3 + cl, p5), fracOrDec(p3, p5)],
        explanation: `Kc = [PCl₃][Cl₂] / [PCl₅] = (${t(p3)} × ${t(cl)}) / ${t(p5)} = ${fracOrDec(p3 * cl, 10 * p5)} mol/L. Products over reactants.`,
        difficulty: 'easy',
        extras: [fracOrDec(cl, p5), fracOrDec(2 * p3 * cl, 10 * p5)],
      };
    }
    const s3 = c();
    const s2 = c();
    const o = c();
    return {
      prompt: `For 2SO₂(g) + O₂(g) ⇌ 2SO₃(g), the equilibrium concentrations are [SO₂] = ${t(s2)} M, [O₂] = ${t(o)} M and [SO₃] = ${t(s3)} M. Find Kc.`,
      answer: fracOrDec(10 * s3 * s3, s2 * s2 * o),
      distractors: [fracOrDec(s2 * s2 * o, 10 * s3 * s3), fracOrDec(10 * s3, s2 * o), fracOrDec(10 * s3 * s3, s2 * o)],
      explanation: `Kc = [SO₃]² / ([SO₂]²[O₂]) = ${t(s3)}² / (${t(s2)}² × ${t(o)}) = ${fracOrDec(10 * s3 * s3, s2 * s2 * o)} L/mol.`,
      difficulty: 'medium',
      extras: [fracOrDec(20 * s3 * s3, s2 * s2 * o), fracOrDec(5 * s3 * s3, s2 * s2 * o)],
    };
  },
];

const K_HALF = [[5, '1.386 × 10⁻¹'], [10, '6.93 × 10⁻²'], [20, '3.465 × 10⁻²'], [30, '2.31 × 10⁻²'], [50, '1.386 × 10⁻²'], [100, '6.93 × 10⁻³']] as const;
const kinetics = [
  function firstOrderHalfLife(r: Rng): Draft {
    const [t, k] = pick(r, K_HALF);
    const u = withUnit('min');
    return {
      prompt: `A first-order reaction has rate constant k = ${k} min⁻¹. What is its half-life? (ln 2 = 0.693)`,
      answer: u(t),
      distractors: [u(t / 0.693), u(2 * t), u(t / 2)],
      explanation: `For first order, t½ = 0.693/k = 0.693 / (${k}) = ${t} min — independent of the starting concentration.`,
      difficulty: 'easy',
      fill: near(t, t / 5, u),
    };
  },
  function percentCompletion(r: Rng): Draft {
    const n = int(r, 1, 4);
    const T = pick(r, [10, 15, 20, 25, 30, 40]);
    const pct = 100 * (1 - 1 / 2 ** n);
    const u = withUnit('min');
    return {
      prompt: `A first-order reaction has a half-life of ${T} min. How long does it take to reach ${fmtNum(pct)}% completion?`,
      answer: u(n * T),
      distractors: [u((pct / 50) * T), u((n + 1) * T), u(T * 2 ** n), u((n - 1) * T)],
      explanation: `${fmtNum(pct)}% complete means ${fmtNum(100 - pct)}% = (1/2)^${n} remains, i.e. ${n} half-lives: ${n} × ${T} = ${n * T} min. First-order decay is not linear in time.`,
      difficulty: 'medium',
      fill: near(n * T, T / 2, u),
    };
  },
  function orderFromData(r: Rng): Draft {
    const x = int(r, 0, 2);
    const y = int(r, 0, 2);
    const fA = pick(r, [2, 3]);
    const fB = pick(r, [2, 3]);
    const a = int(r, 1, 3) / 10;
    const b = int(r, 1, 3) / 10;
    const r0 = int(r, 1, 9);
    const rate = (m: number) => `${sci(r0 * m, -3)} mol L⁻¹ s⁻¹`;
    const total = x + y;
    return {
      prompt: `For A + B → products: Exp 1: [A] = ${fmtNum(a)} M, [B] = ${fmtNum(b)} M, rate = ${rate(1)}. Exp 2: [A] = ${fmtNum(a * fA)} M, [B] = ${fmtNum(b)} M, rate = ${rate(fA ** x)}. Exp 3: [A] = ${fmtNum(a)} M, [B] = ${fmtNum(b * fB)} M, rate = ${rate(fB ** y)}. What is the overall order of the reaction?`,
      answer: String(total),
      distractors: [String(x), String(y), String(x * y), String(total + 1), String(Math.abs(x - y))],
      explanation: `Exp 2 vs 1: [A] × ${fA} changes the rate × ${fA ** x} = ${fA}^${x}, so order in A = ${x}. Exp 3 vs 1: [B] × ${fB} changes the rate × ${fB ** y} = ${fB}^${y}, so order in B = ${y}. Overall order = ${x} + ${y} = ${total}.`,
      difficulty: 'medium',
      extras: ['0', '1', '2', '3', '4', '5'],
    };
  },
];

const COLLIGATIVE = [
  { f: 'glucose', i: 1 },
  { f: 'urea', i: 1 },
  { f: 'NaCl', i: 2 },
  { f: 'KCl', i: 2 },
  { f: 'CaCl₂', i: 3 },
  { f: 'K₂SO₄', i: 3 },
  { f: 'AlCl₃', i: 4 },
] as const;
const solutions = [
  function molality(r: Rng): Draft {
    let s = pick(r, SOLUTES);
    let n = pick(r, [0.05, 0.1, 0.2, 0.25, 0.5, 1]);
    for (let i = 0; i < 20 && !exact2(s.M * n); i++) {
      s = pick(r, SOLUTES);
      n = pick(r, [0.05, 0.1, 0.2, 0.25, 0.5, 1]);
    }
    if (!exact2(s.M * n)) s = SOLUTES[0];
    const W = pick(r, [100, 200, 250, 500, 1000]);
    const w = s.M * n;
    const m = (n * 1000) / W;
    const u = withUnit('mol/kg');
    return {
      prompt: `${fmtNum(w)} g of ${s.f} (molar mass ${fmtNum(s.M)} g/mol) is dissolved in ${W} g of water. What is the molality of the solution?`,
      answer: u(m),
      distractors: [u((w * 1000) / W), u((n * 1000) / (W + w)), u(n), u(2 * m)],
      explanation: `Moles of solute = ${fmtNum(w)}/${fmtNum(s.M)} = ${fmtNum(n)} mol. Molality = moles per kg of SOLVENT = ${fmtNum(n)} / ${fmtNum(W / 1000)} = ${sn(m)} mol/kg.`,
      difficulty: 'easy',
      fill: near(m, m / 4, u),
    };
  },
  function colligative(r: Rng): Draft {
    const s = pick(r, COLLIGATIVE);
    const m = pick(r, [0.1, 0.2, 0.25, 0.5, 1]);
    const deg = (x: number) => `${sn3(x)} °C`;
    if (r() < 0.5) {
      const dT = s.i * 1.86 * m;
      return {
        prompt: `What is the freezing point of a ${fmtNum(m)} mol/kg aqueous solution of ${s.f}? (Kf of water = 1.86 K kg mol⁻¹${s.i > 1 ? '; assume complete dissociation' : ''})`,
        answer: deg(-dT),
        distractors: [deg(dT), deg(-1.86 * m), deg(-(s.i + 1) * 1.86 * m), deg(-(s.i + 2) * 1.86 * m)],
        explanation: `van 't Hoff factor i = ${s.i}. ΔTf = i Kf m = ${s.i} × 1.86 × ${fmtNum(m)} = ${sn3(dT)} K, so the solution freezes at 0 − ${sn3(dT)} = ${deg(-dT)}.`,
        difficulty: 'medium',
      };
    }
    const dT = s.i * 0.52 * m;
    return {
      prompt: `What is the boiling point of a ${fmtNum(m)} mol/kg aqueous solution of ${s.f} at 1 atm? (Kb of water = 0.52 K kg mol⁻¹${s.i > 1 ? '; assume complete dissociation' : ''})`,
      answer: deg(100 + dT),
      distractors: [deg(100 - dT), deg(100 + 0.52 * m), deg(100 + (s.i + 1) * 0.52 * m), deg(100 + (s.i + 2) * 0.52 * m)],
      explanation: `i = ${s.i}. ΔTb = i Kb m = ${s.i} × 0.52 × ${fmtNum(m)} = ${sn3(dT)} K, so it boils at 100 + ${sn3(dT)} = ${deg(100 + dT)}.`,
      difficulty: 'medium',
    };
  },
];

const OX_NUMBERS = [
  { el: 'Cr', in: 'K₂Cr₂O₇', ans: '+6', wrong: ['+7', '+12', '+3'], why: '2(+1) + 2x + 7(−2) = 0 → x = +6' },
  { el: 'Mn', in: 'KMnO₄', ans: '+7', wrong: ['+6', '+8', '+4'], why: '(+1) + x + 4(−2) = 0 → x = +7' },
  { el: 'S', in: 'H₂SO₄', ans: '+6', wrong: ['+4', '+8', '−2'], why: '2(+1) + x + 4(−2) = 0 → x = +6' },
  { el: 'S', in: 'Na₂S₂O₃', ans: '+2', wrong: ['+4', '+6', '+3'], why: '2(+1) + 2x + 3(−2) = 0 → x = +2 (average)' },
  { el: 'N', in: 'HNO₃', ans: '+5', wrong: ['+3', '+6', '−3'], why: '(+1) + x + 3(−2) = 0 → x = +5' },
  { el: 'N', in: 'NH₄⁺', ans: '−3', wrong: ['+3', '−4', '+4'], why: 'x + 4(+1) = +1 → x = −3' },
  { el: 'Cl', in: 'KClO₃', ans: '+5', wrong: ['+3', '+7', '−1'], why: '(+1) + x + 3(−2) = 0 → x = +5' },
  { el: 'P', in: 'H₃PO₄', ans: '+5', wrong: ['+3', '+4', '+6'], why: '3(+1) + x + 4(−2) = 0 → x = +5' },
  { el: 'Fe', in: 'Fe₃O₄', ans: '+8/3', wrong: ['+2', '+3', '+8'], why: '3x + 4(−2) = 0 → x = +8/3 (average of one Fe²⁺ and two Fe³⁺)' },
  { el: 'O', in: 'H₂O₂', ans: '−1', wrong: ['−2', '+1', '+2'], why: 'peroxide: 2(+1) + 2x = 0 → x = −1' },
  { el: 'Cr', in: 'CrO₅', ans: '+6', wrong: ['+10', '+5', '+8'], why: 'CrO₅ has one oxide O (−2) and two peroxide O₂²⁻ groups (−1 each O): x − 2 − 4 = 0 → x = +6' },
  { el: 'S', in: 'Na₂S₄O₆', ans: '+2.5', wrong: ['+2', '+5', '+10'], why: '2(+1) + 4x + 6(−2) = 0 → x = +2.5 (average)' },
  { el: 'Mn', in: 'K₂MnO₄', ans: '+6', wrong: ['+7', '+4', '+8'], why: '2(+1) + x + 4(−2) = 0 → x = +6' },
  { el: 'N', in: 'N₂H₄', ans: '−2', wrong: ['+2', '−3', '−4'], why: '2x + 4(+1) = 0 → x = −2' },
  { el: 'C', in: 'HCHO', ans: '0', wrong: ['+2', '−2', '+4'], why: '2(+1) + x + (−2) = 0 → x = 0' },
] as const;
const ELECTRODES = [
  ['Zn²⁺/Zn', -0.76, 2], ['Cu²⁺/Cu', 0.34, 2], ['Ag⁺/Ag', 0.8, 1], ['Fe²⁺/Fe', -0.44, 2], ['Ni²⁺/Ni', -0.25, 2],
  ['Mg²⁺/Mg', -2.37, 2], ['Pb²⁺/Pb', -0.13, 2], ['Al³⁺/Al', -1.66, 3], ['Cd²⁺/Cd', -0.4, 2], ['Sn²⁺/Sn', -0.14, 2],
] as const;
const round2 = (x: number) => Math.round(x * 100) / 100;
const redoxElectro = [
  function oxidationNumber(r: Rng): Draft {
    const e = pick(r, OX_NUMBERS);
    const fix = (s: string) => s.replace('-', MINUS);
    return {
      prompt: `What is the oxidation number of ${e.el} in ${e.in}?`,
      answer: fix(e.ans),
      distractors: e.wrong.map(fix),
      explanation: `Take H = +1, O = −2 (unless peroxide), alkali metals = +1: ${e.why}.`,
      difficulty: 'easy',
    };
  },
  function cellEmf(r: Rng): Draft {
    const i = int(r, 0, ELECTRODES.length - 1);
    let j = int(r, 0, ELECTRODES.length - 2);
    if (j >= i) j++;
    const [c, a] = ELECTRODES[i]![1] > ELECTRODES[j]![1] ? [ELECTRODES[i]!, ELECTRODES[j]!] : [ELECTRODES[j]!, ELECTRODES[i]!];
    const E = round2(c[1] - a[1]);
    const u = withUnit('V');
    return {
      prompt: `Standard reduction potentials: E°(${a[0]}) = ${sn(a[1])} V and E°(${c[0]}) = ${sn(c[1])} V. What is the standard emf of the galvanic cell made from these two electrodes?`,
      answer: u(E),
      distractors: [u(round2(c[1] + a[1])), u(-E), u(round2(2 * c[1] - a[1])), u(round2(Math.abs(c[1]) + Math.abs(a[1]))), u(c[1])],
      explanation: `The electrode with the higher reduction potential (${c[0]}) is the cathode. E°cell = E°cathode − E°anode = ${sn(c[1])} − (${sn(a[1])}) = ${sn(E)} V. E° values are never multiplied by stoichiometric coefficients.`,
      difficulty: 'easy',
      fill: (k) => u(round2(E + offset(k) * 0.1)),
    };
  },
  function gibbsFromEmf(r: Rng): Draft {
    const n = pick(r, [1, 2, 3, 6]);
    const E = pick(r, [0.46, 1.1, 0.78, 0.34, 1.56, 0.59, 2.0, 0.2]);
    const G = -n * 96.5 * E; // kJ/mol
    const u = withUnit('kJ/mol');
    return {
      prompt: `A cell reaction involves the transfer of ${n} mole${n > 1 ? 's' : ''} of electrons and has E°cell = ${fmtNum(E)} V. Find ΔG° for the reaction. (F = 96500 C/mol)`,
      answer: u(G),
      distractors: [u(-G), u(-96.5 * E), u(G * 1000), u((-G * 2) / n)],
      explanation: `ΔG° = −nFE° = −${n} × 96500 × ${fmtNum(E)} J/mol = ${sn(G * 1000)} J/mol = ${sn(G)} kJ/mol. Negative ΔG° ↔ positive E° ↔ spontaneous.`,
      difficulty: 'medium',
      fill: (k) => u(G + offset(k) * 10),
    };
  },
];

const SPECIES = [['H', 1], ['He⁺', 2], ['Li²⁺', 3], ['Be³⁺', 4]] as const;
const ratio = (a: number, b: number) => {
  const g = gcd(a, b);
  return `${a / g} : ${b / g}`;
};
const atomic = [
  function bohrRatio(r: Rng): Draft {
    const [s1, Z1] = pick(r, SPECIES);
    const [s2, Z2] = pick(r, SPECIES);
    const n1 = int(r, 1, 4);
    let n2 = int(r, 1, 4);
    if (n2 === n1 && Z1 === Z2) n2 = n1 === 4 ? 3 : n1 + 1;
    const extras = ['1 : 1', '1 : 2', '2 : 1', '1 : 4', '4 : 1', '1 : 9', '9 : 1'];
    if (r() < 0.5) {
      return {
        prompt: `In the Bohr model, what is the ratio of the radius of orbit n = ${n1} of ${s1} to the radius of orbit n = ${n2} of ${s2}?`,
        answer: ratio(n1 * n1 * Z2, n2 * n2 * Z1),
        distractors: [ratio(n2 * n2 * Z1, n1 * n1 * Z2), ratio(n1 * n1, n2 * n2), ratio(n1 * Z2, n2 * Z1), ratio(n1 * n1 * Z1, n2 * n2 * Z2)],
        explanation: `rₙ = 0.529 n²/Z Å, so r₁ : r₂ = (${n1}²/${Z1}) : (${n2}²/${Z2}) = ${ratio(n1 * n1 * Z2, n2 * n2 * Z1)}.`,
        difficulty: 'medium',
        extras,
      };
    }
    return {
      prompt: `In the Bohr model, what is the ratio of the energy of the electron in orbit n = ${n1} of ${s1} to that in orbit n = ${n2} of ${s2}?`,
      answer: ratio(Z1 * Z1 * n2 * n2, Z2 * Z2 * n1 * n1),
      distractors: [ratio(Z2 * Z2 * n1 * n1, Z1 * Z1 * n2 * n2), ratio(Z1 * n2, Z2 * n1), ratio(n2 * n2, n1 * n1), ratio(Z1 * Z1, Z2 * Z2)],
      explanation: `Eₙ = −13.6 Z²/n² eV, so E₁ : E₂ = (${Z1}²/${n1}²) : (${Z2}²/${n2}²) = ${ratio(Z1 * Z1 * n2 * n2, Z2 * Z2 * n1 * n1)} (both negative, so the signs cancel).`,
      difficulty: 'medium',
      extras,
    };
  },
  function spectralLines(r: Rng): Draft {
    const n2 = int(r, 3, 8);
    const n1 = int(r, 1, n2 - 2);
    const d = n2 - n1;
    const lines = (d * (d + 1)) / 2;
    return {
      prompt: `Electrons in a sample of hydrogen atoms are excited to n = ${n2} and fall back ${n1 === 1 ? 'to the ground state' : `only as far as n = ${n1}`}. What is the maximum number of different spectral lines emitted?`,
      answer: String(lines),
      distractors: [String(d), String((n2 * (n2 - 1)) / 2), String((d * (d - 1)) / 2), String(d * (d + 1)), String(n2 - 1)],
      explanation: `Number of lines = Δn(Δn + 1)/2 with Δn = ${n2} − ${n1} = ${d}: ${d} × ${d + 1}/2 = ${lines}.${n1 === 1 ? ` (Same as n(n − 1)/2 with n = ${n2}.)` : ''}`,
      difficulty: 'easy',
      fill: near(lines, 1, String),
    };
  },
  function bohrEnergy(r: Rng): Draft {
    const [s, Z] = pick(r, SPECIES);
    const n = int(r, 1, 4);
    const E = (-13.6 * Z * Z) / (n * n);
    const u = withUnit('eV');
    return {
      prompt: `Using the Bohr model, find the energy of the electron in the orbit n = ${n} of ${s}. (Energy of H ground state = −13.6 eV)`,
      answer: u(E),
      distractors: [u(-E), u((-13.6 * Z) / (n * n)), u((-13.6 * Z * Z) / n), u((-13.6 * n * n) / (Z * Z))],
      explanation: `Eₙ = −13.6 Z²/n² eV = −13.6 × ${Z * Z} / ${n * n} = ${sn(E)} eV.`,
      difficulty: 'easy',
      fill: (k) => u(E + offset(k) * 1.7),
    };
  },
];

const chemThermo = [
  function gibbsValue(r: Rng): Draft {
    let H = int(r, -120, 120);
    if (H === 0) H = 40;
    const S = (r() < 0.5 ? -1 : 1) * 10 * int(r, 1, 25);
    const T = pick(r, [250, 298, 300, 400, 500, 1000]);
    const G = H - (T * S) / 1000;
    const u = withUnit('kJ/mol');
    return {
      prompt: `For a reaction at ${T} K, ΔH = ${sn(H)} kJ/mol and ΔS = ${sn(S)} J K⁻¹ mol⁻¹. Find ΔG.`,
      answer: u(G),
      distractors: [u(H - T * S), u(H + (T * S) / 1000), u(H - ((T - 273) * S) / 1000)],
      explanation: `Convert ΔS to kJ: ${sn(S / 1000)} kJ K⁻¹ mol⁻¹. ΔG = ΔH − TΔS = ${sn(H)} − ${T} × (${sn(S / 1000)}) = ${sn(G)} kJ/mol.`,
      difficulty: 'medium',
      fill: (k) => u(G + offset(k) * 5),
    };
  },
  function crossoverTemperature(r: Rng): Draft {
    const S = pick(r, [50, 80, 100, 120, 125, 150, 200, 250]);
    const T = pick(r, [300, 350, 400, 500, 600, 800, 1000, 1200]);
    const H = (T * S) / 1000;
    const u = withUnit('K');
    return {
      prompt: `For a reaction, ΔH = +${sn(H)} kJ/mol and ΔS = +${S} J K⁻¹ mol⁻¹ (both roughly constant). Above what temperature does it become spontaneous?`,
      answer: u(T),
      distractors: [u(H / S), u(T - 273), u(T + 273)],
      explanation: `Spontaneous when ΔG = ΔH − TΔS < 0, i.e. T > ΔH/ΔS = ${sn(H)} × 1000 / ${S} = ${T} K. Remember to convert kJ to J.`,
      difficulty: 'medium',
      fill: near(T, 50, u),
    };
  },
  function spontaneitySigns(r: Rng): Draft {
    const hNeg = r() < 0.5;
    const sPos = r() < 0.5;
    const H = int(r, 10, 200);
    const S = 10 * int(r, 2, 30);
    const opts = ['Spontaneous at all temperatures', 'Non-spontaneous at all temperatures', 'Spontaneous only at low temperatures', 'Spontaneous only at high temperatures'] as const;
    const ans = hNeg && sPos ? opts[0] : !hNeg && !sPos ? opts[1] : hNeg ? opts[2] : opts[3];
    const Tc = (1000 * H) / S;
    const why =
      hNeg === sPos
        ? `ΔH and −TΔS have the same sign at every temperature, so ΔG is always ${hNeg ? 'negative' : 'positive'}.`
        : `ΔG changes sign at T = ΔH/ΔS = ${sn(Tc)} K; ${hNeg ? 'below' : 'above'} it ΔG < 0.`;
    return {
      prompt: `A reaction has ΔH = ${hNeg ? MINUS : '+'}${H} kJ/mol and ΔS = ${sPos ? '+' : MINUS}${S} J K⁻¹ mol⁻¹. Assuming both are constant, which statement is correct?`,
      answer: ans,
      distractors: opts.filter((o) => o !== ans),
      explanation: `ΔG = ΔH − TΔS. ${why}`,
      difficulty: 'easy',
    };
  },
];

// ---------------------------------------------------------------------------------------------
// Mathematics

const nonZero = (r: Rng, lo: number, hi: number) => {
  const v = int(r, lo, hi - 1);
  return v >= 0 ? v + 1 : v;
};
const quadratic = [
  function sumOfSquares(r: Rng): Draft {
    const p = nonZero(r, -6, 6);
    const q = nonZero(r, -6, 6);
    const a = int(r, 1, 3);
    const s = p + q;
    const pr = p * q;
    const eq = `${poly([[a, 'x²'], [-a * s, 'x'], [a * pr, '']])} = 0`;
    if (r() < 0.5) {
      return {
        prompt: `If α and β are the roots of ${eq}, find α² + β².`,
        answer: sn(s * s - 2 * pr),
        distractors: [sn(s * s), sn(s * s + 2 * pr), sn(s * s - pr), sn(pr)],
        explanation: `α + β = ${sn(s)}, αβ = ${sn(pr)}. α² + β² = (α + β)² − 2αβ = ${sn(s * s)} − (${sn(2 * pr)}) = ${sn(s * s - 2 * pr)}.`,
        difficulty: 'easy',
        fill: (k) => sn(s * s - 2 * pr + offset(k)),
      };
    }
    return {
      prompt: `If α and β are the roots of ${eq}, find α/β + β/α.`,
      answer: frac(s * s - 2 * pr, pr),
      distractors: [frac(s * s, pr), frac(s * s - 2 * pr, -pr), frac(pr, s * s - 2 * pr), frac(s * s + 2 * pr, pr)],
      explanation: `α/β + β/α = (α² + β²)/(αβ) = ((α + β)² − 2αβ)/(αβ) = (${sn(s * s)} − (${sn(2 * pr)}))/(${sn(pr)}) = ${frac(s * s - 2 * pr, pr)}.`,
      difficulty: 'medium',
      fill: (k) => frac(s * s - 2 * pr + offset(k), pr),
    };
  },
  function equalRoots(r: Rng): Draft {
    const a = int(r, 1, 5);
    const t = int(r, 1, 6);
    const c = a * t * t;
    const k = 2 * a * t;
    return {
      prompt: `For what positive value of k does ${poly([[a, 'x²']])} + kx + ${c} = 0 have equal roots?`,
      answer: String(k),
      distractors: [String(a * t), String(4 * a * c), String(2 * t), String(4 * a * t)],
      explanation: `Equal roots ⇔ discriminant = 0: k² − 4 × ${a} × ${c} = 0 → k² = ${4 * a * c} → k = ${k}.`,
      difficulty: 'easy',
      fill: near(k, 1, String),
    };
  },
  function natureOfRoots(r: Rng): Draft {
    const a = int(r, 1, 4);
    const b = nonZero(r, -9, 9);
    const kind = pick(r, ['distinct', 'equal', 'complex'] as const);
    let c: number;
    if (kind === 'equal' && b % 2 === 0 && (b * b) % (4 * a) === 0) c = (b * b) / (4 * a);
    else if (kind === 'complex') c = Math.floor((b * b) / (4 * a)) + int(r, 1, 6);
    else c = Math.floor((b * b) / (4 * a)) - int(r, 1, 8);
    const D = b * b - 4 * a * c;
    const isSq = D >= 0 && Number.isInteger(Math.sqrt(D));
    const ans = D < 0 ? 'Non-real (complex conjugate) roots' : D === 0 ? 'Real and equal roots' : isSq ? 'Real, distinct and rational roots' : 'Real, distinct and irrational roots';
    const opts = ['Non-real (complex conjugate) roots', 'Real and equal roots', 'Real, distinct and rational roots', 'Real, distinct and irrational roots'];
    return {
      prompt: `What is the nature of the roots of ${poly([[a, 'x²'], [b, 'x'], [c, '']])} = 0?`,
      answer: ans,
      distractors: opts.filter((o) => o !== ans),
      explanation: `D = b² − 4ac = ${b * b} − 4 × ${a} × (${sn(c)}) = ${sn(D)}. ${D < 0 ? 'D < 0, so the roots are non-real.' : D === 0 ? 'D = 0, so the roots are real and equal.' : isSq ? `D > 0 and a perfect square (${Math.sqrt(D)}²), with integer coefficients, so the roots are real, distinct and rational.` : 'D > 0 but not a perfect square, so the roots are real, distinct and irrational.'}`,
      difficulty: 'easy',
    };
  },
];

const sequences = [
  function apSum(r: Rng): Draft {
    const a = int(r, -10, 20);
    const d = nonZero(r, -5, 8);
    const n = int(r, 8, 30);
    const S = (n * (2 * a + (n - 1) * d)) / 2;
    const terms = [0, 1, 2].map((i) => sn(a + i * d)).join(', ');
    return {
      prompt: `Find the sum of the first ${n} terms of the AP ${terms}, …`,
      answer: sn(S),
      distractors: [sn((n * (2 * a + n * d)) / 2), sn(n * (2 * a + (n - 1) * d)), sn(a + (n - 1) * d), sn(((n - 1) * (2 * a + (n - 2) * d)) / 2)],
      explanation: `a = ${sn(a)}, d = ${sn(d)}. Sₙ = n/2 [2a + (n − 1)d] = ${n}/2 × [${sn(2 * a)} + ${n - 1} × (${sn(d)})] = ${sn(S)}.`,
      difficulty: 'easy',
      fill: (k) => sn(S + offset(k) * Math.abs(d)),
    };
  },
  function apTerm(r: Rng): Draft {
    const a = int(r, -10, 20);
    const d = nonZero(r, -5, 8);
    const p = int(r, 2, 6);
    const q = p + int(r, 2, 6);
    const t = q + int(r, 3, 15);
    const T = (k: number) => a + (k - 1) * d;
    return {
      prompt: `The ${ordinal(p)} term of an AP is ${sn(T(p))} and its ${ordinal(q)} term is ${sn(T(q))}. Find its ${ordinal(t)} term.`,
      answer: sn(T(t)),
      distractors: [sn(a + t * d), sn(a + (t - 2) * d), sn(T(p) + (t - p + 1) * d), sn(T(q) * 2 - T(p))],
      explanation: `(${q} − ${p})d = ${sn(T(q))} − (${sn(T(p))}) → d = ${sn(d)}. Then a = ${sn(T(p))} − ${p - 1} × (${sn(d)}) = ${sn(a)}, and the ${ordinal(t)} term = a + ${t - 1}d = ${sn(T(t))}.`,
      difficulty: 'medium',
      fill: (k) => sn(T(t) + offset(k) * Math.abs(d)),
    };
  },
  function gpSum(r: Rng): Draft {
    const a = int(r, 1, 5);
    const q = pick(r, [2, 3]);
    const n = int(r, 4, 8);
    const S = (a * (q ** n - 1)) / (q - 1);
    return {
      prompt: `Find the sum of the first ${n} terms of the GP ${a}, ${a * q}, ${a * q * q}, …`,
      answer: String(S),
      distractors: [String(a * q ** (n - 1)), String((a * (q ** (n - 1) - 1)) / (q - 1)), String(a * (q ** n - 1)), String((a * (q ** (n + 1) - 1)) / (q - 1))],
      explanation: `a = ${a}, r = ${q}. Sₙ = a(rⁿ − 1)/(r − 1) = ${a}(${q}${sup(n)} − 1)/${q - 1} = ${a} × ${q ** n - 1}/${q - 1} = ${S}.`,
      difficulty: 'easy',
    };
  },
  function infiniteGp(r: Rng): Draft {
    const a = int(r, 1, 20);
    const k = int(r, 2, 5);
    const sgn = r() < 0.5 ? 1 : -1;
    // r = sgn/k → S = a/(1 − r) = ak/(k − sgn)
    return {
      prompt: `Find the sum to infinity of the GP whose first term is ${a} and common ratio is ${frac(sgn, k)}.`,
      answer: frac(a * k, k - sgn),
      distractors: [frac(a * k, k + sgn), frac(a * sgn, k - sgn), frac(a * (k - sgn), k)],
      explanation: `|r| < 1, so S∞ = a/(1 − r) = ${a}/(1 − (${frac(sgn, k)})) = ${a}/(${frac(k - sgn, k)}) = ${frac(a * k, k - sgn)}.`,
      difficulty: 'easy',
      extras: [frac(a * k + 1, k - sgn), frac(a, k)],
    };
  },
];

const WORDS = ['LEVEL', 'BANANA', 'APPLE', 'LETTER', 'SUCCESS', 'ALGEBRA', 'INDIA', 'ASSESS', 'PEPPER', 'BALLOON', 'ENGINEER', 'STATISTICS', 'COMMITTEE', 'CALCULUS'] as const;
const pnc = [
  function wordArrangements(r: Rng): Draft {
    const w = pick(r, WORDS);
    const counts = new Map<string, number>();
    for (const ch of w) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    const reps = [...counts.entries()].filter(([, c]) => c > 1);
    const den = reps.reduce((p, [, c]) => p * fact(c), 1);
    const ans = fact(w.length) / den;
    return {
      prompt: `In how many distinct ways can the letters of the word ${w} be arranged?`,
      answer: String(ans),
      distractors: [String(fact(w.length)), String(fact(w.length) / 2), String(ans * 2), String(ans / 2)],
      extras: [String(fact(w.length - 1)), String(ans * 3), String(ans * 4)],
      explanation: `${w.length} letters with repeats ${reps.map(([ch, c]) => `${ch} × ${c}`).join(', ')}: ${w.length}! / (${reps.map(([, c]) => `${c}!`).join(' × ')}) = ${fact(w.length)} / ${den} = ${ans}.`,
      difficulty: 'easy',
    };
  },
  function committee(r: Rng): Draft {
    const m = int(r, 4, 8);
    const w = int(r, 3, 6);
    const size = int(r, 3, 5);
    if (r() < 0.5) {
      const k = int(r, 1, Math.min(w, size - 1));
      const ans = nCr(m, size - k) * nCr(w, k);
      return {
        prompt: `A committee of ${size} is to be formed from ${m} men and ${w} women so that it has exactly ${k} wom${k === 1 ? 'an' : 'en'}. In how many ways can this be done?`,
        answer: String(ans),
        distractors: [String(nCr(m + w, size)), String(nCr(m, size - k) + nCr(w, k)), String(nCr(m, k) * nCr(w, size - k))],
        explanation: `Choose the women and the men independently and multiply: C(${w}, ${k}) × C(${m}, ${size - k}) = ${nCr(w, k)} × ${nCr(m, size - k)} = ${ans}.`,
        difficulty: 'medium',
        fill: near(ans, 5, String),
      };
    }
    const ans = nCr(m + w, size) - nCr(m, size);
    return {
      prompt: `A committee of ${size} is to be formed from ${m} men and ${w} women so that it has at least one woman. In how many ways can this be done?`,
      answer: String(ans),
      distractors: [String(w * nCr(m + w - 1, size - 1)), String(nCr(m + w, size)), String(nCr(m + w, size) - nCr(w, size))],
      explanation: `Count all committees and remove those with no women: C(${m + w}, ${size}) − C(${m}, ${size}) = ${nCr(m + w, size)} − ${nCr(m, size)} = ${ans}. (Picking "one woman, then anyone" over-counts.)`,
      difficulty: 'medium',
      fill: near(ans, 5, String),
    };
  },
  function circular(r: Rng): Draft {
    const n = int(r, 5, 9);
    if (r() < 0.5) {
      return {
        prompt: `In how many ways can ${n} people be seated around a round table? (Only relative positions matter.)`,
        answer: String(fact(n - 1)),
        distractors: [String(fact(n)), String(fact(n - 1) / 2), String(2 * fact(n - 1))],
        explanation: `Fix one person to remove rotations; arrange the remaining ${n - 1}: (${n} − 1)! = ${fact(n - 1)}.`,
        difficulty: 'easy',
      };
    }
    const ans = 2 * fact(n - 2);
    return {
      prompt: `In how many ways can ${n} people be seated around a round table if two particular people must sit next to each other?`,
      answer: String(ans),
      distractors: [String(fact(n - 2)), String(2 * fact(n - 1)), String(fact(n - 1))],
      explanation: `Glue the pair into one unit: ${n - 1} units around a table give (${n - 1} − 1)! = ${fact(n - 2)} ways, and the pair can swap: 2 × ${fact(n - 2)} = ${ans}.`,
      difficulty: 'medium',
    };
  },
];

const binomial = [
  function coefficient(r: Rng): Draft {
    const a = int(r, 1, 3);
    const b = pick(r, [1, 2, 3, -1, -2]);
    const n = int(r, 4, 7);
    const k = int(r, 1, n - 1);
    const ans = nCr(n, k) * a ** k * b ** (n - k);
    const expr = `(${poly([[a, 'x'], [b, '']])})${sup(n)}`;
    return {
      prompt: `Find the coefficient of x${k === 1 ? '' : sup(k)} in the expansion of ${expr}.`,
      answer: sn(ans),
      distractors: [
        sn(nCr(n, k) * a ** (n - k) * b ** k),
        sn(b < 0 ? Math.abs(ans) : nCr(n, k + 1) * a ** k * b ** (n - k)),
        sn(nCr(n, k)),
        sn(nCr(n, k - 1) * a ** k * b ** (n - k)),
      ],
      explanation: `General term: C(${n}, r)(${a === 1 ? '' : a}x)^r(${sn(b)})^(${n} − r). For x${k === 1 ? '' : sup(k)} take r = ${k}: C(${n}, ${k}) × ${a}${sup(k)} × (${sn(b)})${sup(n - k)} = ${nCr(n, k)} × ${a ** k} × ${sn(b ** (n - k))} = ${sn(ans)}.`,
      difficulty: 'medium',
      fill: (i) => sn(ans + offset(i) * nCr(n, k)),
    };
  },
  function constantTerm(r: Rng): Draft {
    const c = int(r, 1, 3);
    if (r() < 0.5) {
      const n = pick(r, [3, 6, 9]);
      const k = (2 * n) / 3;
      const ans = nCr(n, k) * c ** k;
      return {
        prompt: `Find the term independent of x in the expansion of (x² + ${c}/x)${sup(n)}.`,
        answer: String(ans),
        distractors: [String(nCr(n, k) * c ** (n - k)), String(nCr(n, k)), String(nCr(n, k - 1) * c ** (k - 1))],
        explanation: `T(r+1) = C(${n}, r)(x²)^(${n} − r)(${c}/x)^r has power of x = 2(${n} − r) − r = ${2 * n} − 3r. Setting it to 0 gives r = ${k}: C(${n}, ${k}) × ${c}${sup(k)} = ${nCr(n, k)} × ${c ** k} = ${ans}.`,
        difficulty: 'hard',
        fill: near(ans, nCr(n, k), String),
      };
    }
    const n = pick(r, [4, 6, 8]);
    const k = n / 2;
    const ans = nCr(n, k) * c ** k;
    return {
      prompt: `Find the term independent of x in the expansion of (x + ${c}/x)${sup(n)}.`,
      answer: String(ans),
      distractors: [String(nCr(n, k)), String(nCr(n, k - 1) * c ** (k - 1)), String(nCr(n, k) * c ** n)],
      explanation: `Power of x in C(${n}, r)x^(${n} − r)(${c}/x)^r is ${n} − 2r = 0 → r = ${k}. Term = C(${n}, ${k}) × ${c}${sup(k)} = ${nCr(n, k)} × ${c ** k} = ${ans}.`,
      difficulty: 'medium',
      fill: near(ans, nCr(n, k), String),
    };
  },
];

const rows = (m: number[][]) => m.map((row) => `(${row.map(sn).join(', ')})`).join(', ');
const matrices = [
  function determinant(r: Rng): Draft {
    if (r() < 0.5) {
      const [a, b, c, d] = [int(r, -6, 9), int(r, -6, 9), int(r, -6, 9), int(r, -6, 9)];
      const det = a * d - b * c;
      return {
        prompt: `Find the determinant of the 2 × 2 matrix with rows ${rows([[a, b], [c, d]])}.`,
        answer: sn(det),
        distractors: [sn(a * d + b * c), sn(b * c - a * d), sn(a * c - b * d)],
        explanation: `|A| = ad − bc = (${sn(a)})(${sn(d)}) − (${sn(b)})(${sn(c)}) = ${sn(a * d)} − (${sn(b * c)}) = ${sn(det)}.`,
        difficulty: 'easy',
        fill: (k) => sn(det + offset(k)),
      };
    }
    const m = [0, 1, 2].map(() => [int(r, -3, 5), int(r, -3, 5), int(r, -3, 5)]);
    const [[a, b, c], [d, e, f], [g, h, i]] = m as [[number, number, number], [number, number, number], [number, number, number]];
    const c1 = a * (e * i - f * h);
    const c2 = b * (d * i - f * g);
    const c3 = c * (d * h - e * g);
    const det = c1 - c2 + c3;
    return {
      prompt: `Find the determinant of the 3 × 3 matrix with rows ${rows(m)}.`,
      answer: sn(det),
      distractors: [sn(c1 + c2 + c3), sn(-det), sn(a * e * i + b * f * g + c * d * h)],
      explanation: `Expand along row 1 with signs + − +: ${sn(a)}(${sn(e * i - f * h)}) − (${sn(b)})(${sn(d * i - f * g)}) + (${sn(c)})(${sn(d * h - e * g)}) = ${sn(c1)} − (${sn(c2)}) + (${sn(c3)}) = ${sn(det)}.`,
      difficulty: 'medium',
      fill: (k) => sn(det + offset(k)),
    };
  },
  function singularK(r: Rng): Draft {
    const a = nonZero(r, -6, 6);
    const b = nonZero(r, -6, 6);
    const c = nonZero(r, -5, 5);
    return {
      prompt: `For what value of k is the matrix with rows (k, ${sn(a)}), (${sn(b)}, ${sn(c)}) singular (non-invertible)?`,
      answer: frac(a * b, c),
      distractors: [frac(-a * b, c), frac(c, a * b), sn(a * b * c)],
      explanation: `Singular ⇔ determinant = 0: k × ${sn(c)} − (${sn(a)})(${sn(b)}) = 0 → k = ${sn(a * b)}/${sn(c)} = ${frac(a * b, c)}. Such a matrix has no inverse.`,
      difficulty: 'easy',
      fill: (k) => frac(a * b + offset(k) * c, c),
    };
  },
  function determinantProperties(r: Rng): Draft {
    const n = pick(r, [2, 3]);
    const d = pick(r, [2, 3, 4, 5, -2, -3]);
    const kind = pick(r, ['kA', 'adj', 'inv'] as const);
    if (kind === 'kA') {
      const k = pick(r, [2, 3]);
      return {
        prompt: `A is a square matrix of order ${n} with |A| = ${sn(d)}. Find |${k}A|.`,
        answer: sn(k ** n * d),
        distractors: [sn(k * d), sn(k ** (n === 2 ? 3 : 2) * d), sn(n * k * d)],
        explanation: `Each of the ${n} rows is multiplied by ${k}, so |${k}A| = ${k}${sup(n)}|A| = ${k ** n} × ${sn(d)} = ${sn(k ** n * d)}.`,
        difficulty: 'easy',
        fill: (i) => sn(k ** n * d + offset(i) * d),
      };
    }
    if (kind === 'adj') {
      return {
        prompt: `A is a square matrix of order ${n} with |A| = ${sn(d)}. Find |adj A|.`,
        answer: sn(d ** (n - 1)),
        distractors: [sn(d ** n), sn(d ** (n + 1)), frac(1, d), sn(-(d ** (n - 1)))],
        explanation: `|adj A| = |A|^(n − 1) = (${sn(d)})${sup(n - 1)} = ${sn(d ** (n - 1))}.`,
        difficulty: 'medium',
      };
    }
    return {
      prompt: `A is an invertible square matrix of order ${n} with |A| = ${sn(d)}. Find |A⁻¹|.`,
      answer: frac(1, d),
      distractors: [sn(d), frac(-1, d), frac(1, d * d), frac(1, d ** n)],
      explanation: `A A⁻¹ = I, so |A||A⁻¹| = 1 and |A⁻¹| = 1/|A| = ${frac(1, d)}.`,
      difficulty: 'easy',
    };
  },
];

const TRIPLES = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [7, 24, 25]] as const;
const I_VALUES = ['2', '0', '−2', '2i', '−2i', '1 + i', '1 − i', '−1 + i', '−1 − i'];
const iPow = (n: number): [number, number] => [[1, 0], [0, 1], [-1, 0], [0, -1]][((n % 4) + 4) % 4] as [number, number];
const complex = [
  function modulus(r: Rng): Draft {
    const [x1, y1, m1] = pick(r, TRIPLES);
    const [x2, y2, m2] = pick(r, TRIPLES.filter((t) => t[2] !== m1));
    const z1 = cx(x1 * (r() < 0.5 ? 1 : -1), y1 * (r() < 0.5 ? 1 : -1));
    const z2 = cx(x2 * (r() < 0.5 ? 1 : -1), y2 * (r() < 0.5 ? 1 : -1));
    if (r() < 0.5) {
      return {
        prompt: `If z₁ = ${z1} and z₂ = ${z2}, find |z₁z₂|.`,
        answer: String(m1 * m2),
        distractors: [String(m1 + m2), String(m1 * m1 * m2 * m2), String((x1 + y1) * (x2 + y2))],
        explanation: `|z₁z₂| = |z₁||z₂| = √(${x1}² + ${y1}²) × √(${x2}² + ${y2}²) = ${m1} × ${m2} = ${m1 * m2}. No need to multiply out.`,
        difficulty: 'easy',
        fill: near(m1 * m2, 5, String),
      };
    }
    return {
      prompt: `If z₁ = ${z1} and z₂ = ${z2}, find |z₁/z₂|.`,
      answer: frac(m1, m2),
      distractors: [frac(m2, m1), frac(m1 * m1, m2 * m2), frac(x1 + y1, x2 + y2)],
      explanation: `|z₁/z₂| = |z₁|/|z₂| = ${m1}/${m2}${gcd(m1, m2) > 1 ? ` = ${frac(m1, m2)}` : ''}.`,
      difficulty: 'easy',
      extras: [frac(m1 + 1, m2), frac(m1, m2 + 1)],
    };
  },
  function powersOfI(r: Rng): Draft {
    const n1 = int(r, 10, 120);
    const n2 = int(r, 10, 120);
    const [a1, b1] = iPow(n1);
    const [a2, b2] = iPow(n2);
    const ans = cx(a1 + a2, b1 + b2);
    const [c1, d1] = iPow(n1 + 1);
    return {
      prompt: `Simplify i${sup(n1)} + i${sup(n2)}, where i = √−1.`,
      answer: ans,
      distractors: [cx(c1 + a2, d1 + b2), cx(a1 - a2, b1 - b2), cx(-(a1 + a2), -(b1 + b2))],
      explanation: `Powers of i repeat every 4. ${n1} mod 4 = ${n1 % 4}, so i${sup(n1)} = ${cx(a1, b1)}; ${n2} mod 4 = ${n2 % 4}, so i${sup(n2)} = ${cx(a2, b2)}. Sum = ${ans}.`,
      difficulty: 'easy',
      extras: I_VALUES,
    };
  },
  function onePlusIPower(r: Rng): Draft {
    const k = int(r, 2, 6);
    const s = r() < 0.5 ? 1 : -1; // (1 + s i)² = 2si
    const p = 2 ** k;
    const [re, im] = iPow(k);
    // (2si)^k = 2^k s^k i^k
    const sk = s ** k;
    const ans = cx(p * sk * re, p * sk * im);
    const [re1, im1] = iPow(k + 1);
    return {
      prompt: `Simplify (${cx(1, s)})${sup(2 * k)}.`,
      answer: ans,
      distractors: [String(p), cx(p * sk * re1, p * sk * im1), cx(-p * sk * re, -p * sk * im), cx(p * p * sk * re, p * p * sk * im)],
      explanation: `(${cx(1, s)})² = 1 ${s > 0 ? '+' : MINUS} 2i + i² = ${cx(0, 2 * s)}. So (${cx(1, s)})${sup(2 * k)} = (${cx(0, 2 * s)})${sup(k)} = ${s > 0 ? '' : `(${MINUS}1)${sup(k)} × `}2${sup(k)} × i${sup(k)} = ${ans}.`,
      difficulty: 'medium',
    };
  },
];

const NORMALS = [[3, 4], [4, 3], [5, 12], [12, 5], [6, 8], [8, 6]] as const;
const coordinate = [
  function pointLineDistance(r: Rng): Draft {
    const [A0, B0] = pick(r, NORMALS);
    const A = A0 * (r() < 0.5 ? 1 : -1);
    const B = B0 * (r() < 0.5 ? 1 : -1);
    const h = Math.hypot(A, B);
    let C = int(r, -20, 20);
    const x0 = int(r, -5, 5);
    const y0 = int(r, -5, 5);
    if (A * x0 + B * y0 + C === 0) C += 1;
    const N = Math.abs(A * x0 + B * y0 + C);
    return {
      prompt: `Find the perpendicular distance of the point (${sn(x0)}, ${sn(y0)}) from the line ${poly([[A, 'x'], [B, 'y'], [C, '']])} = 0.`,
      answer: frac(N, h),
      distractors: [frac(N, h * h), frac(Math.abs(A * x0 + B * y0), h), frac(N, Math.abs(A) + Math.abs(B))],
      explanation: `d = |Ax₀ + By₀ + C| / √(A² + B²) = |${sn(A * x0)} + (${sn(B * y0)}) + (${sn(C)})| / √(${A * A} + ${B * B}) = ${N}/${h} = ${frac(N, h)}.`,
      difficulty: 'easy',
      fill: (k) => (N + offset(k) > 0 ? frac(N + offset(k), h) : ''),
    };
  },
  function circle(r: Rng): Draft {
    const g = int(r, -6, 6);
    const f = int(r, -6, 6);
    const rad = int(r, 1, 8);
    const c = g * g + f * f - rad * rad;
    const rest = poly([[2 * g, 'x'], [2 * f, 'y'], [c, '']]);
    const eq = `x² + y²${rest === '0' ? '' : rest.startsWith(MINUS) ? ` ${MINUS} ${rest.slice(1)}` : ` + ${rest}`} = 0`;
    if (r() < 0.5) {
      const ds = [String(rad * rad), surd(4 * g * g + 4 * f * f - c)];
      if (g * g + f * f + c > 0) ds.unshift(surd(g * g + f * f + c));
      return {
        prompt: `Find the radius of the circle ${eq}.`,
        answer: String(rad),
        distractors: ds,
        explanation: `Compare with x² + y² + 2gx + 2fy + c = 0: g = ${sn(g)}, f = ${sn(f)}, c = ${sn(c)}. r = √(g² + f² − c) = √(${g * g} + ${f * f} − (${sn(c)})) = √${rad * rad} = ${rad}.`,
        difficulty: 'easy',
        fill: near(rad, 1, String),
      };
    }
    const pt = (x: number, y: number) => `(${sn(x)}, ${sn(y)})`;
    return {
      prompt: `Find the centre of the circle ${eq}.`,
      answer: pt(-g, -f),
      distractors: [pt(g, f), pt(-2 * g, -2 * f), pt(-f, -g), pt(2 * g, 2 * f)],
      explanation: `x² + y² + 2gx + 2fy + c = 0 has centre (−g, −f). Here 2g = ${sn(2 * g)} and 2f = ${sn(2 * f)}, so the centre is ${pt(-g, -f)}.`,
      difficulty: 'easy',
      extras: [pt(-g + 1, -f), pt(-g, -f + 1), pt(-g - 1, -f - 1)],
    };
  },
  function slope(r: Rng): Draft {
    const x1 = int(r, -6, 6);
    const y1 = int(r, -6, 6);
    const x2 = x1 + nonZero(r, -6, 6);
    const y2 = y1 + nonZero(r, -6, 6);
    const dy = y2 - y1;
    const dx = x2 - x1;
    return {
      prompt: `Find the slope of the line through (${sn(x1)}, ${sn(y1)}) and (${sn(x2)}, ${sn(y2)}).`,
      answer: frac(dy, dx),
      distractors: [frac(dx, dy), frac(-dy, dx), frac(-dx, dy)],
      explanation: `m = (y₂ − y₁)/(x₂ − x₁) = (${sn(y2)} − (${sn(y1)}))/(${sn(x2)} − (${sn(x1)})) = ${sn(dy)}/${sn(dx)} = ${frac(dy, dx)}.`,
      difficulty: 'easy',
      fill: (k) => frac(dy + offset(k), dx),
    };
  },
];

const UNIT_TRIPLES = [[1, 2, 2, 3], [2, 3, 6, 7], [1, 4, 8, 9], [2, 6, 9, 11], [4, 4, 7, 9], [3, 4, 12, 13]] as const;
const vectors = [
  function projection(r: Rng): Draft {
    const [b1, b2, b3, mb] = pick(r, UNIT_TRIPLES);
    const s = () => (r() < 0.5 ? 1 : -1);
    const b = [b1 * s(), b2 * s(), b3 * s()] as const;
    const a = [nonZero(r, -5, 5), int(r, -5, 5), int(r, -5, 5)];
    let dot = a[0]! * b[0] + a[1]! * b[1] + a[2]! * b[2];
    if (dot === 0) {
      a[0] = a[0]! + 1 === 0 ? 2 : a[0]! + 1;
      dot = a[0] * b[0] + a[1]! * b[1] + a[2]! * b[2];
    }
    return {
      prompt: `Find the scalar projection of a = ${vec(a[0]!, a[1]!, a[2]!)} on b = ${vec(b[0], b[1], b[2])}.`,
      answer: frac(dot, mb),
      distractors: [sn(dot), frac(dot, mb * mb), frac(-dot, mb)],
      explanation: `a·b = ${sn(a[0]! * b[0])} + (${sn(a[1]! * b[1])}) + (${sn(a[2]! * b[2])}) = ${sn(dot)}; |b| = √(${b1 * b1} + ${b2 * b2} + ${b3 * b3}) = ${mb}. Projection = a·b/|b| = ${frac(dot, mb)}.`,
      difficulty: 'medium',
      fill: (k) => frac(dot + offset(k), mb),
    };
  },
  function perpendicularLambda(r: Rng): Draft {
    const p = nonZero(r, -5, 5);
    const q = nonZero(r, -5, 5);
    const rr = pick(r, [1, 2, -1, -2, 3]);
    const s = nonZero(r, -4, 4);
    const t = nonZero(r, -4, 4);
    const num = -(p * s + q * t);
    return {
      prompt: `For what value of λ are the vectors ${poly([[1, 'λî'], [p, 'ĵ'], [q, 'k̂']])} and ${vec(rr, s, t)} perpendicular?`,
      answer: frac(num, rr),
      distractors: [frac(-num, rr), sn(num), frac(-(p * s - q * t), rr)],
      explanation: `Perpendicular ⇔ dot product = 0: ${sn(rr)}λ + (${sn(p * s)}) + (${sn(q * t)}) = 0 → λ = ${frac(num, rr)}.`,
      difficulty: 'easy',
      fill: (k) => frac(num + offset(k), rr),
    };
  },
  function resultantMagnitude(r: Rng): Draft {
    const p = int(r, 2, 8);
    const q = int(r, 2, 8);
    const th = pick(r, [60, 90, 120] as const);
    const cross = th === 60 ? p * q : th === 120 ? -p * q : 0; // 2pq cos θ
    const sq = p * p + q * q + cross;
    return {
      prompt: `Vectors a and b have |a| = ${p}, |b| = ${q} and the angle between them is ${th}°. Find |a + b|.`,
      answer: surd(sq),
      distractors: [surd(p * p + q * q), surd(p * p + q * q - cross), String(p + q), surd(p * p + q * q + 2 * cross)],
      explanation: `|a + b|² = |a|² + |b|² + 2|a||b| cos θ = ${p * p} + ${q * q} + 2 × ${p} × ${q} × cos ${th}° = ${sq}, so |a + b| = ${surd(sq)}.`,
      difficulty: 'medium',
      fill: (k) => surd(sq + offset(k)),
    };
  },
];

const CARD_EVENTS = [
  { e: 'a king or a heart', ans: [16, 52], wrong: [[17, 52], [4, 52], [13, 52]], why: '4 kings + 13 hearts − 1 king of hearts (counted twice) = 16 cards' },
  { e: 'a face card (J, Q or K)', ans: [12, 52], wrong: [[16, 52], [3, 52], [12, 13]], why: '3 face cards in each of 4 suits = 12 cards' },
  { e: 'a red card or an ace', ans: [28, 52], wrong: [[30, 52], [26, 52], [2, 52]], why: '26 red + 4 aces − 2 red aces = 28 cards' },
  { e: 'neither a heart nor a king', ans: [36, 52], wrong: [[35, 52], [39, 52], [16, 52]], why: 'Not (heart or king) = 52 − 16 = 36 cards' },
] as const;
const probability = [
  function twoDice(r: Rng): Draft {
    const kind = pick(r, ['eq', 'ge', 'mult'] as const);
    let c = 0;
    let s = 0;
    let text = '';
    if (kind === 'eq') {
      s = int(r, 3, 11);
      text = `the sum is ${s}`;
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === s) c++;
    } else if (kind === 'ge') {
      s = int(r, 5, 11);
      text = `the sum is at least ${s}`;
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= s) c++;
    } else {
      s = pick(r, [3, 4, 5]);
      text = `the sum is a multiple of ${s}`;
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if ((a + b) % s === 0) c++;
    }
    return {
      prompt: `Two fair dice are thrown. What is the probability that ${text}?`,
      answer: frac(c, 36),
      distractors: [c <= 11 ? frac(c, 11) : frac(c - 1, 36), frac(36 - c, 36), frac(c + 1, 36), frac(c, 12)],
      explanation: `There are 36 equally likely ordered outcomes, of which ${c} satisfy "${text}". Probability = ${c}/36 = ${frac(c, 36)}. (The 11 possible sums are NOT equally likely.)`,
      difficulty: 'easy',
      fill: (k) => (c + offset(k) > 0 && c + offset(k) < 36 ? frac(c + offset(k), 36) : ''),
    };
  },
  function binomialTrials(r: Rng): Draft {
    if (r() < 0.5) {
      const n = int(r, 3, 8);
      const k = int(r, 1, n - 1);
      const tot = 2 ** n;
      return {
        prompt: `A fair coin is tossed ${n} times. What is the probability of getting exactly ${k} head${k > 1 ? 's' : ''}?`,
        answer: frac(nCr(n, k), tot),
        distractors: [frac(1, tot), frac(k, n), frac(nCr(n, k), 2 * tot), frac(nCr(n, k - 1), tot)],
        explanation: `P(X = ${k}) = C(${n}, ${k}) (1/2)${sup(n)} = ${nCr(n, k)}/${tot} = ${frac(nCr(n, k), tot)}.`,
        difficulty: 'medium',
        fill: (i) => (nCr(n, k) + offset(i) > 0 ? frac(nCr(n, k) + offset(i), tot) : ''),
      };
    }
    const n = int(r, 2, 4);
    const k = int(r, 1, n);
    const num = nCr(n, k) * 5 ** (n - k);
    const den = 6 ** n;
    return {
      prompt: `A fair die is thrown ${n} times. What is the probability of getting exactly ${k} six${k > 1 ? 'es' : ''}?`,
      answer: frac(num, den),
      distractors: [frac(1, 6 ** k), frac(nCr(n, k), den), frac(5 ** (n - k), den), frac(k, 6)],
      explanation: `P = C(${n}, ${k}) (1/6)${sup(k)} (5/6)${sup(n - k)} = ${nCr(n, k)} × ${5 ** (n - k)} / ${den} = ${frac(num, den)}.`,
      difficulty: 'medium',
      fill: (i) => (num + offset(i) > 0 ? frac(num + offset(i), den) : ''),
    };
  },
  function cards(r: Rng): Draft {
    if (r() < 0.5) {
      const ev = pick(r, CARD_EVENTS);
      return {
        prompt: `One card is drawn at random from a well-shuffled pack of 52 cards. What is the probability that it is ${ev.e}?`,
        answer: frac(ev.ans[0], ev.ans[1]),
        distractors: ev.wrong.map(([a, b]) => frac(a, b)),
        explanation: `${ev.why}. Probability = ${ev.ans[0]}/52 = ${frac(ev.ans[0], ev.ans[1])}.`,
        difficulty: 'easy',
      };
    }
    const [what, good] = pick(r, [['aces', 4], ['kings', 4], ['hearts', 13], ['red cards', 26], ['face cards', 12]] as const);
    const num = nCr(good, 2);
    const den = nCr(52, 2);
    return {
      prompt: `Two cards are drawn at random from a pack of 52 without replacement. What is the probability that both are ${what}?`,
      answer: frac(num, den),
      distractors: [frac(good * good, 52 * 52), frac(good, 52), frac(2 * good, 52)],
      explanation: `P = C(${good}, 2)/C(52, 2) = ${num}/${den} = ${frac(num, den)} (equivalently ${good}/52 × ${good - 1}/51). Squaring ${good}/52 would assume replacement.`,
      difficulty: 'medium',
    };
  },
];

const integration = [
  function definitePolynomial(r: Rng): Draft {
    const p = int(r, 1, 6);
    const q = int(r, -5, 5);
    const c = int(r, -5, 5);
    const a = int(r, -2, 2);
    const b = a + int(r, 1, 3);
    const six = 2 * p * (b ** 3 - a ** 3) + 3 * q * (b * b - a * a) + 6 * c * (b - a);
    const f = (x: number) => p * x * x + q * x + c;
    const lim = (x: number) => (x < 0 ? `(${sn(x)})` : String(x));
    return {
      prompt: `Evaluate ∫ from ${sn(a)} to ${b} of (${poly([[p, 'x²'], [q, 'x'], [c, '']])}) dx.`,
      answer: frac(six, 6),
      distractors: [
        sn(p * (b ** 3 - a ** 3) + q * (b * b - a * a) + c * (b - a)),
        sn(f(b) - f(a)),
        frac(2 * p * b ** 3 + 3 * q * b * b + 6 * c * b, 6),
        frac(six, 3),
      ],
      explanation: `Antiderivative F(x) = ${poly([[p, 'x³/3'], [q, 'x²/2'], [c, 'x']])}. F(${b}) − F${lim(a)} = ${frac(2 * p * b ** 3 + 3 * q * b * b + 6 * c * b, 6)} − (${frac(2 * p * a ** 3 + 3 * q * a * a + 6 * c * a, 6)}) = ${frac(six, 6)}.`,
      difficulty: 'easy',
      fill: (k) => frac(six + 6 * offset(k), 6),
    };
  },
  function areaBetweenCurves(r: Rng): Draft {
    if (r() < 0.5) {
      const k = int(r, 1, 6);
      const u = (s: string) => `${s} sq. units`;
      return {
        prompt: `Find the area enclosed between the parabola y = x² and the line y = ${k === 1 ? '' : k}x.`,
        answer: u(frac(k ** 3, 6)),
        distractors: [u(frac(k ** 3, 3)), u(frac(k ** 3, 2)), u(frac(k * k, 6))],
        explanation: `They meet at x = 0 and x = ${k}. Area = ∫₀^${k} (${k === 1 ? '' : k}x − x²) dx = ${k}³/2 − ${k}³/3 = ${k}³/6 = ${frac(k ** 3, 6)}.`,
        difficulty: 'medium',
        extras: [u(frac(k ** 3, 12)), u(frac(5 * k ** 3, 6))],
      };
    }
    const m = int(r, 1, 5);
    const u = (s: string) => `${s} sq. units`;
    return {
      prompt: `Find the area enclosed between the parabola y = x² and the line y = ${m * m}.`,
      answer: u(frac(4 * m ** 3, 3)),
      distractors: [u(frac(2 * m ** 3, 3)), u(String(2 * m ** 3)), u(frac(8 * m ** 3, 3))],
      explanation: `They meet at x = ±${m}. Area = ∫ from −${m} to ${m} of (${m * m} − x²) dx = 2[${m * m}x − x³/3]₀^${m} = 2(${m ** 3} − ${frac(m ** 3, 3)}) = ${frac(4 * m ** 3, 3)}.`,
      difficulty: 'medium',
      extras: [u(frac(m ** 3, 3)), u(frac(4 * m ** 3, 9))],
    };
  },
];

const derivatives = [
  function maxOfQuadratic(r: Rng): Draft {
    const a = int(r, 1, 5);
    const h = nonZero(r, -4, 6);
    const c = int(r, -10, 10);
    const b = 2 * a * h;
    const max = c + a * h * h;
    return {
      prompt: `Find the maximum value of f(x) = ${poly([[-a, 'x²'], [b, 'x'], [c, '']])}.`,
      answer: sn(max),
      distractors: [sn(c), sn(c - a * h * h), sn(h), sn(c + 2 * a * h * h)],
      explanation: `f'(x) = ${poly([[-2 * a, 'x'], [b, '']])} = 0 at x = ${sn(h)}; f''(x) = ${sn(-2 * a)} < 0, so it is a maximum. f(${sn(h)}) = ${sn(-a * h * h)} + ${sn(b * h)} + (${sn(c)}) = ${sn(max)}.`,
      difficulty: 'easy',
      fill: (k) => sn(max + offset(k)),
    };
  },
  function tangentSlope(r: Rng): Draft {
    const a = nonZero(r, -3, 3);
    const b = int(r, -4, 4);
    const c = int(r, -6, 6);
    const d = int(r, -5, 5);
    const x0 = nonZero(r, -3, 3);
    const slope = 3 * a * x0 * x0 + 2 * b * x0 + c;
    const val = a * x0 ** 3 + b * x0 * x0 + c * x0 + d;
    const ask = r() < 0.5;
    const fx = `y = ${poly([[a, 'x³'], [b, 'x²'], [c, 'x'], [d, '']])}`;
    if (ask || slope === 0) {
      return {
        prompt: `Find the slope of the tangent to the curve ${fx} at x = ${sn(x0)}.`,
        answer: sn(slope),
        distractors: [sn(val), sn(3 * a * x0 * x0 + b * x0 + c), sn(3 * a * x0 * x0 + 2 * b * x0), sn(a * x0 * x0 + b * x0 + c)],
        explanation: `dy/dx = ${poly([[3 * a, 'x²'], [2 * b, 'x'], [c, '']])}. At x = ${sn(x0)}: ${sn(3 * a * x0 * x0)} + (${sn(2 * b * x0)}) + (${sn(c)}) = ${sn(slope)}.`,
        difficulty: 'easy',
        fill: (k) => sn(slope + offset(k)),
      };
    }
    return {
      prompt: `Find the slope of the normal to the curve ${fx} at x = ${sn(x0)}.`,
      answer: frac(-1, slope),
      distractors: [sn(slope), frac(1, slope), sn(-slope)],
      explanation: `Tangent slope dy/dx = ${poly([[3 * a, 'x²'], [2 * b, 'x'], [c, '']])} = ${sn(slope)} at x = ${sn(x0)}. The normal is perpendicular, so its slope is −1/${sn(slope)} = ${frac(-1, slope)}.`,
      difficulty: 'medium',
      extras: [frac(-1, slope + 1), frac(-2, slope), frac(-1, 2 * slope)],
    };
  },
];

const limits = [
  function standardLimit(r: Rng): Draft {
    const a = int(r, 2, 9);
    let b = int(r, 2, 8);
    if (b >= a) b++;
    const kind = pick(r, ['sinsin', 'tan', 'cos', 'exp', 'log'] as const);
    if (kind === 'cos') {
      return {
        prompt: `Evaluate lim (x → 0) (1 − cos ${a}x) / x².`,
        answer: frac(a * a, 2),
        distractors: [String(a * a), frac(a, 2), frac(a * a, 4)],
        explanation: `1 − cos ${a}x = 2 sin²(${a}x/2), and sin(${a}x/2)/(x) → ${frac(a, 2)}. So the limit = 2 × (${frac(a, 2)})² = ${frac(a * a, 2)}.`,
        difficulty: 'medium',
        extras: [String(2 * a * a), frac(a, 4), String(a)],
      };
    }
    const expr = {
      sinsin: `sin ${a}x / sin ${b}x`,
      tan: `tan ${a}x / (${b}x)`,
      exp: `(e^(${a}x) − 1) / (${b}x)`,
      log: `ln(1 + ${a}x) / (${b}x)`,
    }[kind];
    return {
      prompt: `Evaluate lim (x → 0) ${expr}.`,
      answer: frac(a, b),
      distractors: [frac(b, a), '1', frac(a * a, b * b), '0'],
      explanation: `Use the standard limit (sin t)/t, (tan t)/t, (eᵗ − 1)/t, ln(1 + t)/t → 1 as t → 0. Rewrite with t = ${a}x: the expression → ${a}x/(${b}x) = ${frac(a, b)}.`,
      difficulty: 'easy',
    };
  },
  function powerDifference(r: Rng): Draft {
    const a = int(r, 1, 4);
    const n = int(r, 2, 6);
    const ans = n * a ** (n - 1);
    return {
      prompt: `Evaluate lim (x → ${a}) (x${sup(n)} − ${a ** n}) / (x − ${a}).`,
      answer: String(ans),
      distractors: [String(a ** (n - 1)), String(n * a ** n), String((n - 1) * a ** (n - 1)), String(n * a ** (n - 2))],
      explanation: `This is lim (xⁿ − aⁿ)/(x − a) = n aⁿ⁻¹ with a = ${a}, n = ${n}: ${n} × ${a}${sup(n - 1)} = ${ans}. (It is also the derivative of x${sup(n)} at x = ${a}.)`,
      difficulty: 'easy',
      fill: near(ans, 1, String),
    };
  },
  function rationalAtInfinity(r: Rng): Draft {
    const p = nonZero(r, -6, 6);
    const q = int(r, -9, 9);
    const c = int(r, -9, 9);
    const s = int(r, 1, 7);
    const t = nonZero(r, -9, 9);
    return {
      prompt: `Evaluate lim (x → ∞) (${poly([[p, 'x²'], [q, 'x'], [c, '']])}) / (${poly([[s, 'x²'], [t, '']])}).`,
      answer: frac(p, s),
      distractors: [frac(s, p), '0', frac(c, t), frac(p + q + c, s + t)],
      explanation: `Divide top and bottom by x²: every term with 1/x or 1/x² → 0, leaving ${sn(p)}/${s} = ${frac(p, s)}. Equal degrees → ratio of leading coefficients.`,
      difficulty: 'easy',
      extras: ['1', frac(p, 2 * s), frac(-p, s), frac(p, s + 1)],
    };
  },
];

// ---------------------------------------------------------------------------------------------

const GENERATORS: Record<string, readonly ((r: Rng) => Draft)[]> = {
  'phy-kinematics': kinematics,
  'phy-nlm': nlm,
  'phy-wep': wep,
  'phy-rotation': rotation,
  'phy-gravitation': gravitation,
  'phy-thermo': thermo,
  'phy-shm-waves': shmWaves,
  'phy-electrostatics': electrostatics,
  'phy-current': current,
  'phy-magnetism': magnetism,
  'phy-optics': optics,
  'phy-modern': modern,
  'chem-mole': mole,
  'chem-equilibrium': equilibrium,
  'chem-kinetics': kinetics,
  'chem-solutions': solutions,
  'chem-redox-electro': redoxElectro,
  'chem-atomic': atomic,
  'chem-thermo': chemThermo,
  'math-quadratic': quadratic,
  'math-sequences': sequences,
  'math-pnc': pnc,
  'math-binomial': binomial,
  'math-matrices': matrices,
  'math-complex': complex,
  'math-coordinate': coordinate,
  'math-vectors-3d': vectors,
  'math-probability': probability,
  'math-integration': integration,
  'math-derivatives': derivatives,
  'math-limits': limits,
};

/** Chapter ids (from COMP_CHAPTERS) that have offline numerical generators. */
export const COMP_GEN_CHAPTERS: readonly string[] = Object.keys(GENERATORS);

/** Template names per chapter (for docs and tests). */
export function compGenTemplates(chapter: string): string[] {
  return (GENERATORS[chapter] ?? []).map((g) => g.name);
}

const BROKEN = /NaN|Infinity|undefined/;
/** A wrong option that reads as zero ("0", "0 m/s") is never useful, so it is not offered. */
const ZERO = /^[−-]?0(\.0+)?(\s|$)/;
const LAST_RESORT = ['None of these', 'Cannot be determined from the data'];

function chapterSalt(chapter: string): number {
  let h = 0;
  for (let i = 0; i < chapter.length; i++) h = (Math.imul(h, 31) + chapter.charCodeAt(i)) >>> 0;
  return h;
}

export interface CompGenOptions {
  /** 'numeric': a numerical-value question (type the answer) instead of a four-option MCQ. */
  kind?: 'mcq' | 'numeric';
}

/**
 * One generated question for a chapter, or null when the chapter has no generator.
 * Options are four distinct strings; the right one is at answerIndex.
 * With `{ kind: 'numeric' }`: a numerical-value question, or null when the chapter has no template
 * whose answer is a clean number (see `numericGenerated`).
 */
export function compGenerated(chapter: string, seed: number, opts?: CompGenOptions): CompQuestion | null {
  if (opts?.kind === 'numeric') return numericGenerated(chapter, seed);
  const templates = GENERATORS[chapter];
  if (!templates?.length) return null;
  const r = aptitudeRng((Math.imul(seed, 7919) + chapterSalt(chapter)) >>> 0);
  const d = pick(r, templates)(r);
  const options = [d.answer];
  const key = (s: string) => s.trim().toLowerCase();
  const usable = (x: string) => !!x.trim() && !BROKEN.test(x) && !ZERO.test(x) && !options.some((o) => key(o) === key(x));
  for (const x of d.distractors) if (options.length < 4 && usable(x)) options.push(x);
  for (let i = 1; options.length < 4 && d.fill && i < 60; i++) {
    const x = d.fill(i);
    if (usable(x)) options.push(x);
  }
  for (const x of [...(d.extras ?? []), ...LAST_RESORT]) if (options.length < 4 && usable(x)) options.push(x);
  // Seeded shuffle so the right answer is not always first.
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return {
    id: `gen-${chapter}-${seed}`,
    chapter,
    source: 'generated',
    prompt: d.prompt,
    options,
    answerIndex: options.indexOf(d.answer),
    explanation: d.explanation,
    difficulty: d.difficulty,
  };
}

// ---------------------------------------------------------------------------------------------
// Numerical-value variants (JEE Main "Section B" style)

/**
 * Units a typed answer may be given in. Everything here is a plain scale, so "within 1%" is a fair
 * tolerance; °C is left out because a 1% band around 100.2 °C would be a whole degree wide.
 */
const NUMERIC_UNITS = new Set(['', 'm', 'cm', 'm/s', 'm/s²', 'km/s', 'N', 'mN', 'J', 'mJ', 'W', 'rad', 'kg m²', '%', 'Hz', 'μF', 'A', 'Ω', 'μT', 'D', 'pm', 'eV', 'V', 'K', 'g', 'min', 'mol/L', 'mol/kg', 'kJ/mol', 'sq. units']);
const NUMBER_WITH_UNIT = /^([+−-]?\d+(?:\.\d+)?)(?:\s+(.+))?$/;
const FRACTION = /^([+−-]?)(\d+)\/(\d+)$/;

/**
 * Reads an MCQ answer as a clean number: an integer or a decimal with an allowed unit, or a fraction
 * that is exact to three decimals (3/5 → 0.6, 3/8 → 0.375). Surds, π, ratios, scientific notation,
 * complex numbers, points and words return null.
 */
export function cleanNumericAnswer(answer: string): { value: number; unit: string } | null {
  const a = answer.trim();
  const m = a.match(NUMBER_WITH_UNIT);
  if (m) {
    const unit = (m[2] ?? '').trim();
    if (!NUMERIC_UNITS.has(unit)) return null;
    const value = Number(m[1]!.replace('−', '-'));
    return Number.isFinite(value) ? { value: Object.is(value, -0) ? 0 : value, unit } : null;
  }
  const f = a.match(FRACTION);
  if (f) {
    const n = Number(f[2]);
    const d = Number(f[3]);
    if (!d || (n * 1000) % d !== 0) return null;
    return { value: ((f[1] ? -1 : 1) * n) / d, unit: '' };
  }
  return null;
}

/** Draws tried before a chapter is treated as having no numerical template for this seed. */
const NUMERIC_TRIES = 30;

/**
 * A numerical-value question: the same worked templates as the MCQs, keeping only drafts whose answer
 * is a clean number. Seeded on its own stream, so MCQ outputs for existing seeds never change.
 * Integer answers must be typed exactly; decimal answers accept 1% or 0.005 either side (quiz.ts).
 */
function numericGenerated(chapter: string, seed: number): CompQuestion | null {
  const templates = GENERATORS[chapter];
  if (!templates?.length) return null;
  const r = aptitudeRng((Math.imul(seed, 7919) + chapterSalt(chapter) + 0x9e3779b9) >>> 0);
  for (let i = 0; i < NUMERIC_TRIES; i++) {
    const d = pick(r, templates)(r);
    if (BROKEN.test(d.prompt) || BROKEN.test(d.explanation)) continue;
    const clean = cleanNumericAnswer(d.answer);
    if (!clean) continue;
    return {
      id: `gen-${chapter}-${seed}-num`,
      chapter,
      source: 'generated',
      kind: 'numeric',
      prompt: d.prompt,
      options: [],
      answerIndex: -1,
      answerValue: clean.value,
      ...(clean.unit ? { unit: clean.unit } : {}),
      explanation: d.explanation,
      difficulty: d.difficulty,
    };
  }
  return null;
}

let numericChapters: readonly string[] | null = null;
/** Chapter ids that can give numerical-value questions (worked out once, then cached). */
export function compNumericChapters(): readonly string[] {
  numericChapters ??= COMP_GEN_CHAPTERS.filter((ch) => [0, 1, 2, 3, 4].some((s) => numericGenerated(ch, s) !== null));
  return numericChapters;
}
