import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseTaylor, sig4, solveTaylor, TAYLOR_FUNCTIONS, type TaylorFn, type TaylorResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; fn: TaylorFn; a: string; n: string; x: string }[] = [
  { label: 'eˣ at 0.5', fn: 'exp', a: '0', n: '3', x: '0.5' },
  { label: 'sin x at 1', fn: 'sin', a: '0', n: '5', x: '1' },
  { label: 'ln(1 + x) outside', fn: 'ln', a: '0', n: '6', x: '1.5' },
  { label: 'eˣ about 1', fn: 'exp', a: '1', n: '2', x: '1.5' },
];

/** SVG path through the points, broken wherever a value leaves the window. */
function pathOf(xs: number[], ys: number[], px: (v: number) => number, py: (v: number) => number, ylo: number, yhi: number): string {
  let d = '';
  let pen = false;
  xs.forEach((x, i) => {
    const y = ys[i]!;
    if (!Number.isFinite(y) || y < ylo || y > yhi) {
      pen = false;
      return;
    }
    d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)},${py(y).toFixed(1)} `;
    pen = true;
  });
  return d;
}

/** f(x) and the Taylor polynomial over a window around a and x. */
function Curves({ r, width }: { r: TaylorResult; width: number }) {
  const { c } = useTheme();
  const height = 230;
  const pad = { l: 34, r: 10, t: 10, b: 24 };
  const { xs, f, p, lo, hi, ylo, yhi } = r.plot;
  const px = (v: number) => pad.l + ((v - lo) / (hi - lo)) * (width - pad.l - pad.r);
  const py = (v: number) => pad.t + ((yhi - v) / (yhi - ylo)) * (height - pad.t - pad.b);
  const { a, x } = r.input;
  const yAxis = lo <= 0 && hi >= 0 ? px(0) : pad.l;
  const xAxis = ylo <= 0 && yhi >= 0 ? py(0) : height - pad.b;
  const approxIn = r.approx >= ylo && r.approx <= yhi;
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={pad.l} y1={xAxis} x2={width - pad.r} y2={xAxis} stroke={c.text} strokeOpacity={0.4} />
        <Line x1={yAxis} y1={pad.t} x2={yAxis} y2={height - pad.b} stroke={c.text} strokeOpacity={0.4} />
        <SvgText x={pad.l - 4} y={pad.t + 8} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(yhi)}
        </SvgText>
        <SvgText x={pad.l - 4} y={height - pad.b} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(ylo)}
        </SvgText>
        <SvgText x={pad.l} y={height - 8} fontSize={9} fill={c.text}>
          {sig4(lo)}
        </SvgText>
        <SvgText x={width - pad.r} y={height - 8} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(hi)}
        </SvgText>
        <Line x1={px(x)} y1={pad.t} x2={px(x)} y2={height - pad.b} stroke={c.warning} strokeDasharray="3 3" strokeWidth={1.5} />
        <Path d={pathOf(xs, f, px, py, ylo, yhi)} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Path d={pathOf(xs, p, px, py, ylo, yhi)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" fill="none" />
        <Circle cx={px(a)} cy={py(r.terms[0]!.derivative)} r={4.5} fill={c.text} />
        <SvgText x={px(a)} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
          a
        </SvgText>
        <Circle cx={px(x)} cy={py(r.exact)} r={4.5} fill={c.accent} />
        {approxIn ? <Circle cx={px(x)} cy={py(r.approx)} r={4.5} fill="none" stroke={c.secondary} strokeWidth={2} /> : null}
      </G>
    </Svg>
  );
}

export default function TaylorLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [fn, setFn] = useState<TaylorFn>(e0.fn);
  const [a, setA] = useState(e0.a);
  const [n, setN] = useState(e0.n);
  const [x, setX] = useState(e0.x);
  const [width, setWidth] = useState(320);
  const parsed = parseTaylor(fn, a, n, x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TaylorResult>(() => solveTaylor(parseTaylor(e0.fn, e0.a, e0.n, e0.x).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTaylor(parsed.values));
  const r = last;

  return (
    <Screen title="Taylor and Maclaurin series" subtitle="Approximate a function by a polynomial about a point: every derivative, the terms, the error and the Lagrange bound." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={fn === e.fn && a === e.a && n === e.n && x === e.x}
                  onPress={() => {
                    setFn(e.fn);
                    setA(e.a);
                    setN(e.n);
                    setX(e.x);
                  }}
                  testID={`ty-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Function f(x)</T>
            <Row wrap gap={space.xs}>
              {TAYLOR_FUNCTIONS.map((f) => (
                <Chip key={f.id} label={f.name} selected={fn === f.id} onPress={() => setFn(f.id)} testID={`ty-fn-${f.id}`} />
              ))}
            </Row>
            <Input label="Centre a (0 gives the Maclaurin series)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="ty-a" />
            <Input label="Order n (0 to 12)" value={n} onChangeText={setN} keyboardType="number-pad" testID="ty-n" />
            <Input label="Evaluate at x (radians for sin and cos)" value={x} onChangeText={setX} keyboardType="numbers-and-punctuation" testID="ty-x" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ty-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ty-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="ty-poly">
              {`P(x) = ${r.polynomial}`}
            </T>
            <T variant="small" testID="ty-convergence">
              {r.convergence}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The function and the polynomial</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.name} and its order ${r.input.n} Taylor polynomial about a = ${sig4(r.input.a)}, from x = ${sig4(r.plot.lo)} to ${sig4(r.plot.hi)}. At x = ${sig4(r.input.x)} the function is ${sig4(r.exact)} and the polynomial ${sig4(r.approx)}.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label={`f(x) = ${r.name}`} />
              <LegendItem color={c.secondary} mark="┅" label={`P(x), order ${r.input.n}`} />
              <LegendItem color={c.warning} mark="┊" label={`x = ${sig4(r.input.x)}`} />
              <LegendItem color={c.text} mark="●" label="Centre a" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Term by term at x = {sig4(r.input.x)}</T>
            <T variant="caption" tone="faint">
              k · f⁽ᵏ⁾(a) · coefficient f⁽ᵏ⁾(a)/k! · term · running total
            </T>
            {r.terms.map((t) => (
              <T key={t.k} variant="small" style={{ fontFamily: 'monospace' }} testID={`ty-term-${t.k}`}>
                {`${t.k} · ${sig4(t.derivative)} · ${sig4(t.coefficient)} · ${sig4(t.term)} · ${sig4(t.partial)}`}
              </T>
            ))}
            <T variant="small" testID="ty-bound">
              {`Lagrange remainder: ${r.boundText} = ${sig4(r.bound)}. Actual error ${sig4(r.error)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Pₙ(x) = f(a) + f′(a)(x − a) + f″(a)(x − a)²/2! + … + f⁽ⁿ⁾(a)(x − a)ⁿ/n!. It matches f and its first n derivatives at a, so it is best near a and drifts away from it.'}</T>
            <T variant="small">{'Lagrange form: the error is f⁽ⁿ⁺¹⁾(t)(x − a)ⁿ⁺¹/(n + 1)! for some t between a and x, so the largest size of that derivative between a and x gives a guaranteed bound.'}</T>
            <T variant="small">{'eˣ, sin x and cos x converge everywhere. ln(1 + x) and 1/(1 − x) converge only within the distance from a to the point where the function breaks (x = −1 or x = 1); outside it, more terms make the answer worse.'}</T>
            <T variant="caption" tone="faint">
              {'Five functions, real numbers, orders up to 12, |a| and |x| up to 10. Angles are in radians. The picture leaves out parts of the polynomial that run off the window. Values are shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="taylor" />
      </Stack>
    </Screen>
  );
}
