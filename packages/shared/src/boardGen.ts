/**
 * Class 8–10 board practice that works offline: seeded question generators for chapters where the
 * numbers can change (maths and science numericals). Same approach as compGen.ts: numbers are picked
 * so the answer is exact (or cleanly rounded to 2 decimals), wrong options come from common mistakes,
 * options are shuffled with the same seeded generator and every question has a worked explanation.
 * Same chapter + seed → same question.
 */
import { aptitudeRng, fmtNum } from './aptitude';
import type { BoardQuestion } from './board';

type Rng = () => number;
type Diff = 'easy' | 'medium' | 'hard';

interface Draft {
  prompt: string;
  answer: string;
  distractors: string[];
  explanation: string;
  difficulty: Diff;
  /** Nearby wrong options when distractors coincide (i = 1, 2, 3 …); '' means skip. */
  fill: (i: number) => string;
}

const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
const MINUS = '−';
/** Signed number with a proper minus sign, at most 2 decimals. */
const sn = (n: number) => fmtNum(n).replace('-', MINUS);
const rs = (n: number) => `₹${sn(n)}`;
/** A number for use inside working: negatives in brackets, e.g. 23 × (−3). */
const br = (n: number) => (n < 0 ? `(${sn(n)})` : sn(n));
const offset = (i: number) => (i % 2 ? 1 : -1) * Math.ceil(i / 2);
/** Nearby values of a positive quantity, never zero or negative. */
const near = (value: number, by: number, format: (n: number) => string) => (i: number) => {
  const v = value + offset(i) * by;
  return v > 0 ? format(v) : '';
};
/** Nearby values that may be negative (e.g. a root or a term of an AP). */
const nearAny = (value: number, by: number, format: (n: number) => string) => (i: number) => format(value + offset(i) * by);
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
/** Reduced fraction with a proper minus sign: 3/4, −5/2, 7. */
function frac(n: number, d: number): string {
  if (d === 0) return '';
  if (n === 0) return '0';
  const s = Math.sign(n) * Math.sign(d);
  const g = gcd(Math.abs(n), Math.abs(d));
  const a = Math.abs(n) / g;
  const b = Math.abs(d) / g;
  return `${s < 0 ? MINUS : ''}${b === 1 ? a : `${a}/${b}`}`;
}
/** "+ 5" / "− 5" for writing a term after another. */
const signed = (n: number) => (n < 0 ? `${MINUS} ${-n}` : `+ ${n}`);
/** a·x written neatly: x, −x, 3x. */
const coef = (a: number, v: string) => (a === 1 ? v : a === -1 ? `${MINUS}${v}` : `${sn(a)}${v}`);
/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st. */
function ordinal(n: number): string {
  const t = n % 100;
  const suffix = t >= 11 && t <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}
/** "2 sin²30°" (a number, a space, then the term; no number when it is 1). */
const times = (a: number, v: string) => (a === 1 ? v : `${a} ${v}`);

// ---------------------------------------------------------------------------------------------
// Class 8 Mathematics

const squares: ((r: Rng) => Draft)[] = [
  function squareRoot(r) {
    let n = int(r, 11, 39);
    if (n % 10 === 0 || n % 10 === 5) n += 1;
    const sq = n * n;
    const twin = 10 * Math.floor(n / 10) + (10 - (n % 10));
    return {
      prompt: `Find the square root of ${sq}.`,
      answer: String(n),
      distractors: [String(twin), String(n + 10), String(n - 10)],
      explanation: `${n} × ${n} = ${sq}, so √${sq} = ${n}. (${twin}² = ${twin * twin} also ends in the same digit, so check by multiplying.)`,
      difficulty: 'easy',
      fill: near(n, 1, String),
    };
  },
  function cubeRoot(r) {
    const n = int(r, 4, 15);
    const c = n ** 3;
    return {
      prompt: `Find the cube root of ${c}.`,
      answer: String(n),
      distractors: [String(n + 1), String(n - 1), String(n + 2)],
      explanation: `${n} × ${n} × ${n} = ${c}, so ∛${c} = ${n}.`,
      difficulty: 'medium',
      fill: near(n, 1, String),
    };
  },
];

const linear8: ((r: Rng) => Draft)[] = [
  function oneStep(r) {
    let x = int(r, -9, 12);
    if (x === 0) x = 4;
    const a = int(r, 2, 9);
    let b = int(r, -20, 20);
    if (b === 0) b = 7;
    const c = a * x + b;
    return {
      prompt: `Solve ${a}x ${signed(b)} = ${sn(c)}.`,
      answer: `x = ${sn(x)}`,
      distractors: [`x = ${frac(c + b, a)}`, `x = ${sn(c - b)}`, `x = ${sn(-x)}`],
      explanation: `Move ${sn(b)} to the other side: ${a}x = ${sn(c)} ${signed(-b)} = ${sn(c - b)}. Divide by ${a}: x = ${sn(x)}.`,
      difficulty: 'easy',
      fill: nearAny(x, 1, (v) => `x = ${sn(v)}`),
    };
  },
  function bothSides(r) {
    const a = int(r, 3, 9);
    const c = int(r, 1, a - 1);
    let x = int(r, -8, 10);
    if (x === 0) x = 3;
    const b = int(r, -15, 15);
    const d = (a - c) * x + b;
    return {
      prompt: `Solve ${a}x ${signed(b)} = ${coef(c, 'x')} ${signed(d)}.`,
      answer: `x = ${sn(x)}`,
      distractors: [`x = ${frac(d - b, a + c)}`, `x = ${frac(d + b, a - c)}`, `x = ${sn(-x)}`],
      explanation: `Collect the x terms on one side and the numbers on the other: ${a}x − ${coef(c, 'x')} = ${sn(d)} ${signed(-b)}, so ${a - c}x = ${sn(d - b)} and x = ${sn(d - b)}/${a - c} = ${sn(x)}.`,
      difficulty: 'medium',
      fill: nearAny(x, 1, (v) => `x = ${sn(v)}`),
    };
  },
  function sumOfTwo(r) {
    const x = int(r, 10, 60);
    const k = int(r, 2, 20);
    const total = 2 * x + k;
    return {
      prompt: `One number is ${k} more than another, and their sum is ${total}. What is the larger number?`,
      answer: String(x + k),
      distractors: [String(x), String(total / 2), String(total - k)],
      explanation: `Let the smaller number be x. x + (x + ${k}) = ${total}, so 2x = ${total - k} and x = ${x}. The larger is ${x} + ${k} = ${x + k}.`,
      difficulty: 'medium',
      fill: near(x + k, 1, String),
    };
  },
];

const ratio8: ((r: Rng) => Draft)[] = [
  function percentOf(r) {
    const p = pick(r, [5, 10, 12, 15, 20, 25, 30, 40, 45, 60, 75]);
    const n = int(r, 4, 40) * 20;
    const ans = (p * n) / 100;
    return {
      prompt: `What is ${p}% of ${n}?`,
      answer: sn(ans),
      distractors: [sn((p * n) / 10), sn(n - ans), sn((p * n) / 1000)],
      explanation: `${p}% of ${n} = ${p}/100 × ${n} = ${sn(ans)}.`,
      difficulty: 'easy',
      fill: near(ans, Math.max(1, Math.round(ans / 10)), sn),
    };
  },
  function discount(r) {
    const mp = int(r, 4, 50) * 50;
    const d = pick(r, [5, 10, 15, 20, 25, 30]);
    const off = (mp * d) / 100;
    const sp = mp - off;
    return {
      prompt: `An item marked ₹${mp} is sold at a ${d}% discount. What is the selling price?`,
      answer: rs(sp),
      distractors: [rs(off), rs(mp + off), rs(mp - d)],
      explanation: `Discount = ${d}% of ₹${mp} = ₹${sn(off)}. Selling price = ${mp} − ${sn(off)} = ₹${sn(sp)}.`,
      difficulty: 'easy',
      fill: near(sp, 10, rs),
    };
  },
  function profitPercent(r) {
    const cp = int(r, 10, 80) * 10;
    const p = pick(r, [5, 10, 20, 25, 40, 50]);
    const sp = cp + (cp * p) / 100;
    const profit = sp - cp;
    return {
      prompt: `A shopkeeper buys an article for ₹${cp} and sells it for ₹${sn(sp)}. What is the profit percentage?`,
      answer: `${p}%`,
      distractors: [`${sn((profit / sp) * 100)}%`, `${sn(profit)}%`, `${sn(p / 2)}%`],
      explanation: `Profit = ${sn(sp)} − ${cp} = ₹${sn(profit)}. Profit % = profit ÷ cost price × 100 = ${sn(profit)}/${cp} × 100 = ${p}%. (Divide by the cost price, not the selling price.)`,
      difficulty: 'medium',
      fill: near(p, 5, (v) => `${sn(v)}%`),
    };
  },
  function simpleInterest(r) {
    const p = int(r, 2, 50) * 1000;
    const rate = pick(r, [4, 5, 6, 8, 10, 12]);
    const t = int(r, 2, 5);
    const si = (p * rate * t) / 100;
    return {
      prompt: `Find the simple interest on ₹${p} at ${rate}% per annum for ${t} years.`,
      answer: rs(si),
      distractors: [rs(p + si), rs((p * rate) / 100), rs((p * rate * t) / 10)],
      explanation: `SI = P × R × T / 100 = ${p} × ${rate} × ${t} / 100 = ₹${sn(si)}. (₹${sn(p + si)} would be the amount.)`,
      difficulty: 'easy',
      fill: near(si, 100, rs),
    };
  },
  function compoundInterest(r) {
    const p = int(r, 1, 20) * 1000;
    const rate = pick(r, [5, 10, 20]);
    const amount = p * (1 + rate / 100) ** 2;
    const ci = Math.round((amount - p) * 100) / 100;
    const si = (2 * p * rate) / 100;
    return {
      prompt: `Find the compound interest on ₹${p} for 2 years at ${rate}% per annum, compounded annually.`,
      answer: rs(ci),
      distractors: [rs(si), rs(amount), rs((p * rate) / 100)],
      explanation: `Amount = P(1 + R/100)² = ${p} × ${sn(1 + rate / 100)}² = ₹${sn(amount)}. CI = ${sn(amount)} − ${p} = ₹${sn(ci)}. (Simple interest would be only ₹${sn(si)}: in year 2, interest is also earned on the first year’s interest.)`,
      difficulty: 'hard',
      fill: near(ci, 10, rs),
    };
  },
];

