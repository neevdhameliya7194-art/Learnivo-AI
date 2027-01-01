import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { bezierAt, parseBezier, showBz, showBzPoint, solveBezier, type BezierResult, type BzPoint } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cubic arch', points: '0,0; 1,3; 4,3; 5,0', t: '0.5' },
  { label: 'Quadratic', points: '0,0; 2,6; 8,2', t: '0.25' },
  { label: 'S-curve', points: '0,0; 5,0; 0,4; 5,4', t: '0.4' },
  { label: 'Loop', points: '0,0; 8,6; -3,6; 5,0', t: '0.3' },
  { label: 'Six points', points: '0,0; 1,4; 3,5; 5,-2; 7,1; 8,4', t: '0.6' },
];

/** The curve, its control points and the points of de Casteljau’s levels up to `level`. */
function Curve({ r, level, width }: { r: BezierResult; level: number; width: number }) {
  const { c } = useTheme();
  const height = 290;
  const pad = 34;
  const pts = r.input.points;
  const n = pts.length - 1;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // One scale for both directions, so that slopes look right.
  const scale = Math.min((width - 2 * pad) / Math.max(x1 - x0, 1e-9), (height - 2 * pad) / Math.max(y1 - y0, 1e-9));
  const x = (p: BzPoint) => width / 2 + (p.x - (x0 + x1) / 2) * scale;
  const y = (p: BzPoint) => height / 2 - (p.y - (y0 + y1) / 2) * scale;
  const path = (from: number, to: number) => Array.from({ length: 61 }, (_, i) => bezierAt(pts, from + ((to - from) * i) / 60)).map((p) => `${x(p)},${y(p)}`).join(' ');
  const done = level === n;
  return (
    <Svg width={width} height={height}>
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={8} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
      <Polyline points={path(0, r.input.t)} fill="none" stroke={c.accent} strokeWidth={4} />
      <Polyline points={path(r.input.t, 1)} fill="none" stroke={c.accent} strokeOpacity={0.45} strokeWidth={4} />
      {r.levels.slice(0, level + 1).map((row, k) => (
        <G key={k}>
          {row.slice(1).map((p, i) => (
            <Line key={i} x1={x(row[i]!)} y1={y(row[i]!)} x2={x(p)} y2={y(p)} stroke={k === 0 ? c.textMuted : c.secondary} strokeWidth={k === level - 1 ? 2.5 : 1.5} strokeDasharray={k === 0 ? '5,4' : undefined} />
          ))}
          {k > 0 ? row.map((p, i) => <Circle key={i} cx={x(p)} cy={y(p)} r={k === n ? 8 : 4.5} fill={k === level ? c.warning : c.secondary} stroke={k === n ? c.text : 'none'} strokeWidth={2} />) : null}
        </G>
      ))}
      {pts.map((p, i) => (
        <G key={i}>
          <Circle cx={x(p)} cy={y(p)} r={5} fill={c.text} />
          <SvgText x={x(p)} y={y(p) + (p.y >= (y0 + y1) / 2 ? -11 : 20)} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`P${i}`}
          </SvgText>
        </G>
      ))}
      {done ? (
        <SvgText x={width - 10} y={20} fontSize={13} fontWeight="700" textAnchor="end" fill={c.text}>
          {`B(${showBz(r.input.t)}) = ${showBzPoint(r.at)}`}
        </SvgText>
      ) : null}
    </Svg>
  );
}

export default function BezierLab() {
  const { c } = useTheme();
  const [points, setPoints] = useState(EXAMPLES[0]!.points);
  const [t, setT] = useState(EXAMPLES[0]!.t);
  const [width, setWidth] = useState(320);
  const parsed = parseBezier(points, t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveBezier(parseBezier(EXAMPLES[0]!.points, EXAMPLES[0]!.t).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveBezier(parsed.values));
  const s = useStepper(r.notes.length, JSON.stringify(r.input.points));
  const n = r.input.points.length - 1;
  const nudge = (d: number) => setT(String(Math.min(1, Math.max(0, Math.round((r.input.t + d) * 100) / 100))));

  return (
    <Screen title="Bézier curves" subtitle="Mix neighbouring points again and again until one is left. It lies on the curve." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && t === e.t}
                  onPress={() => {
                    setPoints(e.points);
                    setT(e.t);
                  }}
                  testID={`bz-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Control points as x,y with ; between them (2 to 6)" value={points} onChangeText={setPoints} autoCorrect={false} testID="bz-points" />
            <Input label="t, from 0 (start) to 1 (end)" value={t} onChangeText={setT} keyboardType="decimal-pad" testID="bz-t" />
            <Row wrap gap={space.xs}>
              <Chip label="t − 0.1" onPress={() => nudge(-0.1)} testID="bz-less" />
              <Chip label="t + 0.1" onPress={() => nudge(0.1)} testID="bz-more" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bz-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A Bézier curve from ${showBzPoint(r.input.points[0]!)} to ${showBzPoint(r.input.points[n]!)} with ${n + 1} control points. The point at t = ${showBz(r.input.t)} is ${showBzPoint(r.at)}.`}
            >
              <Curve r={r} level={s.index + 1} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="━" label="curve (strong up to t)" />
              <LegendItem color={c.warning} mark="●" label="this level" />
              <LegendItem color={c.secondary} mark="●" label="earlier levels" />
            </Row>
            <StepControls s={s} note={r.notes[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The same point from the weights</T>
            <MonoTable
              label="Weight of each control point"
              header={['', 'x', 'y', 'weight']}
              rows={r.input.points.map((p, i) => [`P${i}`, showBz(p.x), showBz(p.y), showBz(r.weights[i]!)])}
              testID="bz-weights"
            />
            <T variant="small">{`The weights add up to 1. B = sum of weight × point = ${showBzPoint(r.at)}.`}</T>
            <T variant="h3">Cut into two curves at t</T>
            <T variant="small" testID="bz-left">{`Before t: ${r.left.map(showBzPoint).join(', ')}`}</T>
            <T variant="small" testID="bz-right">{`After t: ${r.right.map(showBzPoint).join(', ')}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'new point = (1 − t)·left + t·right\nweight of Pi = C(n,i) tⁱ (1 − t)ⁿ⁻ⁱ\ncubic: B(½) = (P0 + 3P1 + 3P2 + P3)/8'}
            </T>
            <T variant="small">The curve starts at the first control point and ends at the last. It leaves along the first leg and arrives along the last leg. It does not pass through the points between, except in special cases.</T>
            <T variant="small">The curve never leaves the smallest convex shape round its control points. Programs use this to see quickly that two curves cannot meet.</T>
            <T variant="small">Fonts, drawing programs and CAD join many short curves of degree 2 or 3. A joint is smooth when the points on both sides lie on one line with it.</T>
            <T variant="caption" tone="faint">
              t is not a share of the length: equal steps of t give unequal steps along the curve. Weighted (rational) curves, which can draw exact circles, and B-splines are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bezier" />
      </Stack>
    </Screen>
  );
}
