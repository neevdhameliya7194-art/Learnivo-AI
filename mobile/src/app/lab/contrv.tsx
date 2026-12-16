import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { contRvPoly, parseContRv, showContRv, solveContRv, type ContRvResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; poly: string; a: string; b: string; c: string; d: string };
const EXAMPLES: Ex[] = [
  { label: 'f(x) = 6x(1 − x) on [0, 1]', poly: '6x - 6x^2', a: '0', b: '1', c: '0.25', d: '0.75' },
  { label: 'f(x) = kx² on [0, 3]', poly: 'x^2', a: '0', b: '3', c: '1', d: '2' },
  { label: 'Uniform on [2, 6]', poly: '1', a: '2', b: '6', c: '3', d: '5' },
];

/** The density curve with the area P(c ≤ X ≤ d) shaded and the mean, median and mode marked. */
function Density({ r, width }: { r: ContRvResult; width: number }) {
  const { c } = useTheme();
  const { coeffs, a, b } = r.input;
  const h = 220;
  const pad = (b - a) * 0.08;
  const x0 = 36;
  const x1 = width - 10;
  const y0 = h - 30;
  const y1 = 14;
  const f = (x: number) => (x < a || x > b ? 0 : r.k * contRvPoly(coeffs, x));
  let top = 0;
  for (let i = 0; i <= 200; i++) top = Math.max(top, f(a + ((b - a) * i) / 200));
  top = top * 1.15 || 1;
  const X = (x: number) => x0 + ((x - (a - pad)) / (b - a + 2 * pad)) * (x1 - x0);
  const Y = (y: number) => y0 - (y / top) * (y0 - y1);
  const curve = (lo: number, hi: number) => Array.from({ length: 161 }, (_, i) => lo + ((hi - lo) * i) / 160).map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(f(x)).toFixed(1)}`);
  const lo = Math.max(a, r.input.c);
  const hi = Math.min(b, r.input.d);
  const shade = hi > lo ? `${curve(lo, hi).join(' ')} L${X(hi)},${y0} L${X(lo)},${y0} Z` : '';
  const full = `M${X(a - pad)},${y0} L${X(a)},${y0} L${X(a)},${Y(f(a))} ${curve(a, b).join(' ').replace(/^M/, 'L')} L${X(b)},${y0} L${X(b + pad)},${y0}`;
  const constant = coeffs.length === 1;
  const marker = (x: number, label: string, color: string, dy: number, dash?: string) => (
    <>
      <Line x1={X(x)} y1={y0} x2={X(x)} y2={Y(f(x))} stroke={color} strokeWidth={2} strokeDasharray={dash} />
      <SvgText x={X(x)} y={y1 + dy} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {label}
      </SvgText>
    </>
  );
  return (
    <Svg width={width} height={h}>
      <Line x1={x0} y1={y0} x2={x1} y2={y0} stroke={c.text} strokeWidth={1} />
      <Line x1={x0} y1={y0} x2={x0} y2={y1} stroke={c.text} strokeWidth={1} />
      {shade ? <Path d={shade} fill={c.accent} fillOpacity={0.3} /> : null}
      <Path d={full} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {marker(r.mean, `mean ${showContRv(r.mean)}`, c.secondary, 0)}
      {marker(r.median, `median ${showContRv(r.median)}`, c.warning, 13, '4 3')}
      {constant ? null : <Circle cx={X(r.mode)} cy={Y(f(r.mode))} r={4.5} fill={c.danger} />}
      <SvgText x={X(a)} y={y0 + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {showContRv(a)}
      </SvgText>
      <SvgText x={X(b)} y={y0 + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {showContRv(b)}
      </SvgText>
      <SvgText x={(x0 + x1) / 2} y={h - 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`shaded area P = ${showContRv(r.prob)}`}
      </SvgText>
      <SvgText x={x0 - 4} y={Y(top / 1.15) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        {showContRv(top / 1.15)}
      </SvgText>
    </Svg>
  );
}

export default function ContRvLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parse = (x: Ex) => parseContRv(x.poly, x.a, x.b, x.c, x.d);
  const parsed = parse(v);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ContRvResult>(() => solveContRv(parse(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveContRv(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 80 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Continuous random variables" subtitle="Turn a shape p(x) on [a, b] into a probability density f(x) = k·p(x), then read off the mean, variance, median, mode and the probability of an interval." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`cr-example-${i}`} />
              ))}
            </Row>
            <Input label="Shape p(x), polynomial up to x^4 (k is found for you)" value={v.poly} onChangeText={set('poly')} autoCapitalize="none" autoCorrect={false} testID="cr-poly" />
            <Row wrap gap={space.sm}>
              {field('From a', 'a', 'cr-a')}
              {field('To b', 'b', 'cr-b')}
              {field('P from c', 'c', 'cr-c')}
              {field('to d', 'd', 'cr-d')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="cr-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The density</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Density curve from ${showContRv(r.input.a)} to ${showContRv(r.input.b)}. Shaded area from ${showContRv(r.input.c)} to ${showContRv(r.input.d)} is ${showContRv(r.prob)}. Mean ${showContRv(r.mean)}, median ${showContRv(r.median)}.`}
            >
              <Density r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="f(x); shaded: P(c ≤ X ≤ d)" />
              <LegendItem color={c.secondary} mark="┃" label="Mean" />
              <LegendItem color={c.warning} mark="┆" label="Median" />
              <LegendItem color={c.danger} mark="●" label="Mode (highest point)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A density is never negative and its total area is 1, which fixes k. Probabilities are areas: P(c ≤ X ≤ d) = F(d) − F(c), and P(X = c) = 0 for a continuous variable.'}</T>
            <T variant="small">{'E[X] = ∫x·f(x) dx and Var(X) = E[X²] − (E[X])². The median m solves F(m) = 1/2; the mode is where f is highest. For a symmetric density the three coincide.'}</T>
            <T variant="caption" tone="faint">
              {'Polynomial shapes up to x⁴ on one finite interval; the median is found numerically by bisection and the mode on a fine grid.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="contrv" />
      </Stack>
    </Screen>
  );
}