const TRIPLES: readonly [number, number, number][] = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41]];

const pythagoras8: ((r: Rng) => Draft)[] = [
  function hypotenuse(r) {
    const [p, q, h] = pick(r, TRIPLES);
    const k = h <= 13 ? int(r, 1, 4) : 1;
    const [a, b, c] = [p * k, q * k, h * k];
    return {
      prompt: `The two shorter sides of a right triangle are ${a} cm and ${b} cm. Find the hypotenuse.`,
      answer: `${c} cm`,
      distractors: [`${a + b} cm`, `${b - a} cm`, `${c * c} cm`],
      explanation: `Hypotenuse² = ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}, so the hypotenuse is ${c} cm.`,
      difficulty: 'easy',
      fill: near(c, 1, (v) => `${v} cm`),
    };
  },
  function otherLeg(r) {
    const [p, q, h] = pick(r, TRIPLES);
    const k = h <= 13 ? int(r, 1, 4) : 1;
    const [a, b, c] = [p * k, q * k, h * k];
    return {
      prompt: `A ladder ${c} m long reaches ${b} m up a wall. How far is its foot from the wall?`,
      answer: `${a} m`,
      distractors: [`${c - b} m`, `${c + b} m`, `${Math.round(Math.sqrt(c * c + b * b) * 100) / 100} m`],
      explanation: `The ladder is the hypotenuse: distance² = ${c}² − ${b}² = ${c * c} − ${b * b} = ${a * a}, so the distance is ${a} m.`,
      difficulty: 'medium',
      fill: near(a, 1, (v) => `${v} m`),
    };
  },
];

const area8: ((r: Rng) => Draft)[] = [
  function trapezium(r) {
    const a = int(r, 4, 20);
    const b = a + int(r, 2, 14);
    const h = int(r, 2, 12);
    const area = ((a + b) * h) / 2;
    return {
      prompt: `A trapezium has parallel sides ${a} cm and ${b} cm, and the distance between them is ${h} cm. Find its area.`,
      answer: `${sn(area)} cm²`,
      distractors: [`${sn((a + b) * h)} cm²`, `${sn(((b - a) * h) / 2)} cm²`, `${sn((a * b * h) / 2)} cm²`],
      explanation: `Area = ½ × (sum of parallel sides) × height = ½ × ${a + b} × ${h} = ${sn(area)} cm².`,
      difficulty: 'easy',
      fill: near(area, 2, (v) => `${sn(v)} cm²`),
    };
  },
  function cuboid(r) {
    const l = int(r, 3, 15);
    const b = int(r, 2, 12);
    const h = int(r, 2, 10);
    const tsa = 2 * (l * b + b * h + h * l);
    const vol = l * b * h;
    const askVolume = r() < 0.5;
    return askVolume
      ? {
          prompt: `Find the volume of a cuboid ${l} cm × ${b} cm × ${h} cm.`,
          answer: `${vol} cm³`,
          distractors: [`${tsa} cm³`, `${l + b + h} cm³`, `${l * b} cm³`],
          explanation: `Volume = l × b × h = ${l} × ${b} × ${h} = ${vol} cm³.`,
          difficulty: 'easy',
          fill: near(vol, 4, (v) => `${v} cm³`),
        }
      : {
          prompt: `Find the total surface area of a cuboid ${l} cm × ${b} cm × ${h} cm.`,
          answer: `${tsa} cm²`,
          distractors: [`${tsa / 2} cm²`, `${vol} cm²`, `${2 * h * (l + b)} cm²`],
          explanation: `TSA = 2(lb + bh + hl) = 2(${l * b} + ${b * h} + ${h * l}) = ${tsa} cm². (2h(l + b) = ${2 * h * (l + b)} cm² is only the four side walls.)`,
          difficulty: 'medium',
          fill: near(tsa, 2, (v) => `${v} cm²`),
        };
  },
  function cylinder(r) {
    const rad = 7 * int(r, 1, 3);
    const h = int(r, 3, 20);
    const vol = (22 / 7) * rad * rad * h;
    const csa = 2 * (22 / 7) * rad * h;
    const askVolume = r() < 0.5;
    return askVolume
      ? {
          prompt: `Find the volume of a cylinder of radius ${rad} cm and height ${h} cm. (Take π = 22/7.)`,
          answer: `${sn(vol)} cm³`,
          distractors: [`${sn(csa)} cm³`, `${sn(vol / 3)} cm³`, `${sn((22 / 7) * rad * h)} cm³`],
          explanation: `V = πr²h = 22/7 × ${rad} × ${rad} × ${h} = ${sn(vol)} cm³.`,
          difficulty: 'medium',
          fill: near(vol, 22, (v) => `${sn(v)} cm³`),
        }
      : {
          prompt: `Find the curved surface area of a cylinder of radius ${rad} cm and height ${h} cm. (Take π = 22/7.)`,
          answer: `${sn(csa)} cm²`,
          distractors: [`${sn(csa / 2)} cm²`, `${sn(csa + 2 * (22 / 7) * rad * rad)} cm²`, `${sn(vol)} cm²`],
          explanation: `CSA = 2πrh = 2 × 22/7 × ${rad} × ${h} = ${sn(csa)} cm². (Adding the two circular ends would give the total surface area.)`,
          difficulty: 'medium',
          fill: near(csa, 22, (v) => `${sn(v)} cm²`),
        };
  },
];

// ---------------------------------------------------------------------------------------------
// Class 9 Mathematics

/** Triangles with whole-number sides and area: [a, b, c, area]. */
const HERONIAN: readonly [number, number, number, number][] = [
  [5, 5, 6, 12], [5, 5, 8, 12], [13, 14, 15, 84], [9, 10, 17, 36], [10, 13, 13, 60],
  [7, 15, 20, 42], [11, 13, 20, 66], [6, 25, 29, 60], [13, 20, 21, 126], [3, 4, 5, 6],
];

const heron: ((r: Rng) => Draft)[] = [
  function heronArea(r) {
    const [p, q, t, base] = pick(r, HERONIAN);
    const k = p + q + t <= 30 ? int(r, 1, 3) : 1;
    const [a, b, c] = [p * k, q * k, t * k];
    const s = (a + b + c) / 2;
    const area = base * k * k;
    return {
      prompt: `Using Heron’s formula, find the area of a triangle with sides ${a} cm, ${b} cm and ${c} cm.`,
      answer: `${area} cm²`,
      distractors: [`${2 * area} cm²`, `${area * area} cm²`, `${s * (s - a)} cm²`],
      explanation: `s = (${a} + ${b} + ${c})/2 = ${s}. Area = √(s(s − a)(s − b)(s − c)) = √(${s} × ${s - a} × ${s - b} × ${s - c}) = √${area * area} = ${area} cm².`,
      difficulty: 'medium',
      fill: near(area, k * 2, (v) => `${v} cm²`),
    };
  },
  function semiPerimeter(r) {
    const a = int(r, 3, 20);
    const b = int(r, 3, 20);
    const lo = Math.abs(a - b) + 1;
    const c = int(r, lo, a + b - 1);
    const s = (a + b + c) / 2;
    return {
      prompt: `What is the semi-perimeter s of a triangle with sides ${a} cm, ${b} cm and ${c} cm?`,
      answer: `${sn(s)} cm`,
      distractors: [`${a + b + c} cm`, `${sn((a + b + c) / 3)} cm`, `${sn(s + 1)} cm`],
      explanation: `s = (a + b + c)/2 = ${a + b + c}/2 = ${sn(s)} cm. (${a + b + c} cm is the full perimeter.)`,
      difficulty: 'easy',
      fill: near(s, 0.5, (v) => `${sn(v)} cm`),
    };
  },
];

