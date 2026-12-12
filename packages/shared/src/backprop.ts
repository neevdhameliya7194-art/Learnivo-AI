/**
 * One step of backpropagation on a 2-2-1 network with sigmoid units and squared error
 * E = ½(t − o)².
 *   Forward:  netₕ = w₁ₕx₁ + w₂ₕx₂ + bₕ,  h = σ(netₕ);  neto = v₁h₁ + v₂h₂ + c,  o = σ(neto)
 *   Output:   δo = (t − o)·o(1 − o);  vⱼ ← vⱼ + η δo hⱼ,  c ← c + η δo
 *   Hidden:   δⱼ = hⱼ(1 − hⱼ)·vⱼ·δo (old vⱼ);  wᵢⱼ ← wᵢⱼ + η δⱼ xᵢ,  bⱼ ← bⱼ + η δⱼ
 * The error is worked out again with the new weights. Deterministic, no AI.
 */
import { sigmoid } from './logistic';
import { sig4 } from './thermo';

export const BACKPROP_LIMITS = { maxAbs: 100, maxRate: 10 } as const;

/** A unit's two incoming weights and its bias. */
export type BackpropUnit = [number, number, number];

export interface BackpropInput {
  x: [number, number];
  target: number;
  h1: BackpropUnit;
  h2: BackpropUnit;
  out: BackpropUnit;
  rate: number;
}

export interface BackpropForward {
  netH: [number, number];
  h: [number, number];
  netO: number;
  o: number;
  error: number;
}

export interface BackpropResult {
  input: BackpropInput;
  before: BackpropForward;
  deltaO: number;
  deltaH: [number, number];
  newH1: BackpropUnit;
  newH2: BackpropUnit;
  newOut: BackpropUnit;
  after: BackpropForward;
  steps: string[];
  answer: string;
}

export function backpropForward(x: [number, number], h1: BackpropUnit, h2: BackpropUnit, out: BackpropUnit, target: number): BackpropForward {
  const netH: [number, number] = [h1[0] * x[0] + h1[1] * x[1] + h1[2], h2[0] * x[0] + h2[1] * x[1] + h2[2]];
  const h: [number, number] = [sigmoid(netH[0]), sigmoid(netH[1])];
  const netO = out[0] * h[0] + out[1] * h[1] + out[2];
  const o = sigmoid(netO);
  return { netH, h, netO, o, error: 0.5 * (target - o) ** 2 };
}

function nums(text: string, count: number): number[] | null {
  const parts = text
    .replace(/−/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (parts.length !== count) return null;
  const v = parts.map(Number);
  return v.every((n) => Number.isFinite(n) && Math.abs(n) <= BACKPROP_LIMITS.maxAbs) ? v : null;
}

export function parseBackprop(xText: string, targetText: string, h1Text: string, h2Text: string, outText: string, rateText: string): { values?: BackpropInput; error?: string } {
  const x = nums(xText, 2);
  if (!x) return { error: 'Type the two inputs x1 and x2, such as 0.35 0.9 (each between −100 and 100).' };
  const t = targetText.trim() === '' ? NaN : Number(targetText.trim().replace(/−/g, '-'));
  if (!Number.isFinite(t) || t < 0 || t > 1) return { error: 'The target must be between 0 and 1, because a sigmoid output never leaves that range.' };
  const units: BackpropUnit[] = [];
  for (const [name, text] of [
    ['h1', h1Text],
    ['h2', h2Text],
    ['the output unit', outText],
  ] as const) {
    const w = nums(text, 3);
    if (!w) return { error: `Type three numbers for ${name}: its two incoming weights, then its bias (0 if none).` };
    units.push(w as BackpropUnit);
  }
  const rate = rateText.trim() === '' ? NaN : Number(rateText.trim());
  if (!Number.isFinite(rate) || rate <= 0 || rate > BACKPROP_LIMITS.maxRate) return { error: 'The learning rate η must be more than 0 and at most 10.' };
  return { values: { x: [x[0]!, x[1]!], target: t, h1: units[0]!, h2: units[1]!, out: units[2]!, rate } };
}

export function solveBackprop(input: BackpropInput): BackpropResult {
  const { x, target, h1, h2, out, rate } = input;
  const before = backpropForward(x, h1, h2, out, target);
  const { h, o } = before;
  const deltaO = (target - o) * o * (1 - o);
  const deltaH: [number, number] = [h[0] * (1 - h[0]) * out[0] * deltaO, h[1] * (1 - h[1]) * out[1] * deltaO];
  const newOut: BackpropUnit = [out[0] + rate * deltaO * h[0], out[1] + rate * deltaO * h[1], out[2] + rate * deltaO];
  const upd = (u: BackpropUnit, d: number): BackpropUnit => [u[0] + rate * d * x[0], u[1] + rate * d * x[1], u[2] + rate * d];
  const newH1 = upd(h1, deltaH[0]);
  const newH2 = upd(h2, deltaH[1]);
  const after = backpropForward(x, newH1, newH2, newOut, target);
  const s = sig4;
  // Negative factors in brackets: 0.3 + 1×(−0.04068).
  const p = (v: number) => (v < 0 ? `(${s(v)})` : s(v));
  const steps = [
    `Hidden: net₁ = ${p(h1[0])}×${p(x[0])} + ${p(h1[1])}×${p(x[1])} + ${p(h1[2])} = ${s(before.netH[0])}, h1 = σ(${s(before.netH[0])}) = ${s(h[0])}; net₂ = ${s(before.netH[1])}, h2 = ${s(h[1])}.`,
    `Output: neto = ${p(out[0])}×${s(h[0])} + ${p(out[1])}×${s(h[1])} + ${p(out[2])} = ${s(before.netO)}, o = σ(${s(before.netO)}) = ${s(o)}. Error E = ½(${s(target)} − ${s(o)})² = ${s(before.error)}.`,
    `Output delta: δo = (t − o)·o(1 − o) = (${s(target - o)}) × ${s(o)} × ${s(1 - o)} = ${s(deltaO)}.`,
    `Output weights: v1 = ${s(out[0])} + ${s(rate)}×${p(deltaO)}×${s(h[0])} = ${s(newOut[0])}, v2 = ${s(newOut[1])}, bias c = ${s(newOut[2])}.`,
    `Hidden deltas (old v): δ1 = h1(1 − h1)·v1·δo = ${s(deltaH[0])}, δ2 = h2(1 − h2)·v2·δo = ${s(deltaH[1])}.`,
    `Hidden weights: h1 gets ${s(newH1[0])}, ${s(newH1[1])}, bias ${s(newH1[2])}; h2 gets ${s(newH2[0])}, ${s(newH2[1])}, bias ${s(newH2[2])}.`,
    `With the new weights: o = ${s(after.o)} and E = ${s(after.error)} (was ${s(before.error)}).`,
  ];
  const trend = after.error < before.error ? `falls from ${s(before.error)} to ${s(after.error)}` : after.error > before.error ? `rises from ${s(before.error)} to ${s(after.error)}` : `stays at ${s(before.error)}`;
  const answer = `o = ${s(o)} for target ${s(target)}; δo = ${s(deltaO)}. After one step the error ${trend}.`;
  return { input, before, deltaO, deltaH, newH1, newH2, newOut, after, steps, answer };
}
