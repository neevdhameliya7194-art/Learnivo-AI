import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { evalExact, parseGreens, showExact, solveGreens, type GreensResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Area by going round', p: '-y', q: 'x', path: '0,0 3,0 3,2 0,2', closed: true },
  { label: 'Triangle', p: 'x^2y', q: 'x', path: '0,0 1,0 1,2', closed: true },
  { label: 'Clockwise', p: 'y^2', q: '3xy', path: '0,0 0,2 2,2 2,0', closed: true },
  { label: 'Path does not matter', p: '2xy', q: 'x^2 + 3y^2', path: '0,0 -1,1 1,2 2,1', closed: false },
];

/** An arrow head at (x, y) that points along the direction (ux, uy). */
const head = (x: number, y: number, ux: number, uy: number, size: number) => `${x + ux * size},${y + uy * size} ${x - ux * size - uy * size},${y - uy * size + ux * size} ${x - ux * size + uy * size},${y - uy * size - ux * size}`;

/** The field as small arrows, the path with its pieces, and the region inside a closed path. */
function Plane({ r, step, width }: { r: GreensResult; step: number; width: number }) {
  const { c } = useTheme();
  const { points, P, Q, closed } = r.input;
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const height = 270;
  const k = Math.min((width - 84) / Math.max(1e-9, Math.max(...xs) - Math.min(...xs)), (height - 84) / Math.max(1e-9, Math.max(...ys) - Math.min(...ys)));
  const X = (x: number) => width / 2 + (x - cx) * k;
  const Y = (y: number) => height / 2 - (y - cy) * k;
  const [nx, ny] = [8, 6];
  const arrows = Array.from({ length: nx * ny }, (_, i) => {
    const [px, py] = [((i % nx) + 0.5) * (width / nx), (Math.floor(i / nx) + 0.5) * (height / ny)];
    const [x, y] = [cx + (px - width / 2) / k, cy - (py - height / 2) / k];
    const [u, v] = [evalExact(P, x, y), evalExact(Q, x, y)];
    return { px, py, u, v, size: Math.hypot(u, v) };
  });
  const most = Math.max(...arrows.map((a) => a.size), 1e-12);
  return (
    <Svg width={width} height={height}>
      {closed ? <Polygon points={points.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')} fill={c.secondary} fillOpacity={0.14} /> : null}
      {X(0) >= 0 && X(0) <= width ? <Line x1={X(0)} y1={0} x2={X(0)} y2={height} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 4" /> : null}
      {Y(0) >= 0 && Y(0) <= height ? <Line x1={0} y1={Y(0)} x2={width} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 4" /> : null}
      {arrows.map((a, i) => {
        if (a.size < 1e-9) return null;
        const [ux, uy] = [a.u / a.size, -a.v / a.size];
        const half = 5 + 10 * Math.sqrt(a.size / most);
        return (
          <G key={i} opacity={0.6}>
            <Line x1={a.px - ux * half} y1={a.py - uy * half} x2={a.px + ux * half} y2={a.py + uy * half} stroke={c.textMuted} strokeWidth={1.3} />
            <Polygon points={head(a.px + ux * half, a.py + uy * half, ux, uy, 3)} fill={c.textMuted} />
          </G>
        );
      })}
      {r.pieces.map((p, i) => {
        const [x1, y1, x2, y2] = [X(p.from[0]), Y(p.from[1]), X(p.to[0]), Y(p.to[1])];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const colour = i === step ? c.warning : i < step ? c.accent : c.secondary;
        return (
          <G key={i}>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={colour} strokeWidth={i === step ? 5 : 3} />
            <Polygon points={head((x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / len, (y2 - y1) / len, 7)} fill={colour} />
          </G>
        );
      })}
      {points.map((p, i) => (
        <G key={i}>
          <Circle cx={X(p[0])} cy={Y(p[1])} r={4} fill={c.text} />
          <SvgText x={Math.min(Math.max(X(p[0]), 24), width - 24)} y={Y(p[1]) + (p[1] >= cy ? -12 : 22)} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`${showExact(p[0])}, ${showExact(p[1])}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function GreensLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseGreens(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GreensResult>(() => solveGreens(parseGreens(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGreens(parsed.values));
  const r = last;
  const s = useStepper(r.pieces.length, JSON.stringify(r.input));
  const now = r.pieces[s.index]!;

  return (
    <Screen title="Line integrals" subtitle="Add up a field along a path, and check it with Green’s theorem." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ge-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="P (goes with dx)" value={f.p} onChangeText={(p) => setF({ ...f, p })} autoCorrect={false} autoCapitalize="none" testID="ge-p" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Q (goes with dy)" value={f.q} onChangeText={(q) => setF({ ...f, q })} autoCorrect={false} autoCapitalize="none" testID="ge-q" />
              </View>
            </Row>
            <Input label="Corners of the path, in order" value={f.path} onChangeText={(path) => setF({ ...f, path })} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ge-path" />
            <Row wrap gap={space.xs}>
              <Chip label="Closed path" selected={f.closed} onPress={() => setF({ ...f, closed: true })} testID="ge-closed" />
              <Chip label="Open path" selected={!f.closed} onPress={() => setF({ ...f, closed: false })} testID="ge-open" />
            </Row>
            <T variant="caption" tone="faint">
              P and Q are sums of terms such as 3x^2y - 2y + 5. A closed path returns to its first corner by itself.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ge-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ge-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A ${r.input.closed ? 'closed' : 'open'} path through ${r.input.points.map((p) => `(${showExact(p[0])}, ${showExact(p[1])})`).join(', ')}. ${now.note}`}
            >
              <Plane r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="→" label="this piece" />
              <LegendItem color={c.accent} mark="→" label="already added" />
              <LegendItem color={c.secondary} mark="→" label="still to come" />
              <LegendItem color={c.textMuted} mark="→" label="the field (P, Q)" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ge-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'∮ P dx + Q dy = ∬ (∂Q/∂x − ∂P/∂y) dA\npath anticlockwise, region on its left'}
            </T>
            <T variant="small">A line integral adds up how much the field points along the path. If the field is a force, it is the work done.</T>
            <T variant="small">Going the other way changes the sign. Walk round the region with it on your left, and Green’s theorem holds as written.</T>
            <T variant="small">If ∂Q/∂x = ∂P/∂y everywhere, only the two ends matter, and every closed path gives 0.</T>
            <T variant="small">With P = −y and Q = x the integral is twice the area inside. Some land-measuring tools work this way.</T>
            <T variant="caption" tone="faint">
              Polynomials for P and Q, and paths of up to 8 straight pieces that do not cross themselves. Curved paths, regions with holes and fields that are not defined at some point are not covered; for those, Green’s theorem needs extra care.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="greens" />
      </Stack>
    </Screen>
  );
}