/** Cone radius, height and slant height with r a multiple of 7 (so π = 22/7 gives whole numbers). */
const CONES: readonly [number, number, number][] = [[7, 24, 25], [14, 48, 50], [21, 20, 29], [35, 12, 37], [28, 45, 53]];

const surface9: ((r: Rng) => Draft)[] = [
  function coneCsa(r) {
    const [rad, h, l] = pick(r, CONES);
    const csa = 22 * (rad / 7) * l;
    return {
      prompt: `A cone has radius ${rad} cm and height ${h} cm. Find its curved surface area. (Take π = 22/7.)`,
      answer: `${csa} cm²`,
      distractors: [`${22 * (rad / 7) * h} cm²`, `${22 * (rad / 7) * (l + rad)} cm²`, `${2 * csa} cm²`],
      explanation: `Slant height l = √(${rad}² + ${h}²) = ${l} cm. CSA = πrl = 22/7 × ${rad} × ${l} = ${csa} cm². (Using the height instead of l is the common slip.)`,
      difficulty: 'medium',
      fill: near(csa, 22, (v) => `${v} cm²`),
    };
  },
  function coneVolume(r) {
    const rad = 7 * int(r, 1, 2);
    const h = 3 * int(r, 1, 8);
    const vol = (22 / 7) * rad * rad * h / 3;
    return {
      prompt: `Find the volume of a cone of radius ${rad} cm and height ${h} cm. (Take π = 22/7.)`,
      answer: `${sn(vol)} cm³`,
      distractors: [`${sn(vol * 3)} cm³`, `${sn((22 / 7) * rad * h / 3)} cm³`, `${sn(vol / 2)} cm³`],
      explanation: `V = (1/3)πr²h = (1/3) × 22/7 × ${rad} × ${rad} × ${h} = ${sn(vol)} cm³. (Forgetting the 1/3 gives the volume of a cylinder.)`,
      difficulty: 'medium',
      fill: near(vol, 22, (v) => `${sn(v)} cm³`),
    };
  },
  function sphereArea(r) {
    const rad = 7 * int(r, 1, 3);
    const hemi = r() < 0.5;
    const area = (hemi ? 3 : 4) * (22 / 7) * rad * rad;
    return hemi
      ? {
          prompt: `Find the total surface area of a solid hemisphere of radius ${rad} cm. (Take π = 22/7.)`,
          answer: `${sn(area)} cm²`,
          distractors: [`${sn((area * 2) / 3)} cm²`, `${sn((area * 4) / 3)} cm²`, `${sn(area / 3)} cm²`],
          explanation: `TSA = curved part 2πr² + flat circle πr² = 3πr² = 3 × 22/7 × ${rad * rad} = ${sn(area)} cm².`,
          difficulty: 'medium',
          fill: near(area, 22, (v) => `${sn(v)} cm²`),
        }
      : {
          prompt: `Find the surface area of a sphere of radius ${rad} cm. (Take π = 22/7.)`,
          answer: `${sn(area)} cm²`,
          distractors: [`${sn(area / 2)} cm²`, `${sn(area / 4)} cm²`, `${sn((4 / 3) * (22 / 7) * rad ** 3)} cm²`],
          explanation: `Surface area = 4πr² = 4 × 22/7 × ${rad * rad} = ${sn(area)} cm².`,
          difficulty: 'easy',
          fill: near(area, 22, (v) => `${sn(v)} cm²`),
        };
  },
  function sphereVolume(r) {
    const rad = int(r, 1, 10);
    const vol = Math.round((4 / 3) * 3.14 * rad ** 3 * 100) / 100;
    return {
      prompt: `Find the volume of a sphere of radius ${rad} cm. (Take π = 3.14.)`,
      answer: `${sn(vol)} cm³`,
      distractors: [`${sn(4 * 3.14 * rad * rad)} cm³`, `${sn(vol / 2)} cm³`, `${sn(3.14 * rad ** 3)} cm³`],
      explanation: `V = (4/3)πr³ = (4/3) × 3.14 × ${rad ** 3} = ${sn(vol)} cm³. (Half of it would be a hemisphere.)`,
      difficulty: 'medium',
      fill: near(vol, 1, (v) => `${sn(v)} cm³`),
    };
  },
];

// ---------------------------------------------------------------------------------------------
// Class 10 Mathematics

const COPRIME: readonly [number, number][] = [[2, 3], [2, 5], [3, 4], [3, 5], [4, 5], [2, 7], [3, 7], [5, 6], [4, 7], [5, 8]];

const real10: ((r: Rng) => Draft)[] = [
  function hcfLcm(r) {
    const g = int(r, 2, 12);
    const [m, n] = pick(r, COPRIME);
    const [a, b] = [g * m, g * n];
    const l = g * m * n;
    const askHcf = r() < 0.5;
    return {
      prompt: `Find the ${askHcf ? 'HCF' : 'LCM'} of ${a} and ${b}.`,
      answer: String(askHcf ? g : l),
      distractors: askHcf ? [String(l), String(a * b), String(g * m)] : [String(g), String(a * b), String(l * 2)],
      explanation: `${a} = ${g} × ${m} and ${b} = ${g} × ${n}, where ${m} and ${n} share no factor. HCF = ${g}; LCM = ${g} × ${m} × ${n} = ${l}. (Check: HCF × LCM = ${g * l} = ${a} × ${b}.)`,
      difficulty: 'easy',
      fill: near(askHcf ? g : l, askHcf ? 1 : g, String),
    };
  },
  function otherNumber(r) {
    const g = int(r, 2, 9);
    const [m, n] = pick(r, COPRIME);
    const [a, b] = [g * m, g * n];
    const l = g * m * n;
    return {
      prompt: `The HCF of two numbers is ${g} and their LCM is ${l}. One of the numbers is ${a}. Find the other.`,
      answer: String(b),
      distractors: [String(l / g), String(g * l), String(l - a)],
      explanation: `HCF × LCM = product of the numbers: ${g} × ${l} = ${a} × other, so other = ${g * l} ÷ ${a} = ${b}.`,
      difficulty: 'medium',
      fill: near(b, g, String),
    };
  },
];

/** "ax + by" written neatly. */
const lin = (a: number, b: number) => `${coef(a, 'x')} ${b < 0 ? MINUS : '+'} ${coef(Math.abs(b), 'y')}`;

const pair10: ((r: Rng) => Draft)[] = [
  function solvePair(r) {
    const x = int(r, -5, 9);
    let y = int(r, -5, 9);
    if (y === x) y = x + 2;
    const a1 = int(r, 1, 6);
    const b1 = int(r, 1, 6) * (r() < 0.5 ? -1 : 1);
    const a2 = int(r, 1, 6);
    let b2 = int(r, 1, 6) * (r() < 0.5 ? -1 : 1);
    // Parallel lines (a₁b₂ = a₂b₁) would have no unique answer; flipping b₂'s sign always fixes that.
    if (a1 * b2 - a2 * b1 === 0) b2 = -b2;
    const c1 = a1 * x + b1 * y;
    const c2 = a2 * x + b2 * y;
    const fmt = (p: number, q: number) => `x = ${sn(p)}, y = ${sn(q)}`;
    return {
      prompt: `Solve the pair of equations: ${lin(a1, b1)} = ${sn(c1)} and ${lin(a2, b2)} = ${sn(c2)}.`,
      answer: fmt(x, y),
      distractors: [fmt(y, x), fmt(-x, -y), fmt(x, -y)],
      explanation: `By elimination or substitution: x = ${sn(x)} and y = ${sn(y)}. Check: ${a1}(${sn(x)}) ${signed(b1)}(${sn(y)}) = ${sn(c1)} and ${a2}(${sn(x)}) ${signed(b2)}(${sn(y)}) = ${sn(c2)}.`,
      difficulty: 'medium',
      fill: (i) => fmt(x + offset(i), y),
    };
  },
  function consistency(r) {
    const a = int(r, 1, 5);
    const b = int(r, 1, 5);
    const c = int(r, 1, 9);
    const k = int(r, 2, 4);
    const kind = pick(r, ['coincident', 'parallel', 'unique'] as const);
    const [a2, b2, c2] = kind === 'coincident' ? [k * a, k * b, k * c] : kind === 'parallel' ? [k * a, k * b, k * c + 1] : [k * a + 1, k * b, k * c];
    const answers = { coincident: 'Infinitely many solutions', parallel: 'No solution', unique: 'Exactly one solution' };
    const why = {
      coincident: `a₁/a₂ = b₁/b₂ = c₁/c₂ = 1/${k}: the lines coincide.`,
      parallel: `a₁/a₂ = b₁/b₂ = 1/${k} but c₁/c₂ = ${c}/${c2} ≠ 1/${k}: the lines are parallel.`,
      unique: `a₁/a₂ = ${a}/${a2} ≠ b₁/b₂ = ${b}/${b2}: the lines cross at one point.`,
    };
    return {
      prompt: `How many solutions does the pair ${lin(a, b)} = ${c} and ${lin(a2, b2)} = ${c2} have?`,
      answer: answers[kind],
      distractors: Object.values(answers).filter((v) => v !== answers[kind]).concat('Exactly two solutions'),
      explanation: why[kind],
      difficulty: 'medium',
      fill: () => '',
    };
  },
];

