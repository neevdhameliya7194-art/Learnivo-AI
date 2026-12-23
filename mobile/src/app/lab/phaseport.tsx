import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parsePhase, phaseAt, showPlate, solvePhase, type PhaseResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Saddle', a: '1', b: '1', c: '4', d: '1', x0: '-2.1', y0: '4.4' },
  { label: 'Spiral in', a: '-0.4', b: '-2', c: '2', d: '-0.4', x0: '4', y0: '0' },
  { label: 'Node', a: '-3', b: '1', c: '1', d: '-3', x0: '4', y0: '-1' },
  { label: 'Centre', a: '0', b: '1', c: '-4', d: '0', x0: '2', y0: '0' },
  { label: 'Spiral out', a: '0.3', b: '1', c: '-1', d: '0.3', x0: '0.5', y0: '0' },
];

const EDGE = 5;

/** Exact points of one path, forwards or backwards in time, until it leaves the picture. */
function trail(r: PhaseResult, x0: number, y0: number, direction: 1 | -1): string {
  const { a, b, c, d } = r.input;
  const size = Math.hypot(a, b, c, d);
  if (!size) return '';
  const dt = (direction * 0.06) / size;
  let out = `M${x0},${y0}`;
  for (let i = 1; i <= 500; i++) {
    const [x, y] = phaseAt(r.input, x0, y0, i * dt);
    if (Math.max(Math.abs(x), Math.abs(y)) > EDGE) break;
    out += ` ${x},${y}`;
  }
  return out;
}

/** Arrows, paths from a ring of starts, the straight-line paths and the chosen path. */
function Drawing({ r, width }: { r: PhaseResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 380);
  const left = (width - size) / 2;
  const X = (x: number) => left + ((x + EDGE) / (2 * EDGE)) * size;
  const Y = (y: number) => ((EDGE - y) / (2 * EDGE)) * size;
  const path = (t: string) =>
    t
      .slice(1)
      .split(' ')
      .filter(Boolean)
      .map((p, i) => {
        const [x, y] = p.split(',').map(Number) as [number, number];
        return `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`;
      })
      .join('');
  const spots = Array.from({ length: 11 }, (_, i) => i - 5).filter((v) => Math.abs(v) < 5);
  // Winding paths fill the picture quickly, so they need fewer starts.
  const starts = r.complex ? 3 : 12;
  const ring = Array.from({ length: starts }, (_, i) => [r.kind === 'centre' ? i + 1 : 3 * Math.cos((2 * Math.PI * i) / starts + 0.2), r.kind === 'centre' ? 0 : 3 * Math.sin((2 * Math.PI * i) / starts + 0.2)] as const);
  return (
    <Svg width={width} height={size + 4}>
      <Rect x={left + 1} y={1} width={size - 2} height={size - 2} fill={c.card} stroke={c.border} strokeWidth={1.5} />
      <Line x1={X(-EDGE)} y1={Y(0)} x2={X(EDGE)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
      <Line x1={X(0)} y1={Y(-EDGE)} x2={X(0)} y2={Y(EDGE)} stroke={c.textMuted} strokeWidth={1.2} />
      {spots.flatMap((x) =>
        spots.map((y) => {
          const [u, v] = [r.input.a * x + r.input.b * y, r.input.c * x + r.input.d * y];
          const n = Math.hypot(u, v);
          if (n < 1e-9) return null;
          const [p, q] = [u / n, -v / n];
          const [cx, cy] = [X(x), Y(y)];
          const [tx, ty] = [cx + 7 * p, cy + 7 * q];
          return (
            <G key={`${x},${y}`}>
              <Line x1={cx - 7 * p} y1={cy - 7 * q} x2={tx} y2={ty} stroke={c.textMuted} strokeWidth={1.1} />
              <Path d={`M${tx},${ty}L${tx - 5 * p - 3 * q},${ty - 5 * q + 3 * p}L${tx - 5 * p + 3 * q},${ty - 5 * q - 3 * p}Z`} fill={c.textMuted} />
            </G>
          );
        }),
      )}
      {ring.map(([x, y], i) => (
        <Path key={i} d={path(trail(r, x, y, 1)) + path(trail(r, x, y, -1))} stroke={c.secondary} strokeWidth={1.6} fill="none" />
      ))}
      {r.directions.map((v) => {
        const k = EDGE / Math.max(Math.abs(v.x), Math.abs(v.y));
        return <Line key={v.value} x1={X(-k * v.x)} y1={Y(-k * v.y)} x2={X(k * v.x)} y2={Y(k * v.y)} stroke={c.warning} strokeWidth={2} strokeDasharray="8 4" />;
      })}
      <Path d={path(trail(r, r.input.x0, r.input.y0, 1))} stroke={c.accent} strokeWidth={4} fill="none" />
      <Circle cx={X(r.input.x0)} cy={Y(r.input.y0)} r={6} fill={c.accent} stroke={c.text} strokeWidth={1.5} />
      <Circle cx={X(0)} cy={Y(0)} r={4} fill={c.text} />
      <SvgText x={X(EDGE) - 6} y={Y(0) - 5} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        x = 5
      </SvgText>
      <SvgText x={X(0) + 6} y={14} fontSize={12} fontWeight="700" fill={c.text}>
        y = 5
      </SvgText>
    </Svg>
  );
}

export default function PhasePortraitLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePhase(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PhaseResult>(() => solvePhase(parsePhase(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePhase(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`pp-${key}`} />
    </View>
  );

  return (
    <Screen title="Phase portrait of a linear system" subtitle="See where every starting point of two linked equations goes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`pp-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('a', 'a')}
              {field('b', 'b')}
              {field('c', 'c')}
              {field('d', 'd')}
            </Row>
            <Row gap={space.sm}>
              {field('x0', 'Start x')}
              {field('y0', 'Start y')}
            </Row>
            <T variant="caption" tone="faint">
              x′ = ax + by and y′ = cx + dy. The dash means the rate of change with time.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Arrows and paths for x from −5 to 5 and y from −5 to 5. ${r.answer} ${r.lines[3]} Your path starts at (${showPlate(r.input.x0)}, ${showPlate(r.input.y0)}).`}
            >
              <Drawing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="your path, from the dot" />
              <LegendItem color={c.secondary} mark="2" label="other paths" />
              <LegendItem color={c.warning} mark="3" label="straight-line paths" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'λ² − (a + d)λ + (ad − bc) = 0\nad − bc < 0: always a saddle'}
            </T>
            <T variant="small">The signs decide. Negative real parts pull paths in, positive ones push them out, and an imaginary part makes them turn.</T>
            <T variant="small">Two paths never cross, because the equations give each point one direction only.</T>
            <T variant="small">Near a rest point of a curved (nonlinear) system the picture looks like that of its linear part, as long as no eigenvalue has a real part of 0.</T>
            <T variant="caption" tone="faint">
              Constant numbers a, b, c and d, and nothing pushing from outside. Paths are drawn from the exact solution, cut off at the edge of the picture. The arrows show direction only, not speed.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="phaseport" />
      </Stack>
    </Screen>
  );
}
