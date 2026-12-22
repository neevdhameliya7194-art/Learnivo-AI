/**
 * Scaled dot-product self-attention: softmax(QKᵀ/√d_k)·V, worked one query at a time, with an
 * optional causal mask (a token may only look at itself and earlier tokens) and with the √d_k
 * scaling on or off for comparison. Deterministic, no AI model is run.
 */

export const ATTENTION_LIMITS = { maxTokens: 5, maxDim: 4, maxAbs: 20 } as const;

export interface AttentionInput {
  tokens: string[];
  q: number[][];
  k: number[][];
  v: number[][];
  causal: boolean;
  scaled: boolean;
}

export interface AttentionRow {
  token: string;
  /** Raw dot products; null where the mask hides the key. */
  scores: (number | null)[];
  scaledScores: (number | null)[];
  weights: number[];
  output: number[];
  /** Tokens sharing the largest weight. */
  top: string[];
  note: string;
}

export interface AttentionResult {
  input: AttentionInput;
  dk: number;
  rows: AttentionRow[];
  lines: string[];
  answer: string;
}

export const showAttention = (x: number) => {
  const r = Number(x.toPrecision(4));
  return (Math.abs(r) < 1e-9 ? '0' : String(r)).replace('-', '−');
};

const attentionVector = (xs: number[]) => `[${xs.map(showAttention).join(', ')}]`;

function attentionMatrix(name: string, text: string, rows: number): { m?: number[][]; error?: string } {
  const parts = text.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length !== rows) return { error: `${name} needs one row per token: ${rows} rows separated by semicolons, not ${parts.length}.` };
  const m: number[][] = [];
  for (const part of parts) {
    const cells = part.split(/[\s,]+/).filter(Boolean);
    const nums = cells.map((x) => Number(x.replace(/−/g, '-')));
    const bad = cells.find((_, i) => !Number.isFinite(nums[i]));
    if (bad !== undefined) return { error: `"${bad}" in ${name} is not a number.` };
    if (nums.some((x) => Math.abs(x) > ATTENTION_LIMITS.maxAbs)) return { error: `Keep the numbers in ${name} between −${ATTENTION_LIMITS.maxAbs} and ${ATTENTION_LIMITS.maxAbs}.` };
    if (nums.length > ATTENTION_LIMITS.maxDim) return { error: `Use at most ${ATTENTION_LIMITS.maxDim} numbers in each row of ${name}.` };
    if (m.length && nums.length !== m[0]!.length) return { error: `Every row of ${name} must have the same number of values.` };
    m.push(nums);
  }
  return { m };
}

export function parseAttention(tokensText: string, qText: string, kText: string, vText: string, causal: boolean, scaled: boolean): { values?: AttentionInput; error?: string } {
  const tokens = tokensText.trim().split(/[\s,]+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > ATTENTION_LIMITS.maxTokens) return { error: `Type 2 to ${ATTENTION_LIMITS.maxTokens} tokens separated by spaces, such as the cat sat.` };
  const long = tokens.find((t) => t.length > 8);
  if (long) return { error: `"${long}" is too long. Use tokens of at most 8 characters.` };
  const q = attentionMatrix('Q', qText, tokens.length);
  if (!q.m) return { error: q.error };
  const k = attentionMatrix('K', kText, tokens.length);
  if (!k.m) return { error: k.error };
  const v = attentionMatrix('V', vText, tokens.length);
  if (!v.m) return { error: v.error };
  if (q.m[0]!.length !== k.m[0]!.length) return { error: `Q and K must have rows of the same length to be multiplied; Q has ${q.m[0]!.length} and K has ${k.m[0]!.length}.` };
  return { values: { tokens, q: q.m, k: k.m, v: v.m, causal, scaled } };
}

export function solveAttention(input: AttentionInput): AttentionResult {
  const { tokens, q, k, v, causal, scaled } = input;
  const dk = q[0]!.length;
  const by = scaled ? Math.sqrt(dk) : 1;
  const rows = tokens.map((token, i): AttentionRow => {
    const scores = k.map((key, j) => (causal && j > i ? null : key.reduce((sum, x, d) => sum + x * q[i]![d]!, 0)));
    const scaledScores = scores.map((s) => (s === null ? null : s / by));
    const max = Math.max(...scaledScores.filter((s): s is number => s !== null));
    const powers = scaledScores.map((s) => (s === null ? 0 : Math.exp(s - max)));
    const total = powers.reduce((a, b) => a + b, 0);
    const weights = powers.map((x) => x / total);
    const output = v[0]!.map((_, d) => weights.reduce((sum, w, j) => sum + w * v[j]![d]!, 0));
    const best = Math.max(...weights);
    const top = tokens.filter((_, j) => best - weights[j]! < 1e-9);
    const show = (xs: (number | null)[]) => `[${xs.map((x) => (x === null ? '−∞' : showAttention(x))).join(', ')}]`;
    const note = `${token}: q·k = ${show(scores)}${scaled ? `; divided by √${dk} = ${show(scaledScores)}` : ''}; softmax = ${attentionVector(weights)}; output = ${attentionVector(output)}.`;
    return { token, scores, scaledScores, weights, output, top, note };
  });
  const last = rows.at(-1)!;
  const peak = Math.max(...last.weights);
  const where = last.top.length === tokens.length ? 'equally to every token' : last.top.length > 1 ? `equally to ${last.top.join(' and ')}` : `mostly to “${last.top[0]}”`;
  return {
    input,
    dk,
    rows,
    lines: [
      `Each weight row adds up to 1, so every output is a weighted average of the rows of V.`,
      scaled ? `Scores are divided by √d_k = √${dk} = ${showAttention(by)} before the softmax, which keeps the weights from becoming too sharp.` : `Scaling is off: the raw scores go straight into the softmax, so large scores make the weights sharper.`,
      causal ? 'The causal mask sets the scores of later tokens to −∞, so their weights are exactly 0.' : 'There is no mask: every token can look at every other token.',
    ],
    answer: `The last token, “${last.token}”, attends ${where} (weight ${showAttention(peak)}${last.top.length > 1 ? ' each' : ''}). Its output is ${attentionVector(last.output)}.`,
  };
}