const quadratic10: ((r: Rng) => Draft)[] = [
  function roots(r) {
    let p = int(r, -9, 9);
    let q = int(r, -9, 9);
    if (p === 0) p = 3;
    if (q === 0 || q === p) q = p === -4 ? 5 : -4;
    const [lo, hi] = p < q ? [p, q] : [q, p];
    const sum = p + q;
    const prod = p * q;
    const eq = `x² ${sum === 0 ? '' : `${signed(-sum)}x `}${signed(prod)} = 0`.replace(/ \+ 1x | − 1x /, (m) => m.replace('1x', 'x'));
    const fmt = (s: number, t: number) => `x = ${sn(s)} or x = ${sn(t)}`;
    return {
      prompt: `Find the roots of ${eq}.`,
      answer: fmt(lo, hi),
      distractors: [fmt(-hi, -lo), fmt(lo, -hi), fmt(-lo, hi)],
      explanation: `Two numbers with sum ${sn(sum)} and product ${sn(prod)} are ${sn(p)} and ${sn(q)}, so the equation is (x ${signed(-p)})(x ${signed(-q)}) = 0, giving x = ${sn(lo)} or x = ${sn(hi)}.`,
      difficulty: 'easy',
      fill: (i) => fmt(lo + offset(i), hi),
    };
  },
  function nature(r) {
    const a = int(r, 1, 5);
    const kind = pick(r, ['two', 'equal', 'none'] as const);
    let b: number;
    let c: number;
    if (kind === 'equal') {
      const m = int(r, 1, 5);
      b = 2 * a * m * (r() < 0.5 ? -1 : 1);
      c = a * m * m;
    } else if (kind === 'two') {
      b = int(r, 5, 12) * (r() < 0.5 ? -1 : 1);
      c = int(r, 1, Math.max(1, Math.floor((b * b) / (4 * a)) - 1));
    } else {
      b = int(r, 1, 4) * (r() < 0.5 ? -1 : 1);
      c = Math.floor((b * b) / (4 * a)) + int(r, 1, 6);
    }
    const d = b * b - 4 * a * c;
    const names = { two: 'Two distinct real roots', equal: 'Two equal real roots', none: 'No real roots' };
    const eq = `${coef(a, 'x²')} ${b < 0 ? MINUS : '+'} ${Math.abs(b) === 1 ? '' : Math.abs(b)}x + ${c} = 0`;
    return {
      prompt: `What is the nature of the roots of ${eq}?`,
      answer: names[kind],
      distractors: Object.values(names).filter((v) => v !== names[kind]).concat('Exactly one real root'),
      explanation: `D = b² − 4ac = ${b * b} − ${4 * a * c} = ${sn(d)}. ${d > 0 ? 'D > 0: two distinct real roots.' : d === 0 ? 'D = 0: two equal real roots.' : 'D < 0: no real roots.'}`,
      difficulty: 'medium',
      fill: () => '',
    };
  },
];

const ap10: ((r: Rng) => Draft)[] = [
  function nthTerm(r) {
    const a = int(r, -10, 20);
    let d = int(r, -6, 9);
    if (d === 0) d = 4;
    const n = int(r, 8, 30);
    const t = a + (n - 1) * d;
    return {
      prompt: `Find the ${ordinal(n)} term of the AP ${sn(a)}, ${sn(a + d)}, ${sn(a + 2 * d)}, …`,
      answer: sn(t),
      distractors: [sn(a + n * d), sn(n * d), sn(a + (n - 2) * d)],
      explanation: `aₙ = a + (n − 1)d = ${sn(a)} + ${n - 1} × ${br(d)} = ${sn(t)}. (Using n instead of n − 1 is the usual slip.)`,
      difficulty: 'easy',
      fill: nearAny(t, Math.abs(d) * 2, sn),
    };
  },
  function sumTerms(r) {
    const a = int(r, 1, 15);
    const d = int(r, 1, 8);
    const n = 2 * int(r, 5, 15);
    const s = (n / 2) * (2 * a + (n - 1) * d);
    return {
      prompt: `Find the sum of the first ${n} terms of the AP ${a}, ${a + d}, ${a + 2 * d}, …`,
      answer: sn(s),
      distractors: [sn(n * (2 * a + (n - 1) * d)), sn((n / 2) * (2 * a + n * d)), sn(a + (n - 1) * d)],
      explanation: `Sₙ = n/2 × [2a + (n − 1)d] = ${n}/2 × [${2 * a} + ${n - 1} × ${d}] = ${n / 2} × ${2 * a + (n - 1) * d} = ${sn(s)}. (Forgetting to halve doubles it.)`,
      difficulty: 'medium',
      fill: near(s, d * 5, sn),
    };
  },
  function whichTerm(r) {
    const a = int(r, 1, 20);
    const d = int(r, 2, 9);
    const n = int(r, 10, 40);
    const t = a + (n - 1) * d;
    return {
      prompt: `Which term of the AP ${a}, ${a + d}, ${a + 2 * d}, … is ${t}?`,
      answer: `Term number ${n}`,
      distractors: [`Term number ${n - 1}`, `Term number ${n + 1}`, `Term number ${Math.round(t / d)}`],
      explanation: `${a} + (n − 1) × ${d} = ${t}, so n − 1 = ${(t - a) / d} and n = ${n}.`,
      difficulty: 'medium',
      fill: near(n, 2, (v) => `Term number ${v}`),
    };
  },
];

/** Squares of sin, cos and tan at standard angles, in twelfths (exact arithmetic). */
const SQ12: Record<'sin' | 'cos' | 'tan', Record<number, number>> = {
  sin: { 0: 0, 30: 3, 45: 6, 60: 9, 90: 12 },
  cos: { 0: 12, 30: 9, 45: 6, 60: 3, 90: 0 },
  tan: { 0: 0, 30: 4, 45: 12, 60: 36 },
};

const trig10: ((r: Rng) => Draft)[] = [
  function standardValues(r) {
    const a = int(r, 1, 4);
    const b = int(r, 1, 4);
    const c = int(r, 1, 3);
    const A = pick(r, [30, 45, 60]);
    const B = pick(r, [30, 45, 60]);
    const C = pick(r, [30, 45, 60]);
    const v = a * SQ12.sin[A]! + b * SQ12.cos[B]! - c * SQ12.tan[C]!;
    const swapped = a * SQ12.cos[A]! + b * SQ12.sin[B]! - c * SQ12.tan[C]!;
    const plus = a * SQ12.sin[A]! + b * SQ12.cos[B]! + c * SQ12.tan[C]!;
    return {
      prompt: `Evaluate ${times(a, `sin²${A}°`)} + ${times(b, `cos²${B}°`)} − ${times(c, `tan²${C}°`)}.`,
      answer: frac(v, 12),
      distractors: [frac(swapped, 12), frac(plus, 12), frac(v + 6, 12)],
      explanation: `sin²${A}° = ${frac(SQ12.sin[A]!, 12)}, cos²${B}° = ${frac(SQ12.cos[B]!, 12)}, tan²${C}° = ${frac(SQ12.tan[C]!, 12)}. So ${a} × ${frac(SQ12.sin[A]!, 12)} + ${b} × ${frac(SQ12.cos[B]!, 12)} − ${c} × ${frac(SQ12.tan[C]!, 12)} = ${frac(v, 12)}.`,
      difficulty: 'medium',
      fill: (i) => frac(v + offset(i) * 3, 12),
    };
  },
  function ratioFromTriple(r) {
    const [p, q, h] = pick(r, TRIPLES);
    const given = pick(r, ['sin', 'cos', 'tan'] as const);
    const want = pick(r, (['sin', 'cos', 'tan'] as const).filter((x) => x !== given));
    const val = { sin: [p, h], cos: [q, h], tan: [p, q] } as const;
    const [gn, gd] = val[given];
    const [wn, wd] = val[want];
    return {
      prompt: `If ${given} A = ${gn}/${gd} and A is acute, find ${want} A.`,
      answer: `${wn}/${wd}`,
      distractors: [`${wd}/${wn}`, `${gn}/${gd}`, `${p}/${h}`, `${q}/${h}`, `${p}/${q}`, `${q}/${p}`],
      explanation: `Take a right triangle with opposite side ${p}, adjacent side ${q} and hypotenuse ${h} (${p}² + ${q}² = ${h}²). Then ${want} A = ${wn}/${wd}.`,
      difficulty: 'easy',
      fill: () => '',
    };
  },
];

