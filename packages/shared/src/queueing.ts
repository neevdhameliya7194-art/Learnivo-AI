/**
 * Queueing theory: the steady state of M/M/1, M/M/1/K and M/M/c queues.
 * Utilisation, the chance of an empty system, the average numbers and waiting times,
 * each with its formula and the numbers in. Deterministic, no AI.
 */

export type QueueModel = 'mm1' | 'mm1k' | 'mmc';
export const QUEUE_MODELS: { id: QueueModel; label: string; extra: string }[] = [
  { id: 'mm1', label: 'M/M/1', extra: '' },
  { id: 'mm1k', label: 'M/M/1/K', extra: 'System capacity K' },
  { id: 'mmc', label: 'M/M/c', extra: 'Servers c' },
];
export const QUEUE_LIMITS = { maxServers: 50, maxCapacity: 200, maxRate: 1e6 } as const;

export interface QueueInput {
  model: QueueModel;
  /** Arrival rate λ. */
  lambda: number;
  /** Service rate of one server μ. */
  mu: number;
  /** Servers (M/M/c) or system capacity (M/M/1/K); unused for M/M/1. */
  extra: number;
}
export interface QueueLine {
  id: 'rho' | 'p0' | 'pw' | 'pk' | 'eff' | 'lq' | 'l' | 'wq' | 'w';
  name: string;
  formula: string;
  value: number;
  /** The value as shown, e.g. "0.8" or "3.2". */
  text: string;
}
export interface QueueResult {
  input: QueueInput;
  title: string;
  lines: QueueLine[];
  /** P(n in the system) for n = 0, 1, 2, … (first few). */
  pn: { n: number; p: number; text: string }[];
  rho: number;
  l: number;
  lq: number;
  w: number;
  wq: number;
  /** Rate at which customers actually enter (differs from λ only for M/M/1/K). */
  effective: number;
  /** Little's law with the numbers in. */
  littleLine: string;
  note: string;
}

/** Up to 4 decimal places, without trailing zeros; tiny values keep 3 significant figures. */
export function showQueueNumber(x: number): string {
  if (!Number.isFinite(x)) return '∞';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  const s = abs < 0.001 ? x.toPrecision(3) : x.toFixed(4);
  if (s.includes('e')) return s.replace('e-', ' × 10^−').replace('-', '−');
  return s.replace(/\.?0+$/, '').replace('-', '−');
}

