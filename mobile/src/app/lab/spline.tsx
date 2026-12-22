import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseSpline, showSpline, solveSpline, splineAt, splinePieceText, splinePolynomial, type SplineEnds, type SplineResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  points: string;
  ends: SplineEnds;
  left: string;
  right: string;
  at: string;
}

const EXAMPLES: (Form & { label: string })[] = [
  { label: 'Four points', points: '1 1\n2 5\n3 11\n4 8', ends: 'natural', left: '0', right: '0', at: '1.5' },
  { label: 'One bump', points: '0 0\n1 0\n2 0\n3 1\n4 0\n5 0\n6 0', ends: 'natural', left: '0', right: '0', at: '0.5' },
  { label: 'Clamped flat', points: '0 0\n1 2\n3 3\n4 0', ends: 'clamped', left: '0', right: '0', at: '2' },
  { label: 'Runge’s function', points: '-1 0.0385\n-0.6667 0.0826\n-0.3333 0.2647\n0 1\n0.3333 0.2647\n0.6667 0.0826\n1 0.0385', ends: 'natural', left: '0', right: '0', at: '0.85' },
];

/** The spline and the single polynomial through the same points. */
function Plot({ r, width }: { r: SplineResult; width: number }) {
  const { c } = useTheme();
  const { points, at } = r.input;
  const lo = points[0]!.x;
  const hi = points[points.length - 1]!.x;
  const xs = Array.from({ length: 161 }, (_, i) => lo + ((hi - lo) * i) / 160);
  const spline = xs.map((x) => splineAt(r.pieces, x).value);
  const poly = xs.map((x) => splinePolynomial(points, x));
  const min = Math.min(...spline, ...poly);
  const max = Math.max(...spline, ...poly);
  const span = max - min || 1;
  const left = 14;
  const right = width - 14;
  const top = 16;
  const h = 210;
  const X = (x: number) => left + ((x - lo) / (hi - lo)) * (right - left);
  const Y = (y: number) => top + h - ((y - min) / span) * h;
  const path = (ys: number[]) => xs.map((x, i) => `${X(x).toFixed(1)},${Y(ys[i]!).toFixed(1)}`).join(' ');
  const base = top + h + 8;
  return (
    <Svg width={width} height={base + 22}>
      {points.map((p, i) => (
        <Line key={i} x1={X(p.x)} y1={top} x2={X(p.x)} y2={base} stroke={c.text} strokeOpacity={0.22} strokeWidth={1} />
      ))}
      <Line x1={left} y1={base} x2={right} y2={base} stroke={c.text} strokeWidth={1} />
      <Polyline points={path(poly)} fill="none" stroke={c.secondary} strokeWidth={1.8} strokeDasharray="6 4" />
      <Polyline points={path(spline)} fill="none" stroke={c.accent} strokeWidth={2.8} />
      {points.map((p, i) => (
        <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={4.5} fill={c.card} stroke={c.text} strokeWidth={2} />
      ))}
      <G>
        <Circle cx={X(at)} cy={Y(r.value)} r={6} fill={c.warning} stroke={c.card} strokeWidth={1.5} />
        <SvgText x={left} y={base + 16} fontSize={11} fill={c.text}>
          {`x = ${showSpline(lo)}`}
        </SvgText>
        <SvgText x={right} y={base + 16} fontSize={11} textAnchor="end" fill={c.text}>
          {`x = ${showSpline(hi)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function SplineLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSpline(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SplineResult>(() => solveSpline(parseSpline(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSpline(parsed.values));
  const r = last;

  return (
    <Screen title="Cubic spline interpolation" subtitle="Join points with a smooth curve that does not wiggle." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.points === x.points && f.ends === x.ends && f.at === x.at} onPress={() => setF(x)} testID={`spl-example-${i}`} />
              ))}
            </Row>
            <Input label="Points, one x y pair on each line" value={f.points} onChangeText={(points) => setF({ ...f, points })} multiline autoCapitalize="none" autoCorrect={false} testID="spl-points" />
            <T variant="smallStrong">Ends of the curve</T>
            <Row wrap gap={space.xs}>
              <Chip label="Natural (no bending)" selected={f.ends === 'natural'} onPress={() => setF({ ...f, ends: 'natural' })} testID="spl-natural" />
              <Chip label="Clamped (given slopes)" selected={f.ends === 'clamped'} onPress={() => setF({ ...f, ends: 'clamped' })} testID="spl-clamped" />
            </Row>
            {f.ends === 'clamped' ? (
              <>
                <Input label="Slope at the first point" value={f.left} onChangeText={(left) => setF({ ...f, left })} keyboardType="numbers-and-punctuation" testID="spl-left" />
                <Input label="Slope at the last point" value={f.right} onChangeText={(right) => setF({ ...f, right })} keyboardType="numbers-and-punctuation" testID="spl-right" />
              </>
            ) : null}
            <Input label="Read the curve at x =" value={f.at} onChangeText={(at) => setF({ ...f, at })} keyboardType="numbers-and-punctuation" testID="spl-at" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="spl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="spl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="spl-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The curve</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The cubic spline through ${r.input.points.length} points, with the single polynomial through the same points for comparison. At x = ${showSpline(r.input.at)} the spline is ${showSpline(r.value)} and the polynomial ${showSpline(r.polynomial)}.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Cubic spline" />
              <LegendItem color={c.secondary} mark="┅" label="One polynomial" />
              <LegendItem color={c.warning} mark="●" label="Your x" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Equations for the second derivatives</T>
            {r.equations.map((q, i) => (
              <T key={i} variant="small" style={{ fontFamily: 'monospace' }} testID="spl-equation">
                {q.text}
              </T>
            ))}
            <T variant="small">Each equation has at most three unknowns, so elimination down the list and substitution back up solves them.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The pieces</T>
            {r.pieces.map((p, i) => (
              <T key={i} variant={i === r.piece ? 'smallStrong' : 'small'} testID="spl-piece">
                {`${i + 1}. From ${showSpline(p.x0)} to ${showSpline(p.x1)}: S = ${splinePieceText(p)}${i === r.piece ? '  (your x is here)' : ''}`}
              </T>
            ))}
            <T variant="small">In every piece t is the distance from the piece’s left end.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'hᵢ₋₁Mᵢ₋₁ + 2(hᵢ₋₁ + hᵢ)Mᵢ + hᵢMᵢ₊₁\n  = 6[(yᵢ₊₁ − yᵢ)/hᵢ − (yᵢ − yᵢ₋₁)/hᵢ₋₁]'}
            </T>
            <T variant="small">M is the second derivative at a point and h the width of an interval. Value, slope and second derivative all match where two pieces meet; the third derivative may jump.</T>
            <T variant="small">A high-degree polynomial through many evenly spaced points can swing widely near the ends (Runge’s phenomenon). A spline keeps the degree at 3, so it stays close to the points.</T>
            <T variant="caption" tone="faint">
              Up to 8 points with increasing x. Natural and clamped ends only; not-a-knot and periodic ends are not covered. Numbers are rounded to 4 significant figures for display.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="spline" />
      </Stack>
    </Screen>
  );
}