const coord10: ((r: Rng) => Draft)[] = [
  function distance(r) {
    const [p, q, h] = pick(r, TRIPLES.slice(0, 4));
    const k = h <= 13 ? int(r, 1, 2) : 1;
    const x1 = int(r, -6, 6);
    const y1 = int(r, -6, 6);
    const dx = p * k * (r() < 0.5 ? -1 : 1);
    const dy = q * k * (r() < 0.5 ? -1 : 1);
    const d = h * k;
    const units = (v: number) => `${v} unit${v === 1 ? '' : 's'}`;
    return {
      prompt: `Find the distance between (${sn(x1)}, ${sn(y1)}) and (${sn(x1 + dx)}, ${sn(y1 + dy)}).`,
      answer: units(d),
      distractors: [units(Math.abs(dx) + Math.abs(dy)), units(d * d), units(Math.abs(Math.abs(dy) - Math.abs(dx)))],
      explanation: `d = √((x₂ − x₁)² + (y₂ − y₁)²) = √(${br(dx)}² + ${br(dy)}²) = √${d * d} = ${units(d)}.`,
      difficulty: 'easy',
      fill: near(d, 1, units),
    };
  },
  function midpoint(r) {
    const x1 = int(r, -8, 8);
    const y1 = int(r, -8, 8);
    const x2 = x1 + 2 * int(r, -6, 6);
    let y2 = y1 + 2 * int(r, -6, 6);
    if (x2 === x1 && y2 === y1) y2 += 4;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const pt = (a: number, b: number) => `(${sn(a)}, ${sn(b)})`;
    return {
      prompt: `Find the mid-point of the segment joining ${pt(x1, y1)} and ${pt(x2, y2)}.`,
      answer: pt(mx, my),
      distractors: [pt(x1 + x2, y1 + y2), pt((x2 - x1) / 2, (y2 - y1) / 2), pt(my, mx)],
      explanation: `Mid-point = ((x₁ + x₂)/2, (y₁ + y₂)/2) = (${sn(x1 + x2)}/2, ${sn(y1 + y2)}/2) = ${pt(mx, my)}.`,
      difficulty: 'easy',
      fill: (i) => pt(mx + offset(i), my),
    };
  },
  function section(r) {
    const m = int(r, 1, 4);
    let n = int(r, 1, 4);
    if (n === m) n = m === 4 ? 1 : m + 1;
    const tx = int(r, -3, 3) || 2;
    const ty = int(r, -3, 3) || -1;
    const x1 = int(r, -6, 6);
    const y1 = int(r, -6, 6);
    const x2 = x1 + (m + n) * tx;
    const y2 = y1 + (m + n) * ty;
    const pt = (a: number, b: number) => `(${sn(a)}, ${sn(b)})`;
    return {
      prompt: `Find the point that divides the segment joining A${pt(x1, y1)} and B${pt(x2, y2)} internally in the ratio ${m} : ${n}.`,
      answer: pt(x1 + m * tx, y1 + m * ty),
      distractors: [pt(x1 + n * tx, y1 + n * ty), pt((x1 + x2) / 2, (y1 + y2) / 2), pt(x2 - m * tx, y1 + m * ty + ty)],
      explanation: `x = (${m} × ${br(x2)} + ${n} × ${br(x1)})/${m + n} = ${sn(x1 + m * tx)}; y = (${m} × ${br(y2)} + ${n} × ${br(y1)})/${m + n} = ${sn(y1 + m * ty)}. (Swapping the ratio gives the point dividing it ${n} : ${m}.)`,
      difficulty: 'medium',
      fill: (i) => pt(x1 + m * tx + offset(i), y1 + m * ty),
    };
  },
];

const areas10: ((r: Rng) => Draft)[] = [
  function sector(r) {
    const rad = 7 * int(r, 1, 3);
    const theta = pick(r, [30, 45, 60, 72, 90, 120, 135, 150]);
    const area = (theta / 360) * (22 / 7) * rad * rad;
    const arc = (theta / 360) * 2 * (22 / 7) * rad;
    return {
      prompt: `Find the area of a sector of angle ${theta}° in a circle of radius ${rad} cm. (Take π = 22/7.)`,
      answer: `${sn(area)} cm²`,
      distractors: [`${sn(arc)} cm²`, `${sn(2 * area)} cm²`, `${sn((22 / 7) * rad * rad)} cm²`],
      explanation: `Area = (θ/360) × πr² = (${theta}/360) × 22/7 × ${rad * rad} = ${sn(area)} cm². (Using θ/180 doubles it.)`,
      difficulty: 'medium',
      fill: near(area, 11, (v) => `${sn(v)} cm²`),
    };
  },
  function arcLength(r) {
    const rad = 7 * int(r, 1, 3);
    const theta = pick(r, [30, 45, 60, 90, 120, 180]);
    const arc = (theta / 360) * 2 * (22 / 7) * rad;
    return {
      prompt: `Find the length of an arc that subtends ${theta}° at the centre of a circle of radius ${rad} cm. (Take π = 22/7.)`,
      answer: `${sn(arc)} cm`,
      distractors: [`${sn(arc / 2)} cm`, `${sn((theta / 360) * (22 / 7) * rad * rad)} cm`, `${sn(arc + 2 * rad)} cm`],
      explanation: `Arc length = (θ/360) × 2πr = (${theta}/360) × 2 × 22/7 × ${rad} = ${sn(arc)} cm. (Adding 2r would give the perimeter of the sector.)`,
      difficulty: 'easy',
      fill: near(arc, 1, (v) => `${sn(v)} cm`),
    };
  },
];

const stats10: ((r: Rng) => Draft)[] = [
  function meanList(r) {
    const n = int(r, 5, 7);
    const xs = Array.from({ length: n - 1 }, () => int(r, 5, 60));
    const partial = xs.reduce((s, x) => s + x, 0);
    let last = int(r, 5, 60);
    last += (n - ((partial + last) % n)) % n;
    xs.push(last);
    const sum = partial + last;
    const mean = sum / n;
    const sorted = [...xs].sort((a, b) => a - b);
    const median = n % 2 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
    return {
      prompt: `Find the mean of ${xs.join(', ')}.`,
      answer: sn(mean),
      distractors: [sn(median), sn(sum / (n - 1)), sn(sum)],
      explanation: `Sum = ${sum} and there are ${n} values, so the mean = ${sum}/${n} = ${sn(mean)}.`,
      difficulty: 'easy',
      fill: near(mean, 1, sn),
    };
  },
  function medianList(r) {
    const n = pick(r, [5, 6, 7, 8]);
    const set = new Set<number>();
    while (set.size < n) set.add(int(r, 1, 50));
    const xs = [...set];
    const sorted = [...xs].sort((a, b) => a - b);
    const median = n % 2 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
    const unsortedMid = n % 2 ? xs[(n - 1) / 2]! : (xs[n / 2 - 1]! + xs[n / 2]!) / 2;
    const mean = xs.reduce((s, x) => s + x, 0) / n;
    return {
      prompt: `Find the median of ${xs.join(', ')}.`,
      answer: sn(median),
      distractors: [sn(unsortedMid), sn(mean), sn(sorted[Math.floor(n / 2)]! + 1)],
      explanation: `Arrange in order: ${sorted.join(', ')}. ${n % 2 ? `The middle (${ordinal((n + 1) / 2)}) value is ${sn(median)}.` : `The two middle values are ${sorted[n / 2 - 1]} and ${sorted[n / 2]}, so the median = ${sn(median)}.`} (Taking the middle of the unsorted list is the common mistake.)`,
      difficulty: 'medium',
      fill: near(median, 1, sn),
    };
  },
  function groupedMean(r) {
    const h = pick(r, [10, 20]);
    const f = Array.from({ length: 4 }, () => int(r, 1, 12));
    const marks = f.map((_, i) => i * h + h / 2);
    const sf = f.reduce((s, x) => s + x, 0);
    const sfx = f.reduce((s, x, i) => s + x * marks[i]!, 0);
    const mean = sfx / sf;
    const classes = f.map((fi, i) => `${i * h}–${(i + 1) * h}: ${fi}`).join(', ');
    return {
      prompt: `Find the mean of this grouped data (class: frequency): ${classes}.`,
      answer: sn(mean),
      distractors: [sn(marks.reduce((s, x) => s + x, 0) / 4), sn(sfx / 4), sn(f.reduce((s, x, i) => s + x * i * h, 0) / sf)],
      explanation: `Class marks ${marks.join(', ')}. Σfx = ${sfx} and Σf = ${sf}, so the mean = ${sfx}/${sf} = ${sn(mean)}. (Using lower limits instead of class marks gives a value ${h / 2} too small.)`,
      difficulty: 'hard',
      fill: near(mean, 1, sn),
    };
  },
  function groupedMode(r) {
    const h = pick(r, [10, 20]);
    const k = int(r, 1, 2);
    const f1 = int(r, 10, 16);
    const f0 = int(r, 2, f1 - 2);
    const f2 = int(r, 2, f1 - 2);
    const fs = [int(r, 1, f0), f0, f1, f2];
    if (k === 2) fs.push(int(r, 1, f2));
    const freq = k === 1 ? fs : fs.slice(1);
    const l = (k === 1 ? 2 : 1) * h;
    const mode = l + ((f1 - f0) / (2 * f1 - f0 - f2)) * h;
    const classes = freq.map((fi, i) => `${i * h}–${(i + 1) * h}: ${fi}`).join(', ');
    return {
      prompt: `Find the mode of this grouped data (class: frequency): ${classes}.`,
      answer: sn(mode),
      distractors: [sn(l + h / 2), sn(l + ((f1 - f2) / (2 * f1 - f0 - f2)) * h), sn(l + ((f1 - f0) / (f1 + f0 + f2)) * h)],
      explanation: `Modal class ${l}–${l + h} (highest frequency ${f1}). Mode = l + (f₁ − f₀)/(2f₁ − f₀ − f₂) × h = ${l} + (${f1} − ${f0})/(${2 * f1} − ${f0} − ${f2}) × ${h} = ${sn(mode)}.`,
      difficulty: 'hard',
      fill: near(mode, 1, sn),
    };
  },
];

