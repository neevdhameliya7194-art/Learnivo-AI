import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseMvt, showMvtPoly, sig4, solveMvt, type MvtResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Rolle: three roots', poly: 'x^3 − 6x^2 + 11x − 6', a: '1', b: '3' },
  { label: 'Lagrange: x³ − x', poly: 'x^3 − x', a: '0', b: '2' },
  { label: 'Parabola: midpoint', poly: 'x^2 − 4x + 3', a: '0', b: '3' },
  { label: 'Three turning points', poly: 'x^4 − 2x^2', a: '−2', b: '2' },
];

/** f over a window a little wider than [a, b], the chord, and the parallel tangent at every c. */
function Graph({ r, width }: { r: MvtResult; width: number }) {
  const { c } = useTheme();
  const height = 240;
  const pad = { l: 38, r: 10, t: 12, b: 24 };
  const { xs, ys, lo, hi, ylo, yhi } = r.plot;
  const { a, b, coeffs } = r.input;
  const px = (v: number) => pad.l + ((v - lo) / (hi - lo)) * (width - pad.l - pad.r);
  const py = (v: number) => pad.t + ((yhi - v) / (yhi - ylo)) * (height - pad.t - pad.b);
  const f = (x: number) => coeffs.reduce((s, k, i) => s + k * x ** i, 0);
  const curve = xs.map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)},${py(ys[i]!).toFixed(1)}`).join(' ');
  const xAxis = ylo <= 0 && yhi >= 0 ? py(0) : height - pad.b;
  const half = (b - a) * 0.22;
  const slope = r.rolle ? 0 : r.slope;
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={pad.l} y1={xAxis} x2={width - pad.r} y2={xAxis} stroke={c.text} strokeOpacity={0.35} />
        <SvgText x={pad.l - 4} y={pad.t + 8} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(yhi)}
        </SvgText>
        <SvgText x={pad.l - 4} y={height - pad.b} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(ylo)}
        </SvgText>
        <Line x1={px(a)} y1={pad.t} x2={px(a)} y2={height - pad.b} stroke={c.text} strokeOpacity={0.25} strokeDasharray="2 3" />
        <Line x1={px(b)} y1={pad.t} x2={px(b)} y2={height - pad.b} stroke={c.text} strokeOpacity={0.25} strokeDasharray="2 3" />
        <SvgText x={px(a)} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
          {`a = ${sig4(a)}`}
        </SvgText>
        <SvgText x={px(b)} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
          {`b = ${sig4(b)}`}
        </SvgText>
        <Path d={curve} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Line x1={px(a)} y1={py(r.fa)} x2={px(b)} y2={py(r.fb)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
        <Circle cx={px(a)} cy={py(r.fa)} r={4.5} fill={c.secondary} />
        <Circle cx={px(b)} cy={py(r.fb)} r={4.5} fill={c.secondary} />
        {r.cs.map((x) => {
          const y = f(x);
          return (
            <G key={x}>
              <Line x1={px(x - half)} y1={py(y - slope * half)} x2={px(x + half)} y2={py(y + slope * half)} stroke={c.warning} strokeWidth={2} />
              <Line x1={px(x)} y1={py(y)} x2={px(x)} y2={xAxis} stroke={c.warning} strokeOpacity={0.6} strokeDasharray="3 3" />
              <Circle cx={px(x)} cy={py(y)} r={5} fill={c.warning} />
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function MvtLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [poly, setPoly] = useState(e0.poly);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [width, setWidth] = useState(320);
  const parsed = parseMvt(poly, a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MvtResult>(() => solveMvt(parseMvt(e0.poly, e0.a, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMvt(parsed.values));
  const r = last;
  const cText = r.every ? 'every c in (a, b)' : r.cs.map(sig4).join(', ');

  return (
    <Screen title="Mean value theorems" subtitle="Rolle’s and Lagrange’s theorems on a polynomial: the chord from a to b, and every point c where the tangent runs parallel to it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={poly === e.poly && a === e.a && b === e.b}
                  onPress={() => {
                    setPoly(e.poly);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`mv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="f(x), a polynomial up to x^4" value={poly} onChangeText={setPoly} autoCapitalize="none" autoCorrect={false} testID="mv-poly" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="a (start)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="mv-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="b (end)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="mv-b" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="mv-derivative">
              {`f′(x) = ${showMvtPoly(r.deriv)}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The curve, the chord and the tangents</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`f(x) = ${showMvtPoly(r.input.coeffs)} from x = ${sig4(r.plot.lo)} to ${sig4(r.plot.hi)}. The chord joins (${sig4(r.input.a)}, ${sig4(r.fa)}) and (${sig4(r.input.b)}, ${sig4(r.fb)}) with slope ${sig4(r.slope)}. Tangents parallel to it touch the curve at c = ${cText}.`}
            >
              <Graph r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="f(x)" />
              <LegendItem color={c.secondary} mark="┅" label="Chord from a to b" />
              <LegendItem color={c.warning} mark="●" label="Tangent at c (parallel)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID={`mv-line-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Lagrange: if f is continuous on [a, b] and differentiable on (a, b), some c in (a, b) has f′(c) = (f(b) − f(a))/(b − a). The tangent at c is parallel to the chord.'}</T>
            <T variant="small">{'Rolle is the special case f(a) = f(b): the chord is flat, so the tangent at c is horizontal, f′(c) = 0.'}</T>
            <T variant="small">{'For a parabola c is always the midpoint (a + b)/2. The theorem promises at least one c, not exactly one, and c must be strictly between a and b.'}</T>
            <T variant="caption" tone="faint">
              {'Only polynomials are accepted, so the conditions always hold here. For functions such as |x| or 1/x check continuity and differentiability first: the theorem can fail without them.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mvt" />
      </Stack>
    </Screen>
  );
}
