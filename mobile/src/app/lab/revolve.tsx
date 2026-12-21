import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseRevolve, showRevolvePoly, sig4, solveRevolve, type RevolveAxis, type RevolveResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; poly: string; a: string; b: string; axis: RevolveAxis }[] = [
  { label: 'Cone: f = x', poly: 'x', a: '0', b: '1', axis: 'x' },
  { label: 'Shells: x² about y', poly: 'x^2', a: '0', b: '2', axis: 'y' },
  { label: 'Cylinder: f = 2', poly: '2', a: '0', b: '3', axis: 'x' },
  { label: 'Arch: 4x − x²', poly: '4x − x^2', a: '0', b: '4', axis: 'x' },
  { label: 'Crosses the axis', poly: 'x^2 − 1', a: '0', b: '2', axis: 'x' },
];

/**
 * The region and its mirror image across the axis of revolution, with a few of the circles that
 * points of the curve trace: discs standing on the x-axis, or rings round the y-axis.
 */
function Graph({ r, width }: { r: RevolveResult; width: number }) {
  const { c } = useTheme();
  const height = 240;
  const pad = { l: 34, r: 12, t: 14, b: 24 };
  const { a, b, axis, coeffs } = r.input;
  const { xs, ys, ymax } = r.plot;
  const f = (x: number) => coeffs.reduce((s, k, i) => s + k * x ** i, 0);
  const xlo = axis === 'x' ? a - 0.08 * (b - a) : -b * 1.1;
  const xhi = axis === 'x' ? b + 0.08 * (b - a) : b * 1.1;
  const ylo = axis === 'x' ? -ymax * 1.1 : Math.min(0, ...ys) - 0.1 * ymax;
  const yhi = axis === 'x' ? ymax * 1.1 : Math.max(0, ...ys) + 0.1 * ymax;
  const px = (v: number) => pad.l + ((v - xlo) / (xhi - xlo)) * (width - pad.l - pad.r);
  const py = (v: number) => pad.t + ((yhi - v) / (yhi - ylo)) * (height - pad.t - pad.b);
  const path = (sx: number, sy: number) => xs.map((x, i) => `${i ? 'L' : 'M'}${px(sx * x).toFixed(1)},${py(sy * ys[i]!).toFixed(1)}`).join(' ');
  const region = (sx: number, sy: number) => `${path(sx, sy)} L${px(sx * b).toFixed(1)},${py(0).toFixed(1)} L${px(sx * a).toFixed(1)},${py(0).toFixed(1)} Z`;
  const samples = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => a + t * (b - a));
  return (
    <Svg width={width} height={height}>
      <G>
        <Path d={region(1, 1)} fill={c.accent} fillOpacity={0.22} />
        <Path d={axis === 'x' ? region(1, -1) : region(-1, 1)} fill={c.secondary} fillOpacity={0.12} />
        <Line x1={pad.l} y1={py(0)} x2={width - pad.r} y2={py(0)} stroke={c.text} strokeOpacity={axis === 'x' ? 0.8 : 0.35} strokeWidth={axis === 'x' ? 2 : 1} />
        {axis === 'y' ? <Line x1={px(0)} y1={pad.t} x2={px(0)} y2={height - pad.b} stroke={c.text} strokeOpacity={0.8} strokeWidth={2} /> : null}
        {samples.map((x) => {
          const y = f(x);
          return axis === 'x' ? (
            <Ellipse key={x} cx={px(x)} cy={py(0)} rx={5} ry={Math.abs(py(y) - py(0))} stroke={c.warning} strokeWidth={1.5} fill="none" />
          ) : (
            <Ellipse key={x} cx={px(0)} cy={py(y)} rx={Math.abs(px(x) - px(0))} ry={5} stroke={c.warning} strokeWidth={1.5} fill="none" />
          );
        })}
        <Path d={path(1, 1)} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Path d={axis === 'x' ? path(1, -1) : path(-1, 1)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" fill="none" />
        <SvgText x={px(a)} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
          {`a = ${sig4(a)}`}
        </SvgText>
        <SvgText x={px(b)} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
          {`b = ${sig4(b)}`}
        </SvgText>
        <SvgText x={pad.l - 4} y={py(yhi) + 8} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(yhi)}
        </SvgText>
        <SvgText x={pad.l - 4} y={py(ylo)} fontSize={9} fill={c.text} textAnchor="end">
          {sig4(ylo)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RevolveLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [poly, setPoly] = useState(e0.poly);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [axis, setAxis] = useState<RevolveAxis>(e0.axis);
  const [width, setWidth] = useState(320);
  const parsed = parseRevolve(poly, a, b, axis);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RevolveResult>(() => solveRevolve(parseRevolve(e0.poly, e0.a, e0.b, e0.axis).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRevolve(parsed.values));
  const r = last;

  return (
    <Screen title="Solids of revolution" subtitle="Turn the region under a polynomial about the x-axis (discs) or the y-axis (shells): the volume, the curved surface and the arc length." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={poly === e.poly && a === e.a && b === e.b && axis === e.axis}
                  onPress={() => {
                    setPoly(e.poly);
                    setA(e.a);
                    setB(e.b);
                    setAxis(e.axis);
                  }}
                  testID={`sol-example-${i}`}
                />
              ))}
            </Row>
            <Input label="f(x), a polynomial up to x^4" value={poly} onChangeText={setPoly} autoCapitalize="none" autoCorrect={false} testID="sol-poly" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="a (start)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="sol-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="b (end)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="sol-b" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="About the x-axis (discs)" selected={axis === 'x'} onPress={() => setAxis('x')} testID="sol-axis-x" />
              <Chip label="About the y-axis (shells)" selected={axis === 'y'} onPress={() => setAxis('y')} testID="sol-axis-y" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sol-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sol-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="sol-area">
              {`Region: area ${sig4(r.area)}, centroid ${sig4(r.centroidDist)} from the ${r.input.axis}-axis.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The region and the solid it sweeps</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The region under f(x) = ${showRevolvePoly(r.input.coeffs)} from x = ${sig4(r.input.a)} to ${sig4(r.input.b)}, its mirror image across the ${r.input.axis}-axis, and circles traced by points of the curve as it turns about the ${r.input.axis}-axis.`}
            >
              <Graph r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="━" label={`${r.input.axis}-axis: turned about it`} />
              <LegendItem color={c.accent} mark="━" label="f(x) and the region" />
              <LegendItem color={c.secondary} mark="┅" label="Mirror image after half a turn" />
              <LegendItem color={c.warning} mark="○" label={r.input.axis === 'x' ? 'Discs (radius |f(x)|)' : 'Circles traced (radius x)'} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID={`sol-line-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Discs (about the x-axis): V = π ∫ y² dx. Shells (about the y-axis): V = 2π ∫ x y dx, radius x times height y times thickness dx.'}</T>
            <T variant="small">{'Pappus: the volume equals the area of the region times the distance its centroid travels, 2π d̄. A cone is π r² h/3 and a cylinder π r² h, which make good checks.'}</T>
            <T variant="small">{'Arc length uses √(1 + (dy/dx)²); the curved surface multiplies it by 2π times the distance from the axis.'}</T>
            <T variant="caption" tone="faint">
              {'Only the region between one polynomial and the x-axis is turned, so washers between two curves are not covered. Volumes and areas are exact; arc length and surface use Simpson’s rule and are correct to the digits shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="revolve" />
      </Stack>
    </Screen>
  );
}
