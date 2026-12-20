import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtHull, parseHull, solveHull, type HullResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string }[] = [
  { label: 'Ten scattered points', text: '1,1 6,0 8,3 7,7 4,5 2,6 0,4 3,2 5,3 4,8' },
  { label: 'A right turn to pop', text: '0,0 4,1 3,3 5,4 1,5' },
  { label: 'Square with points on edges', text: '0,0 4,0 4,4 0,4 2,2 2,0 4,2' },
  { label: 'All on one line', text: '0,0 1,1 3,3 2,2' },
];

const SIZE = 300;
const PAD = 26;

/** The points, the stack after the current step as a chain, and the finished hull. */
function HullDiagram({ r, at, width }: { r: HullResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const xs = r.points.map((p) => p.x);
  const ys = r.points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 1e-9);
  const scale = (Math.min(w, SIZE) - 2 * PAD) / span;
  const h = (maxY - minY) * scale + 2 * PAD;
  const X = (x: number) => PAD + (x - minX) * scale;
  const Y = (y: number) => h - PAD - (y - minY) * scale;
  const step = r.steps[at]!;
  const done = at === r.steps.length - 1;
  const byId = (id: number) => r.points[id - 1]!;
  const chain = step.stack.map((id) => `${X(byId(id).x)},${Y(byId(id).y)}`).join(' ');
  const anchor = byId(r.anchor);
  const onStack = new Set(step.stack);
  return (
    <Svg width={w} height={h}>
      {done && !r.collinear ? <Polygon points={chain} fill={c.accent} fillOpacity={0.18} stroke={c.accent} strokeWidth={2} /> : <Polyline points={chain} fill="none" stroke={c.accent} strokeWidth={2} />}
      {!done && step.point ? <Line x1={X(anchor.x)} y1={Y(anchor.y)} x2={X(byId(step.point).x)} y2={Y(byId(step.point).y)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="3 3" /> : null}
      {r.points.map((p) => {
        const popped = step.popped.includes(p.id);
        const current = p.id === step.point;
        const colour = popped ? c.danger : onStack.has(p.id) ? c.accent : c.secondary;
        return (
          <G key={p.id}>
            <Circle cx={X(p.x)} cy={Y(p.y)} r={current ? 7 : 5} fill={colour} fillOpacity={onStack.has(p.id) || popped ? 0.9 : 0.4} stroke={current ? c.text : colour} strokeWidth={current ? 2 : 1} />
            <SvgText x={X(p.x) + 8} y={Y(p.y) - 6} fontSize={11} fontWeight={p.id === r.anchor ? 'bold' : 'normal'} fill={c.text}>
              {`P${p.id}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ConvexHullLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseHull(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HullResult>(() => solveHull(parseHull(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.points)) setLast(solveHull(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.points));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Convex hull: Graham scan" subtitle="The smallest convex polygon round a set of points, found by sorting them by angle and keeping only left turns." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`hu-example-${k}`} />
              ))}
            </Row>
            <Input label="Points as x,y (3 to 30)" value={text} onChangeText={setText} autoCapitalize="none" testID="hu-points" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hu-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The scan, step by step</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.points.length} points; the stack after this step is ${step.stack.map((id) => `P${id}`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <HullDiagram r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="on the stack" />
              <LegendItem color={c.danger} mark="●" label="popped this step" />
              <LegendItem color={c.secondary} mark="●" label="not on the stack" />
            </Row>
            <StepControls s={s} note={step.note} />
            <T variant="small" testID="hu-stack">{`Stack (bottom to top): ${step.stack.map((id) => `P${id}`).join(', ')}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Hull vertices</T>
            <T variant="small" testID="hu-vertices">
              {r.hull.map((id) => `P${id}(${fmtHull(r.points[id - 1]!.x)}, ${fmtHull(r.points[id - 1]!.y)})`).join(' → ')}
            </T>
            <T variant="caption" tone="muted">{'Turn test: for A → B → C, cross = (B − A) × (C − A) = (Bx − Ax)(Cy − Ay) − (By − Ay)(Cx − Ax). Positive is a left (anticlockwise) turn; zero is a straight line; negative is a right turn.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Graham scan: anchor at the lowest point, sort the rest by polar angle about it, push the first two, then for each next point pop the stack top while it does not make a left turn, and push the point.'}</T>
            <T variant="small">{'Sorting costs O(n log n) and each point is pushed and popped at most once, so the scan is O(n log n). Jarvis march (gift wrapping) is O(n·h) for h hull vertices.'}</T>
            <T variant="small">{'Uses: collision checks, the farthest pair of points (rotating calipers), and the outline of a cluster or a robot’s reachable area.'}</T>
            <T variant="caption" tone="faint">{'Points in the middle of a hull edge are not counted as vertices, and of points at the same angle from the anchor only the farthest is scanned. Some versions keep edge points; the polygon is the same.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="hull" />
      </Stack>
    </Screen>
  );
}