/** Events on one card from a well-shuffled deck of 52: [event, favourable]. */
const CARD_EVENTS: readonly [string, number][] = [
  ['a red card', 26], ['a face card (jack, queen or king)', 12], ['an ace', 4], ['a spade', 13],
  ['a red king', 2], ['a black face card', 6], ['the queen of hearts', 1], ['a card that is not a heart', 39],
];

const prob10: ((r: Rng) => Draft)[] = [
  function die(r) {
    const events: [string, number[]][] = [
      ['an even number', [2, 4, 6]], ['a prime number', [2, 3, 5]], ['a multiple of 3', [3, 6]],
      [`a number greater than ${int(r, 1, 4)}`, []], ['a number less than 5', [1, 2, 3, 4]], ['a factor of 6', [1, 2, 3, 6]],
    ];
    const [name, fav] = pick(r, events);
    const m = /greater than (\d)/.exec(name);
    const good = m ? [1, 2, 3, 4, 5, 6].filter((x) => x > Number(m[1])) : fav;
    const k = good.length;
    return {
      prompt: `A fair die is thrown once. What is the probability of getting ${name}?`,
      answer: frac(k, 6),
      distractors: [frac(6 - k, 6), frac(1, 6), frac(k, 12)],
      explanation: `Favourable outcomes: ${good.join(', ')} (${k} of 6). P = ${k}/6 = ${frac(k, 6)}.`,
      difficulty: 'easy',
      fill: (i) => (k + offset(i) > 0 && k + offset(i) < 6 ? frac(k + offset(i), 6) : ''),
    };
  },
  function balls(r) {
    const red = int(r, 2, 9);
    const blue = int(r, 2, 9);
    const green = int(r, 1, 6);
    const total = red + blue + green;
    const kind = pick(r, ['red', 'not blue', 'green'] as const);
    const k = kind === 'red' ? red : kind === 'green' ? green : total - blue;
    return {
      prompt: `A bag has ${red} red, ${blue} blue and ${green} green balls. One ball is drawn at random. What is the probability that it is ${kind}?`,
      answer: frac(k, total),
      distractors: [frac(total - k, total), frac(k, total - k), frac(1, total)],
      explanation: `Total balls = ${total}. Favourable = ${k}. P = ${k}/${total}${frac(k, total) === `${k}/${total}` ? '' : ` = ${frac(k, total)}`}.`,
      difficulty: 'easy',
      fill: (i) => (k + offset(i) > 0 && k + offset(i) < total ? frac(k + offset(i), total) : ''),
    };
  },
  function card(r) {
    const [name, k] = pick(r, CARD_EVENTS);
    const others = CARD_EVENTS.filter(([n, c]) => n !== name && frac(c, 52) !== frac(k, 52)).map(([, c]) => frac(c, 52));
    return {
      prompt: `One card is drawn from a well-shuffled deck of 52 playing cards. What is the probability that it is ${name}?`,
      answer: frac(k, 52),
      distractors: [frac(52 - k, 52), ...others.slice(0, 3)],
      explanation: `There are ${k} such cards in 52, so P = ${k}/52 = ${frac(k, 52)}.`,
      difficulty: 'medium',
      fill: () => '',
    };
  },
];

// ---------------------------------------------------------------------------------------------
// Science numericals (Class 8–10)

const force8: ((r: Rng) => Draft)[] = [
  function pressure(r) {
    const area = pick(r, [0.25, 0.5, 1, 2, 4, 5]);
    const f = int(r, 2, 80) * 25;
    const p = f / area;
    return {
      prompt: `A force of ${f} N acts evenly on an area of ${sn(area)} m². What is the pressure?`,
      answer: `${sn(p)} Pa`,
      distractors: [`${sn(f * area)} Pa`, `${sn(area / f)} Pa`, `${sn(f + area)} Pa`],
      explanation: `Pressure = force ÷ area = ${f} ÷ ${sn(area)} = ${sn(p)} N/m² = ${sn(p)} Pa.`,
      difficulty: 'easy',
      fill: near(p, 25, (v) => `${sn(v)} Pa`),
    };
  },
];

const motion9: ((r: Rng) => Draft)[] = [
  function averageSpeed(r) {
    const t = int(r, 2, 6);
    const v = int(r, 8, 25) * 5;
    const d = v * t;
    return {
      prompt: `A car travels ${d} km in ${t} hours. What is its average speed?`,
      answer: `${v} km/h`,
      distractors: [`${d * t} km/h`, `${sn(d / (t + 1))} km/h`, `${v + 10} km/h`],
      explanation: `Average speed = distance ÷ time = ${d} ÷ ${t} = ${v} km/h.`,
      difficulty: 'easy',
      fill: near(v, 5, (x) => `${x} km/h`),
    };
  },
  function kmhToMs(r) {
    const k = int(r, 1, 8);
    const kmh = 18 * k;
    return {
      prompt: `Convert ${kmh} km/h into m/s.`,
      answer: `${5 * k} m/s`,
      distractors: [`${sn(kmh * 3.6)} m/s`, `${sn(kmh / 3.6 * 2)} m/s`, `${kmh} m/s`],
      explanation: `1 km/h = 1000 m ÷ 3600 s = 5/18 m/s, so ${kmh} × 5/18 = ${5 * k} m/s.`,
      difficulty: 'easy',
      fill: near(5 * k, 5, (x) => `${x} m/s`),
    };
  },
  function finalVelocity(r) {
    const u = int(r, 0, 10);
    const a = int(r, 1, 6);
    const t = int(r, 2, 10);
    const v = u + a * t;
    const s = u * t + 0.5 * a * t * t;
    const askS = r() < 0.5;
    return askS
      ? {
          prompt: `A body moving at ${u} m/s accelerates uniformly at ${a} m/s² for ${t} s. How far does it travel in that time?`,
          answer: `${sn(s)} m`,
          distractors: [`${sn(u * t + a * t * t)} m`, `${sn(v * t)} m`, `${sn(u * t)} m`],
          explanation: `s = ut + ½at² = ${u} × ${t} + ½ × ${a} × ${t * t} = ${sn(s)} m.`,
          difficulty: 'medium',
          fill: near(s, 5, (x) => `${sn(x)} m`),
        }
      : {
          prompt: `A body moving at ${u} m/s accelerates uniformly at ${a} m/s² for ${t} s. What is its final velocity?`,
          answer: `${v} m/s`,
          distractors: [`${a * t} m/s`, `${u + a} m/s`, `${u * a * t} m/s`],
          explanation: `v = u + at = ${u} + ${a} × ${t} = ${v} m/s.`,
          difficulty: 'easy',
          fill: near(v, 2, (x) => `${x} m/s`),
        };
  },
];

const force9: ((r: Rng) => Draft)[] = [
  function newtonSecond(r) {
    const m = int(r, 2, 50);
    const a = pick(r, [0.5, 1, 1.5, 2, 2.5, 3, 4, 5]);
    const f = m * a;
    return {
      prompt: `What net force gives a ${m} kg body an acceleration of ${sn(a)} m/s²?`,
      answer: `${sn(f)} N`,
      distractors: [`${sn(m / a)} N`, `${sn(m + a)} N`, `${sn(f * 10)} N`],
      explanation: `F = ma = ${m} × ${sn(a)} = ${sn(f)} N.`,
      difficulty: 'easy',
      fill: near(f, Math.max(1, Math.round(f / 10)), (x) => `${sn(x)} N`),
    };
  },
  function momentum(r) {
    const m = int(r, 2, 60);
    const v = int(r, 2, 25);
    const p = m * v;
    return {
      prompt: `Find the momentum of a ${m} kg object moving at ${v} m/s.`,
      answer: `${p} kg m/s`,
      distractors: [`${sn(m / v)} kg m/s`, `${m + v} kg m/s`, `${sn(0.5 * m * v * v)} kg m/s`],
      explanation: `p = mv = ${m} × ${v} = ${p} kg m/s.`,
      difficulty: 'easy',
      fill: near(p, m, (x) => `${x} kg m/s`),
    };
  },
  function recoil(r) {
    const mb = pick(r, [0.01, 0.02, 0.025, 0.05]);
    const vb = int(r, 2, 8) * 50;
    const mg = int(r, 2, 10);
    const vg = (mb * vb) / mg;
    return {
      prompt: `A ${sn(mb * 1000)} g bullet is fired at ${vb} m/s from a ${mg} kg gun. With what speed does the gun recoil?`,
      answer: `${sn(vg)} m/s`,
      distractors: [`${sn(vg * 10)} m/s`, `${sn((mg * vb) / (mb * 1000))} m/s`, `${sn(vg * 1000)} m/s`],
      explanation: `Momentum is conserved (both start at rest): ${mg} × v = ${sn(mb)} kg × ${vb}, so v = ${sn(mb * vb)}/${mg} = ${sn(vg)} m/s. Convert grams to kilograms first.`,
      difficulty: 'hard',
      fill: near(vg, 0.1, (x) => `${sn(x)} m/s`),
    };
  },
];

