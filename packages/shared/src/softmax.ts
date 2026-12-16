/**
 * Softmax and cross-entropy: the output layer of a classifier. Raw scores (logits) z₁ … zₙ become
 * probabilities pᵢ = e^(zᵢ/T) ÷ Σ e^(zⱼ/T) with temperature T. The largest logit is subtracted
 * first so e^x never overflows (the answer is unchanged). The cross-entropy loss for the true
 * class k is −ln pₖ, and its gradient with respect to each logit is (pᵢ − yᵢ) ÷ T with y one-hot.
 * Deterministic, no AI.
 */

export const SOFTMAX_LIMITS = { minClasses: 2, maxClasses: 8, maxLogit: 100, minT: 0.05, maxT: 100 } as const;

export interface SoftmaxInput {
  logits: number[];
  /** True class, 1-based. */
  target: number;
  temperature: number;
}

export interface SoftmaxClass {
  /** 1-based class number. */
  k: number;
  z: number;
  /** (z − max) ÷ T. */
  shifted: number;
  /** e^shifted. */
  exp: number;
  p: number;
  /** ∂loss/∂z = (p − y) ÷ T. */
  grad: number;
}

export interface SoftmaxResult {
  input: SoftmaxInput;
  classes: SoftmaxClass[];
  /** Σ e^shifted. */
  sum: number;
  /** 1-based class with the highest probability (first on a tie). */
  predicted: number;
  /** −ln p_target, nats. */
  loss: number;
  /** The same loss in bits. */
  lossBits: number;
  /** Entropy of the distribution, nats; ln n is the most. */
  entropy: number;
  correct: boolean;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showSoftmax = s4;

export function parseSoftmax(logits: string, target: string, temperature: string): { values?: SoftmaxInput; error?: string } {
  const tokens = logits.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return { error: 'Enter the logits (raw scores), for example 2, 1, 0.1.' };
  const zs: number[] = [];
  for (const t of tokens) {
    const v = Number(t.replace('−', '-'));
    if (!Number.isFinite(v)) return { error: `"${t}" is not a number.` };
    if (Math.abs(v) > SOFTMAX_LIMITS.maxLogit) return { error: `Keep each logit between −${SOFTMAX_LIMITS.maxLogit} and ${SOFTMAX_LIMITS.maxLogit}.` };
    zs.push(v);
  }
  if (zs.length < SOFTMAX_LIMITS.minClasses || zs.length > SOFTMAX_LIMITS.maxClasses) return { error: `Use ${SOFTMAX_LIMITS.minClasses} to ${SOFTMAX_LIMITS.maxClasses} classes.` };
  const kt = target.trim();
  const k = Number(kt);
  if (!kt || !Number.isInteger(k) || k < 1 || k > zs.length) return { error: `Enter the true class as a whole number from 1 to ${zs.length}.` };
  const tt = temperature.trim();
  const temp = Number(tt);
  if (!tt || !Number.isFinite(temp)) return { error: 'Enter the temperature T as a number (1 is plain softmax).' };
  if (temp < SOFTMAX_LIMITS.minT || temp > SOFTMAX_LIMITS.maxT) return { error: `Keep the temperature between ${SOFTMAX_LIMITS.minT} and ${SOFTMAX_LIMITS.maxT}.` };
  return { values: { logits: zs, target: k, temperature: temp } };
}

export function solveSoftmax(input: SoftmaxInput): SoftmaxResult {
  const { logits, target, temperature: t } = input;
  const max = Math.max(...logits);
  const shifted = logits.map((z) => (z - max) / t);
  const exps = shifted.map((s) => Math.exp(s));
  const sum = exps.reduce((a, b) => a + b, 0);
  const classes: SoftmaxClass[] = logits.map((z, i) => {
    const p = exps[i]! / sum;
    return { k: i + 1, z, shifted: shifted[i]!, exp: exps[i]!, p, grad: (p - (i + 1 === target ? 1 : 0)) / t };
  });
  let predicted = 1;
  for (const c of classes) if (c.p > classes[predicted - 1]!.p) predicted = c.k;
  // −ln p computed from the shifted values keeps precision when p is tiny.
  const loss = Math.log(sum) - shifted[target - 1]!;
  const entropy = -classes.reduce((s, c) => s + (c.p > 0 ? c.p * Math.log(c.p) : 0), 0);
  const tTxt = t === 1 ? '' : `, then divide by T = ${s4(t)}`;
  const lines = [
    `Subtract the largest logit, ${s4(max)}${tTxt}: ${classes.map((c) => s4(c.shifted)).join(', ')} (this does not change the answer, it only stops e^z overflowing)`,
    `Exponentials: ${classes.map((c) => s4(c.exp)).join(' + ')} = ${s4(sum)}`,
    ...classes.map((c) => `p${c.k} = ${s4(c.exp)} ÷ ${s4(sum)} = ${s4(c.p)}`),
    `Loss = −ln p${target} = −ln ${s4(classes[target - 1]!.p)} = ${s4(loss)} nats (${s4(loss / Math.LN2)} bits)`,
    `Gradient ∂loss/∂z = (p − y)${t === 1 ? '' : ' ÷ T'}: ${classes.map((c) => `${s4(c.grad)}`).join(', ')} (they add to 0)`,
    `Entropy of the prediction = ${s4(entropy)} nats; the most for ${logits.length} classes is ln ${logits.length} = ${s4(Math.log(logits.length))}`,
  ];
  const correct = predicted === target;
  const answer = `Class ${predicted} wins with p = ${s4(classes[predicted - 1]!.p)}. ${correct ? 'That is the true class' : `The true class ${target} gets p = ${s4(classes[target - 1]!.p)}`}, so the cross-entropy loss is ${s4(loss)}.`;
  return { input, classes, sum, predicted, loss, lossBits: loss / Math.LN2, entropy, correct, lines, answer };
}