export function parseQueueInput(model: QueueModel, lambdaText: string, muText: string, extraText: string): { input?: QueueInput; error?: string } {
  const rate = (t: string) => (/^\d+(\.\d+)?$|^\.\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const lambda = rate(lambdaText);
  if (Number.isNaN(lambda) || lambda <= 0) return { error: 'Type the arrival rate λ as a positive number, like 4.' };
  const mu = rate(muText);
  if (Number.isNaN(mu) || mu <= 0) return { error: 'Type the service rate μ as a positive number, like 5.' };
  if (lambda > QUEUE_LIMITS.maxRate || mu > QUEUE_LIMITS.maxRate) return { error: 'Use rates of at most 1,000,000.' };
  let extra = 1;
  if (model !== 'mm1') {
    const what = model === 'mmc' ? 'the number of servers c' : 'the system capacity K';
    const max = model === 'mmc' ? QUEUE_LIMITS.maxServers : QUEUE_LIMITS.maxCapacity;
    if (!/^\d{1,4}$/.test(extraText.trim())) return { error: `Type ${what} as a whole number, like ${model === 'mmc' ? 2 : 5}.` };
    extra = Number(extraText.trim());
    if (extra < 1 || extra > max) return { error: `Use ${what} from 1 to ${max}.` };
  }
  return { input: { model, lambda, mu, extra } };
}

const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
const n4 = showQueueNumber;

export function solveQueue(input: QueueInput): { result?: QueueResult; error?: string } {
  const { model, lambda, mu, extra } = input;
  const line = (id: QueueLine['id'], name: string, formula: string, value: number): QueueLine => ({ id, name, formula, value, text: n4(value) });
  const little = (eff: number, l: number, w: number) => `Check with Little's law: L = λ${eff === lambda ? '' : 'ₑ'} × W = ${n4(eff)} × ${n4(w)} = ${n4(eff * w)}${Math.abs(eff * w - l) < 5e-5 ? '' : ` (L is ${n4(l)}; the small difference is rounding)`}.`;

  if (model === 'mm1') {
    const rho = lambda / mu;
    if (rho >= 1) return { error: `λ = ${n4(lambda)} is not less than μ = ${n4(mu)}, so ρ = λ/μ = ${n4(rho)} ≥ 1. Customers arrive at least as fast as they are served: the queue grows without limit and there is no steady state.` };
    const l = rho / (1 - rho);
    const lq = (rho * rho) / (1 - rho);
    const w = 1 / (mu - lambda);
    const wq = lambda / (mu * (mu - lambda));
    const pn = Array.from({ length: 6 }, (_, n) => ({ n, p: (1 - rho) * rho ** n }));
    return {
      result: {
        input,
        title: 'M/M/1: one server, unlimited queue',
        lines: [
          line('rho', 'Utilisation ρ', `λ/μ = ${n4(lambda)}/${n4(mu)}`, rho),
          line('p0', 'Empty system P₀', `1 − ρ = 1 − ${n4(rho)}`, 1 - rho),
          line('l', 'In the system L', `ρ/(1 − ρ) = ${n4(rho)}/${n4(1 - rho)}`, l),
          line('lq', 'In the queue Lq', `ρ²/(1 − ρ) = ${n4(rho * rho)}/${n4(1 - rho)}`, lq),
          line('w', 'Time in the system W', `1/(μ − λ) = 1/${n4(mu - lambda)}`, w),
          line('wq', 'Wait in the queue Wq', `λ/(μ(μ − λ)) = ${n4(lambda)}/(${n4(mu)} × ${n4(mu - lambda)})`, wq),
        ],
        pn: pn.map((x) => ({ ...x, text: n4(x.p) })),
        rho,
        l,
        lq,
        w,
        wq,
        effective: lambda,
        littleLine: little(lambda, l, w),
        note: `Pₙ = (1 − ρ)ρⁿ. The server is busy ${n4(rho * 100)}% of the time. The chance of more than n in the system is ρ^(n+1).`,
      },
    };
  }

  if (model === 'mm1k') {
    const k = extra;
    const rho = lambda / mu;
    const same = Math.abs(rho - 1) < 1e-12;
    const p0 = same ? 1 / (k + 1) : (1 - rho) / (1 - rho ** (k + 1));
    const probs = Array.from({ length: k + 1 }, (_, n) => p0 * rho ** n);
    const pk = probs[k]!;
    const l = probs.reduce((acc, p, n) => acc + n * p, 0);
    const eff = lambda * (1 - pk);
    const lq = l - (1 - p0);
    const w = l / eff;
    const wq = lq / eff;
    return {
      result: {
        input,
        title: `M/M/1/${k}: one server, room for ${k} in the system`,
        lines: [
          line('rho', 'Traffic intensity ρ', `λ/μ = ${n4(lambda)}/${n4(mu)}`, rho),
          line('p0', 'Empty system P₀', same ? `1/(K + 1) = 1/${k + 1} (because ρ = 1)` : `(1 − ρ)/(1 − ρ^(K+1)) = ${n4(1 - rho)}/${n4(1 - rho ** (k + 1))}`, p0),
          line('pk', `Full system P${k} (an arrival is turned away)`, `P₀ρ^K = ${n4(p0)} × ${n4(rho)}^${k}`, pk),
          line('eff', 'Effective arrival rate λₑ', `λ(1 − P${k}) = ${n4(lambda)} × ${n4(1 - pk)}`, eff),
          line('l', 'In the system L', `Σ n·Pₙ for n = 0 to ${k}`, l),
          line('lq', 'In the queue Lq', `L − (1 − P₀) = ${n4(l)} − ${n4(1 - p0)}`, lq),
          line('w', 'Time in the system W', `L/λₑ = ${n4(l)}/${n4(eff)}`, w),
          line('wq', 'Wait in the queue Wq', `Lq/λₑ = ${n4(lq)}/${n4(eff)}`, wq),
        ],
        pn: probs.slice(0, 8).map((p, n) => ({ n, p, text: n4(p) })),
        rho,
        l,
        lq,
        w,
        wq,
        effective: eff,
        littleLine: little(eff, l, w),
        note: `A finite queue always reaches a steady state, even when ρ ≥ 1. ${n4(pk * 100)}% of arrivals find the system full and are lost. The waiting times are for customers who get in.`,
      },
    };
  }

  const c = extra;
  const a = lambda / mu;
  const rho = a / c;
  if (rho >= 1) return { error: `ρ = λ/(cμ) = ${n4(lambda)}/(${c} × ${n4(mu)}) = ${n4(rho)} ≥ 1. The ${c} server${c === 1 ? '' : 's'} cannot keep up: the queue grows without limit and there is no steady state. At least ${Math.floor(a) + 1} servers are needed.` };
  let sum = 0;
  for (let n = 0; n < c; n++) sum += a ** n / fact(n);
  const tail = a ** c / (fact(c) * (1 - rho));
  const p0 = 1 / (sum + tail);
  const pw = tail * p0;
  const lq = (pw * rho) / (1 - rho);
  const l = lq + a;
  const wq = lq / lambda;
  const w = wq + 1 / mu;
  const prob = (n: number) => (n < c ? (p0 * a ** n) / fact(n) : (p0 * a ** n) / (fact(c) * c ** (n - c)));
  return {
    result: {
      input,
      title: `M/M/${c}: ${c} server${c === 1 ? '' : 's'}, unlimited queue`,
      lines: [
        line('rho', 'Utilisation of each server ρ', `λ/(cμ) = ${n4(lambda)}/(${c} × ${n4(mu)})`, rho),
        line('p0', 'Empty system P₀', `1/[Σ aⁿ/n! (n = 0 to ${c - 1}) + a^c/(c!(1 − ρ))] with a = λ/μ = ${n4(a)}: 1/(${n4(sum)} + ${n4(tail)})`, p0),
        line('pw', 'Chance an arrival must wait (Erlang C)', `a^c/(c!(1 − ρ)) × P₀ = ${n4(tail)} × ${n4(p0)}`, pw),
        line('lq', 'In the queue Lq', `P(wait) × ρ/(1 − ρ) = ${n4(pw)} × ${n4(rho)}/${n4(1 - rho)}`, lq),
        line('l', 'In the system L', `Lq + λ/μ = ${n4(lq)} + ${n4(a)}`, l),
        line('wq', 'Wait in the queue Wq', `Lq/λ = ${n4(lq)}/${n4(lambda)}`, wq),
        line('w', 'Time in the system W', `Wq + 1/μ = ${n4(wq)} + ${n4(1 / mu)}`, w),
      ],
      pn: Array.from({ length: 6 }, (_, n) => ({ n, p: prob(n), text: n4(prob(n)) })),
      rho,
      l,
      lq,
      w,
      wq,
      effective: lambda,
      littleLine: little(lambda, l, w),
      note: `On average ${n4(a)} of the ${c} server${c === 1 ? ' is' : 's are'} busy. Pₙ = P₀aⁿ/n! while n < c, and P₀aⁿ/(c!·c^(n−c)) after that.`,
    },
  };
}