const gravitation9: ((r: Rng) => Draft)[] = [
  function weight(r) {
    const m = int(r, 2, 80);
    const w = Math.round(m * 9.8 * 100) / 100;
    return {
      prompt: `What is the weight of a ${m} kg object on Earth? (g = 9.8 m/s²)`,
      answer: `${sn(w)} N`,
      distractors: [`${m} N`, `${sn(m / 9.8)} N`, `${sn(w / 6)} N`],
      explanation: `W = mg = ${m} × 9.8 = ${sn(w)} N. (${sn(w / 6)} N would be roughly its weight on the Moon; its mass stays ${m} kg everywhere.)`,
      difficulty: 'easy',
      fill: near(w, 9.8, (x) => `${sn(x)} N`),
    };
  },
  function freeFall(r) {
    const t = int(r, 1, 6);
    const v = 10 * t;
    const h = 5 * t * t;
    const askH = r() < 0.5;
    return askH
      ? {
          prompt: `A stone is dropped from rest and hits the ground after ${t} s. From what height was it dropped? (Take g = 10 m/s².)`,
          answer: `${h} m`,
          distractors: [`${10 * t * t} m`, `${v} m`, `${5 * t} m`],
          explanation: `h = ut + ½gt² = 0 + ½ × 10 × ${t * t} = ${h} m.`,
          difficulty: 'medium',
          fill: near(h, 5, (x) => `${x} m`),
        }
      : {
          prompt: `A stone is dropped from rest. What is its speed after ${t} s? (Take g = 10 m/s².)`,
          answer: `${v} m/s`,
          distractors: [`${h} m/s`, `${10 + t} m/s`, `${v / 2} m/s`],
          explanation: `v = u + gt = 0 + 10 × ${t} = ${v} m/s.`,
          difficulty: 'easy',
          fill: near(v, 5, (x) => `${x} m/s`),
        };
  },
  function density(r) {
    const vol = pick(r, [2, 4, 5, 8, 10, 20, 25, 50]);
    const rho = pick(r, [0.8, 1, 1.5, 2, 2.7, 7.8, 8.9, 11.3]);
    const m = Math.round(rho * vol * 100) / 100;
    return {
      prompt: `A block has a mass of ${sn(m)} g and a volume of ${vol} cm³. What is its density?`,
      answer: `${sn(rho)} g/cm³`,
      distractors: [`${sn(m * vol)} g/cm³`, `${sn(vol / m)} g/cm³`, `${sn(rho * 10)} g/cm³`],
      explanation: `Density = mass ÷ volume = ${sn(m)} ÷ ${vol} = ${sn(rho)} g/cm³.`,
      difficulty: 'easy',
      fill: near(rho, 0.5, (x) => `${sn(x)} g/cm³`),
    };
  },
];

const work9: ((r: Rng) => Draft)[] = [
  function work(r) {
    const f = int(r, 5, 200);
    const s = int(r, 2, 30);
    const w = f * s;
    return {
      prompt: `A force of ${f} N moves an object ${s} m in the direction of the force. How much work is done?`,
      answer: `${w} J`,
      distractors: [`${sn(f / s)} J`, `${f + s} J`, `${sn(w / 2)} J`],
      explanation: `W = F × s = ${f} × ${s} = ${w} J.`,
      difficulty: 'easy',
      fill: near(w, f, (x) => `${x} J`),
    };
  },
  function kinetic(r) {
    const m = int(r, 1, 20);
    const v = int(r, 2, 20);
    const ke = 0.5 * m * v * v;
    return {
      prompt: `Find the kinetic energy of a ${m} kg object moving at ${v} m/s.`,
      answer: `${sn(ke)} J`,
      distractors: [`${m * v * v} J`, `${sn(0.5 * m * v)} J`, `${m * v} J`],
      explanation: `KE = ½mv² = ½ × ${m} × ${v * v} = ${sn(ke)} J. (Forgetting the ½ or the square are the usual slips.)`,
      difficulty: 'easy',
      fill: near(ke, Math.max(1, m), (x) => `${sn(x)} J`),
    };
  },
  function potential(r) {
    const m = int(r, 1, 60);
    const h = int(r, 2, 40);
    const pe = m * 10 * h;
    return {
      prompt: `Find the potential energy of a ${m} kg object ${h} m above the ground. (Take g = 10 m/s².)`,
      answer: `${pe} J`,
      distractors: [`${m * h} J`, `${pe / 2} J`, `${m * 10 + h} J`],
      explanation: `PE = mgh = ${m} × 10 × ${h} = ${pe} J.`,
      difficulty: 'easy',
      fill: near(pe, 10 * m, (x) => `${x} J`),
    };
  },
  function power(r) {
    const t = pick(r, [5, 10, 20, 25, 30, 40, 50, 60]);
    const p = int(r, 2, 60) * 10;
    const w = p * t;
    return {
      prompt: `A machine does ${w} J of work in ${t} s. What is its power?`,
      answer: `${p} W`,
      distractors: [`${p * 2} W`, `${sn(p / 2)} W`, `${sn(w / 60)} W`],
      explanation: `P = W ÷ t = ${w} ÷ ${t} = ${p} W.`,
      difficulty: 'easy',
      fill: near(p, 10, (x) => `${x} W`),
    };
  },
];

const sound9: ((r: Rng) => Draft)[] = [
  function waveSpeed(r) {
    const f = pick(r, [100, 200, 250, 400, 500, 680, 850, 1000]);
    const lambda = pick(r, [0.2, 0.25, 0.34, 0.4, 0.5, 0.68, 1, 1.5]);
    const v = Math.round(f * lambda * 100) / 100;
    return {
      prompt: `A sound wave has frequency ${f} Hz and wavelength ${sn(lambda)} m. What is its speed?`,
      answer: `${sn(v)} m/s`,
      distractors: [`${sn(f / lambda)} m/s`, `${sn(lambda / f)} m/s`, `${sn(v * 2)} m/s`],
      explanation: `v = fλ = ${f} × ${sn(lambda)} = ${sn(v)} m/s.`,
      difficulty: 'easy',
      fill: near(v, 10, (x) => `${sn(x)} m/s`),
    };
  },
  function echo(r) {
    const v = pick(r, [330, 340, 344, 1500]);
    const t = pick(r, [0.5, 1, 1.5, 2, 3, 4]);
    const d = (v * t) / 2;
    const medium = v === 1500 ? 'sea water' : 'air';
    return {
      prompt: `A sound pulse returns as an echo after ${sn(t)} s. Sound travels at ${v} m/s in ${medium}. How far away is the reflecting surface?`,
      answer: `${sn(d)} m`,
      distractors: [`${sn(v * t)} m`, `${sn(d / 2)} m`, `${sn(v / t)} m`],
      explanation: `The sound goes there and back, so 2d = ${v} × ${sn(t)} = ${sn(v * t)} m, and d = ${sn(d)} m.`,
      difficulty: 'medium',
      fill: near(d, 10, (x) => `${sn(x)} m`),
    };
  },
];

/** Resistor pairs with a whole-number parallel combination. */
const PARALLEL: readonly [number, number][] = [[3, 6], [4, 12], [6, 12], [10, 15], [12, 24], [20, 30], [6, 3], [12, 4], [10, 40], [5, 20]];

