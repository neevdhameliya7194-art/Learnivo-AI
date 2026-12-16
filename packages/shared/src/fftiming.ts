/**
 * Flip-flop timing: one register-to-register path checked for setup and hold. The least clock period
 * and the highest clock frequency, the setup slack at a chosen period and the hold slack, with clock
 * skew between the launching and capturing flip-flops. Deterministic, no AI.
 */

export interface FfTimingInput {
  /** Clock-to-Q delay of the launching flip-flop: largest (propagation) and smallest (contamination), ns. */
  tcq: number;
  tccq: number;
  /** Combinational logic delay between the flip-flops: longest and shortest path, ns. */
  tpd: number;
  tcd: number;
  /** Setup and hold time of the capturing flip-flop, ns. */
  tsu: number;
  th: number;
  /** Clock skew, ns: how much later the clock reaches the capturing flip-flop (negative = earlier). */
  skew: number;
  /** Clock period being checked, ns. */
  period: number;
}

export interface FfTimingResult {
  input: FfTimingInput;
  /** Latest data arrival after the launching edge, tcq + tpd, ns. */
  arrival: number;
  /** Earliest data change after the launching edge, tccq + tcd, ns. */
  earliest: number;
  /** Least clock period tcq + tpd + tsu − skew, ns. */
  tMin: number;
  /** Highest clock frequency 1/tMin, MHz. */
  fMax: number;
  setupSlack: number;
  holdSlack: number;
  setupMet: boolean;
  holdMet: boolean;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showFfTiming = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace('−', '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${String(lo).replace('-', '−')} and ${hi}.` };
  return { value: v };
}

export function parseFfTiming(
  tcq: string,
  tccq: string,
  tpd: string,
  tcd: string,
  tsu: string,
  th: string,
  skew: string,
  period: string,
): { values?: FfTimingInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [tcq, 'the clock-to-Q delay (ns)', 0, 1000],
    [tccq, 'the shortest clock-to-Q delay (ns)', 0, 1000],
    [tpd, 'the longest logic delay (ns)', 0, 1000],
    [tcd, 'the shortest logic delay (ns)', 0, 1000],
    [tsu, 'the setup time (ns)', 0, 1000],
    [th, 'the hold time (ns)', 0, 1000],
    [skew, 'the clock skew (ns)', -1000, 1000],
    [period, 'the clock period (ns)', 0.001, 100000],
  ];
  const vals: number[] = [];
  for (const [text, what, lo, hi] of fields) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    vals.push(r.value!);
  }
  const [a, b, c, d, e, f, g, h] = vals as [number, number, number, number, number, number, number, number];
  if (b > a) return { error: 'The shortest clock-to-Q delay cannot be more than the clock-to-Q delay.' };
  if (d > c) return { error: 'The shortest logic delay cannot be more than the longest logic delay.' };
  if (a + c + e - g <= 0) return { error: 'The skew is larger than the whole path delay plus setup time, so no clock period is limited by it. Use a smaller skew.' };
  return { values: { tcq: a, tccq: b, tpd: c, tcd: d, tsu: e, th: f, skew: g, period: h } };
}

export function solveFfTiming(input: FfTimingInput): FfTimingResult {
  const { tcq, tccq, tpd, tcd, tsu, th, skew, period } = input;
  const arrival = tcq + tpd;
  const earliest = tccq + tcd;
  const tMin = arrival + tsu - skew;
  const fMax = 1000 / tMin;
  const setupSlack = period - tMin;
  const holdSlack = earliest - th - skew;
  const setupMet = setupSlack >= -1e-9;
  const holdMet = holdSlack >= -1e-9;
  const sk = skew === 0 ? '' : skew > 0 ? ` − ${s4(skew)}` : ` + ${s4(-skew)}`;
  const lines = [
    `Launching flip-flop: clock-to-Q ${s4(tcq)} ns (shortest ${s4(tccq)} ns); logic: longest ${s4(tpd)} ns, shortest ${s4(tcd)} ns; capturing flip-flop: setup ${s4(tsu)} ns, hold ${s4(th)} ns; skew ${s4(skew)} ns (positive = capturing clock later)`,
    `Setup: the latest data arrives at tcq + tpd = ${s4(tcq)} + ${s4(tpd)} = ${s4(arrival)} ns and must be steady tsu before the next capturing edge at T + skew, so T ≥ tcq + tpd + tsu − skew = ${s4(arrival)} + ${s4(tsu)}${sk} = ${s4(tMin)} ns`,
    `Highest clock frequency fmax = 1/Tmin = 1/${s4(tMin)} ns = ${s4(fMax)} MHz`,
    setupMet
      ? `At T = ${s4(period)} ns: setup slack = T − Tmin = ${s4(period)} − ${s4(tMin)} = ${s4(setupSlack)} ns, so setup is met`
      : `At T = ${s4(period)} ns: setup slack = T − Tmin = ${s4(period)} − ${s4(tMin)} = ${s4(setupSlack)} ns, a setup violation: slow the clock to at least ${s4(tMin)} ns or shorten the longest path`,
    `Hold: the earliest new data arrives at tccq + tcd = ${s4(tccq)} + ${s4(tcd)} = ${s4(earliest)} ns and must not come before skew + th = ${s4(skew + th)} ns, so hold slack = ${s4(earliest)} − ${s4(skew + th)} = ${s4(holdSlack)} ns: ${holdMet ? 'hold is met' : 'a hold violation'}`,
    holdMet
      ? 'Hold does not depend on the clock period. Positive skew gives setup more time but eats into the hold margin.'
      : `A hold violation cannot be fixed by slowing the clock: add at least ${s4(-holdSlack)} ns of delay (buffers) to the shortest path or reduce the skew.`,
  ];
  const answer = `Tmin = ${s4(tMin)} ns, fmax = ${s4(fMax)} MHz; at ${s4(period)} ns setup slack ${s4(setupSlack)} ns (${setupMet ? 'met' : 'violated'}), hold slack ${s4(holdSlack)} ns (${holdMet ? 'met' : 'violated'}).`;
  return { input, arrival, earliest, tMin, fMax, setupSlack, holdSlack, setupMet, holdMet, lines, answer };
}
