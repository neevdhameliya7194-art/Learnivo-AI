import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { evalExact, parseExact, showExact, solveExact, type ExactResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Exact', m: '2xy + 3', n: 'x^2 + 4y', x0: '1', y0: '1' },
  { label: 'Circles', m: 'x', n: 'y', x0: '2', y0: '1' },
  { label: 'Factor x', m: '3xy + y^2', n: 'x^2 + xy', x0: '1', y0: '1' },
  { label: 'With a logarithm', m: 'x + y', n: '-x', x0: '1', y0: '1' },
  { label: 'Factor in x and y', m: 'y^2 + 2x^2y', n: '2x^3 - xy', x0: '1', y0: '1' },
  { label: 'No such factor', m: 'y + 1', n: 'x^2 + y', x0: '1', y0: '1' },
];

/** Pieces of the curve F = level inside the window, by marching squares. */
function contour(r: ExactResult, level: number, half: number, X: (v: number) => number, Y: (v: number) => number): string {
  const n = 64;
  const at = (i: number) => -half + (2 * half * (i + 0.013)) / n;
  const grid = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => evalExact(r.F, at(i), at(j)) - level));
  let d = '';
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const corners = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ].map(([a, b]) => ({ x: at(a!), y: at(b!), v: grid[a!]![b!]! }));
      if (corners.some((k) => !Number.isFinite(k.v))) continue;
      // A curve does not cross a line where F is not defined.
      if (r.F.some((t) => t.px < 0 || t.log === 'x') && corners[0]!.x < 0 && corners[1]!.x > 0) continue;
      if (r.F.some((t) => t.py < 0 || t.log === 'y') && corners[0]!.y < 0 && corners[2]!.y > 0) continue;
      const cuts: string[] = [];
      corners.forEach((p, k) => {
        const q = corners[(k + 1) % 4]!;
        if (p.v < 0 !== q.v < 0) {
          const t = p.v / (p.v - q.v);
          cuts.push(`${X(p.x + t * (q.x - p.x)).toFixed(1)},${Y(p.y + t * (q.y - p.y)).toFixed(1)}`);
        }
      });
      for (let k = 0; k + 1 < cuts.length; k += 2) d += `M${cuts[k]}L${cuts[k + 1]}`;
    }
  }
  return d;
}

/** Short lines with the slope −M/N, and the solution curve through the point. */
function Curves({ r, width }: { r: ExactResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 340);
  const left = (width - size) / 2;
  const { x0, y0 } = r.input;
  const half = Math.max(3, Math.ceil(1.5 * Math.max(Math.abs(x0), Math.abs(y0))));
  const X = (v: number) => left + ((v + half) / (2 * half)) * size;
  const Y = (v: number) => ((half - v) / (2 * half)) * size;
  const n = 13;
  const dash = (size / n) * 0.32;
  const path = r.C === null ? '' : contour(r, r.C, half, X, Y);
  return (
    <Svg width={width} height={size + 4}>
      <Defs>
        <ClipPath id="exact-window">
          <Rect x={left} y={0} width={size} height={size} />
        </ClipPath>
      </Defs>
      <Rect x={left} y={0} width={size} height={size} fill={c.card} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={Y(0)} x2={left + size} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
      <Line x1={X(0)} y1={0} x2={X(0)} y2={size} stroke={c.textMuted} strokeWidth={1.2} />
      <G clipPath="url(#exact-window)">
        {Array.from({ length: n * n }, (_, k) => {
          const x = -half + ((Math.floor(k / n) + 0.5) * 2 * half) / n;
          const y = -half + (((k % n) + 0.5) * 2 * half) / n;
          const [m, nn] = [evalExact(r.input.M, x, y), evalExact(r.input.N, x, y)];
          const len = Math.hypot(m, nn);
          if (len < 1e-9) return null;
          const [ux, uy] = [(nn / len) * dash, (-m / len) * dash];
          return <Line key={k} x1={X(x) - ux} y1={Y(y) + uy} x2={X(x) + ux} y2={Y(y) - uy} stroke={c.secondary} strokeWidth={1.4} />;
        })}
        {path ? <Path d={path} stroke={c.accent} strokeWidth={3} fill="none" /> : null}
        <Circle cx={X(x0)} cy={Y(y0)} r={6} fill={c.warning} stroke={c.text} strokeWidth={1.5} />
      </G>
      <Rect x={left + size - 46} y={Y(0) - 20} width={44} height={18} rx={4} fill={c.card} />
      <SvgText x={left + size - 6} y={Y(0) - 6} fontSize={12} textAnchor="end" fill={c.text}>
        {`x = ${half}`}
      </SvgText>
      <Rect x={X(0) + 3} y={2} width={44} height={18} rx={4} fill={c.card} />
      <SvgText x={X(0) + 6} y={14} fontSize={12} fill={c.text}>
        {`y = ${half}`}
      </SvgText>
    </Svg>
  );
}

export default function ExactOdeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseExact(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ExactResult>(() => solveExact(parseExact(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveExact(parsed.values));
  const r = last;
  const picture = useMemo(() => <Curves r={r} width={width} />, [r, width]);

  return (
    <Screen title="Exact differential equations" subtitle="Is M dx + N dy the full change of some function F(x, y)? Then F = C solves it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ex-example-${i}`} />
              ))}
            </Row>
            <Input label="M, the part with dx" value={f.m} onChangeText={(m) => setF({ ...f, m })} autoCorrect={false} autoCapitalize="none" testID="ex-m" />
            <Input label="N, the part with dy" value={f.n} onChangeText={(n) => setF({ ...f, n })} autoCorrect={false} autoCapitalize="none" testID="ex-n" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Through x =" value={f.x0} onChangeText={(x0) => setF({ ...f, x0 })} keyboardType="numbers-and-punctuation" testID="ex-x0" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="and y =" value={f.y0} onChangeText={(y0) => setF({ ...f, y0 })} keyboardType="numbers-and-punctuation" testID="ex-y0" />
              </View>
            </Row>
            <T variant="caption" tone="faint">
              The equation is M dx + N dy = 0. Write terms such as 3x^2y - 2y + 5.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ex-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ex-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Directions of the equation on a grid${r.C === null ? '' : `, and the solution curve through (${showExact(r.input.x0)}, ${showExact(r.input.y0)})${r.slope === null ? '' : `, where its slope is ${showExact(r.slope)}`}`}.`}
            >
              {picture}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="╱" label="slope −M/N" />
              {r.C === null ? null : <LegendItem color={c.accent} mark="∿" label="F(x, y) = C" />}
              <LegendItem color={c.warning} mark="●" label="starting point" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ex-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'exact when ∂M/∂y = ∂N/∂x\nF = ∫M dx + ∫(terms of N without x) dy'}
            </T>
            <T variant="small">The test works because ∂²F/∂y∂x and ∂²F/∂x∂y are the same. If it fails, multiplying by an integrating factor may repair it. The curves stay the same, only the way of writing them changes.</T>
            <T variant="small">If (∂M/∂y − ∂N/∂x) ÷ N has only x in it, a factor in x alone works. If (∂N/∂x − ∂M/∂y) ÷ M has only y in it, a factor in y alone works.</T>
            <T variant="caption" tone="faint">
              M and N are polynomials here, and the factors tried are x^a·y^b. Exponential factors such as e^(2x) are not tried, so “no such factor” does not mean the equation cannot be solved. A factor with a negative or fractional power is not defined on the axes, and a solution lying on an axis can be lost.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="exactode" />
      </Stack>
    </Screen>
  );
}