const electricity10: ((r: Rng) => Draft)[] = [
  function ohm(r) {
    const R = pick(r, [2, 4, 5, 8, 10, 12, 20, 25, 40, 50]);
    const I = pick(r, [0.2, 0.5, 1, 1.5, 2, 2.5, 3, 4]);
    const V = R * I;
    const ask = pick(r, ['V', 'I', 'R'] as const);
    if (ask === 'V') {
      return {
        prompt: `A current of ${sn(I)} A flows through a ${R} Ω resistor. What is the potential difference across it?`,
        answer: `${sn(V)} V`,
        distractors: [`${sn(R / I)} V`, `${sn(I / R)} V`, `${sn(R + I)} V`],
        explanation: `V = IR = ${sn(I)} × ${R} = ${sn(V)} V.`,
        difficulty: 'easy',
        fill: near(V, 1, (x) => `${sn(x)} V`),
      };
    }
    if (ask === 'I') {
      return {
        prompt: `A ${R} Ω resistor is connected across ${sn(V)} V. What current flows through it?`,
        answer: `${sn(I)} A`,
        distractors: [`${sn(V * R)} A`, `${sn(R / V)} A`, `${sn(I * 2)} A`],
        explanation: `I = V/R = ${sn(V)} ÷ ${R} = ${sn(I)} A.`,
        difficulty: 'easy',
        fill: near(I, 0.5, (x) => `${sn(x)} A`),
      };
    }
    return {
      prompt: `A potential difference of ${sn(V)} V drives a current of ${sn(I)} A through a wire. What is its resistance?`,
      answer: `${sn(R)} Ω`,
      distractors: [`${sn(V * I)} Ω`, `${sn(I / V)} Ω`, `${sn(R * 2)} Ω`],
      explanation: `R = V/I = ${sn(V)} ÷ ${sn(I)} = ${sn(R)} Ω.`,
      difficulty: 'easy',
      fill: near(R, 1, (x) => `${sn(x)} Ω`),
    };
  },
  function combination(r) {
    const [a, b] = pick(r, PARALLEL);
    const series = r() < 0.5;
    const par = (a * b) / (a + b);
    return {
      prompt: `Resistors of ${a} Ω and ${b} Ω are connected in ${series ? 'series' : 'parallel'}. What is the equivalent resistance?`,
      answer: `${sn(series ? a + b : par)} Ω`,
      distractors: series ? [`${sn(par)} Ω`, `${sn(a * b)} Ω`, `${sn(Math.abs(a - b))} Ω`] : [`${a + b} Ω`, `${sn((a + b) / 2)} Ω`, `${sn(a * b)} Ω`],
      explanation: series
        ? `In series, R = R₁ + R₂ = ${a} + ${b} = ${a + b} Ω.`
        : `In parallel, 1/R = 1/${a} + 1/${b}, so R = (${a} × ${b})/(${a} + ${b}) = ${a * b}/${a + b} = ${sn(par)} Ω. It is always less than the smallest resistor.`,
      difficulty: 'medium',
      fill: near(series ? a + b : par, 1, (x) => `${sn(x)} Ω`),
    };
  },
  function power10(r) {
    const V = pick(r, [6, 12, 24, 110, 220, 230]);
    const I = pick(r, [0.5, 1, 2, 2.5, 4, 5]);
    const P = V * I;
    return {
      prompt: `An appliance draws ${sn(I)} A from a ${V} V supply. What is its power?`,
      answer: `${sn(P)} W`,
      distractors: [`${sn(V / I)} W`, `${sn(I * I * V)} W`, `${sn(V + I)} W`],
      explanation: `P = VI = ${V} × ${sn(I)} = ${sn(P)} W.`,
      difficulty: 'easy',
      fill: near(P, Math.max(1, Math.round(P / 10)), (x) => `${sn(x)} W`),
    };
  },
  function energyKwh(r) {
    const w = pick(r, [40, 60, 100, 200, 500, 1000, 1500, 2000]);
    const h = int(r, 1, 8);
    const days = pick(r, [10, 15, 20, 30]);
    const kwh = (w * h * days) / 1000;
    return {
      prompt: `A ${w} W appliance runs ${h} hours a day for ${days} days. How much electrical energy does it use?`,
      answer: `${sn(kwh)} kWh`,
      distractors: [`${sn(w * h * days)} kWh`, `${sn((w * h) / 1000)} kWh`, `${sn(kwh * 60)} kWh`],
      explanation: `E = P × t = ${sn(w / 1000)} kW × ${h * days} h = ${sn(kwh)} kWh (1 kWh = 1 unit on the bill).`,
      difficulty: 'medium',
      fill: near(kwh, Math.max(0.5, Math.round(kwh / 5)), (x) => `${sn(x)} kWh`),
    };
  },
];

/** [focal length, object distance] pairs (cm) giving a clean image distance. */
const LENS_PAIRS: readonly [number, number][] = [[10, 15], [10, 20], [10, 30], [15, 20], [15, 30], [20, 30], [20, 40], [20, 60], [12, 18], [12, 24], [12, 36], [15, 45]];

const light10: ((r: Rng) => Draft)[] = [
  function convexLens(r) {
    const [f, d] = pick(r, LENS_PAIRS);
    const v = (f * d) / (d - f);
    const m = -v / d;
    return {
      prompt: `An object is placed ${d} cm in front of a convex lens of focal length ${f} cm. Where is the image formed?`,
      answer: `${sn(v)} cm behind the lens (real, inverted)`,
      distractors: [
        `${sn((f * d) / (d + f))} cm behind the lens (real, inverted)`,
        `${sn(v)} cm in front of the lens (virtual, erect)`,
        `${sn(d - f)} cm behind the lens (real, inverted)`,
      ],
      explanation: `1/v − 1/u = 1/f with u = −${d}, f = +${f}: 1/v = 1/${f} − 1/${d}, so v = +${sn(v)} cm. Magnification m = v/u = ${sn(m)}: real and inverted, on the other side of the lens.`,
      difficulty: 'hard',
      fill: near(v, 5, (x) => `${sn(x)} cm behind the lens (real, inverted)`),
    };
  },
  function concaveMirror(r) {
    const [f, d] = pick(r, LENS_PAIRS);
    const v = (f * d) / (d - f);
    return {
      prompt: `An object is placed ${d} cm in front of a concave mirror of focal length ${f} cm. Find the image distance.`,
      answer: `${sn(v)} cm in front of the mirror (real)`,
      distractors: [
        `${sn(v)} cm behind the mirror (virtual)`,
        `${sn((f * d) / (d + f))} cm in front of the mirror (real)`,
        `${sn(d + f)} cm in front of the mirror (real)`,
      ],
      explanation: `1/v + 1/u = 1/f with u = −${d}, f = −${f}: 1/v = −1/${f} + 1/${d}, so v = −${sn(v)} cm. The negative sign means the image is in front of the mirror, so it is real.`,
      difficulty: 'hard',
      fill: near(v, 5, (x) => `${sn(x)} cm in front of the mirror (real)`),
    };
  },
  function lensPower(r) {
    const f = pick(r, [10, 20, 25, 40, 50, 100, -10, -20, -25, -50]);
    const p = 100 / f;
    const fmtD = (x: number) => `${x > 0 ? '+' : ''}${sn(x)} D`;
    return {
      prompt: `What is the power of a lens of focal length ${sn(f)} cm?`,
      answer: fmtD(p),
      distractors: [fmtD(-p), fmtD(f / 100), fmtD(f)],
      explanation: `P = 1/f with f in metres: 1/(${sn(f / 100)} m) = ${fmtD(p)}. ${f > 0 ? 'Positive: a converging (convex) lens.' : 'Negative: a diverging (concave) lens.'}`,
      difficulty: 'easy',
      fill: (i) => fmtD(p + offset(i)),
    };
  },
];

// ---------------------------------------------------------------------------------------------

const GENERATORS: Record<string, readonly ((r: Rng) => Draft)[]> = {
  'm8-squares': squares,
  'm8-linear': linear8,
  'm8-ratio': ratio8,
  'm8-pythagoras': pythagoras8,
  'm8-area': area8,
  'm9-heron': heron,
  'm9-surface': surface9,
  'm10-real': real10,
  'm10-pair': pair10,
  'm10-quadratic': quadratic10,
  'm10-ap': ap10,
  'm10-trig': trig10,
  'm10-coord': coord10,
  'm10-areas': areas10,
  'm10-stats': stats10,
  'm10-prob': prob10,
  's8-force': force8,
  's9-motion': motion9,
  's9-force': force9,
  's9-gravitation': gravitation9,
  's9-work': work9,
  's9-sound': sound9,
  's10-electricity': electricity10,
  's10-light': light10,
};

/** Class 8–10 chapter ids with offline generators. */
export const BOARD_GEN_CHAPTERS: readonly string[] = Object.keys(GENERATORS);

/** Template names per chapter (for docs and tests). */
export function boardGenTemplates(chapter: string): string[] {
  return (GENERATORS[chapter] ?? []).map((g) => g.name);
}

const BROKEN = /NaN|Infinity|undefined/;
/** A wrong option that reads as zero ("0", "0 m/s") is never useful, so it is not offered. */
const ZERO = /^[−-]?0(\.0+)?(\s|$)/;
const LAST_RESORT = ['None of these', 'Cannot be found from the data given'];

function chapterSalt(chapter: string): number {
  let h = 0;
  for (let i = 0; i < chapter.length; i++) h = (Math.imul(h, 31) + chapter.charCodeAt(i)) >>> 0;
  return h;
}

/** One generated question for a chapter (optionally one named template), or null if it has no generator. */
export function boardGenerated(chapter: string, seed: number, template?: string): BoardQuestion | null {
  const all = GENERATORS[chapter];
  if (!all?.length) return null;
  const templates = template ? all.filter((g) => g.name === template) : all;
  if (!templates.length) return null;
  const r = aptitudeRng((Math.imul(seed, 7919) + chapterSalt(chapter)) >>> 0);
  const d = pick(r, templates)(r);
  const options = [d.answer];
  const key = (s: string) => s.trim().toLowerCase();
  const usable = (x: string) => !!x.trim() && !BROKEN.test(x) && !ZERO.test(x) && !options.some((o) => key(o) === key(x));
  for (const x of d.distractors) if (options.length < 4 && usable(x)) options.push(x);
  for (let i = 1; options.length < 4 && i < 60; i++) {
    const x = d.fill(i);
    if (usable(x)) options.push(x);
  }
  for (const x of LAST_RESORT) if (options.length < 4 && usable(x)) options.push(x);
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
