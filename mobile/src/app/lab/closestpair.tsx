import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseClosest, showCp, solveClosest, type CpPoint, type CpStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Across the line', points: '1,2; 3,8; 5,5; 7,9; 8.6,4; 9.4,4.6; 11,1; 13,7; 15,3; 17,8' },
  { label: 'Inside one half', points: '2,3; 12,30; 40,50; 5,1; 12,10; 3,4' },
  { label: 'All on one vertical', points: '5,1; 5,4; 5,9; 5,15; 5,11; 5,22; 5,30' },
  { label: '16 points', points: '1,1; 2,9; 4,5; 5,12; 6,2; 7,8; 9,14; 10,4; 11,10; 12.4,6; 13.2,6.9; 14,1; 15,13; 17,4; 18,9; 19,15' },
];

/** The points in the plane, the dividing line, the strip and the pairs compared in this step. */
function Plane({ points, step, width }: { points: CpPoint[]; step: CpStep; width: number }) {
  const { c } = useTheme();
  const height = 300;
  const pad = 30;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // One scale for both directions, so that distances look right.
  const scale = Math.min((width - 2 * pad) / Math.max(x1 - x0, 1e-9), (height - 2 * pad) / Math.max(y1 - y0, 1e-9));
  const x = (v: number) => width / 2 + (v - (x0 + x1) / 2) * scale;
  const y = (v: number) => height / 2 - (v - (y0 + y1) / 2) * scale;
  const active = new Set(step.points.map((p) => p.name));
  const inStrip = new Set(step.strip.map((p) => p.name));
  const left = step.line === null ? 0 : Math.max(1, x(step.line - step.before!));
  const right = step.line === null ? 0 : Math.min(width - 1, x(step.line + step.before!));
  return (
    <Svg width={width} height={height}>
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={8} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
      {step.line !== null ? (
        <G>
          <Rect x={left} y={2} width={Math.max(2, right - left)} height={height - 4} fill={c.warning} fillOpacity={0.16} />
          <Line x1={x(step.line)} y1={2} x2={x(step.line)} y2={height - 2} stroke={c.warning} strokeWidth={2} strokeDasharray="6,4" />
        </G>
      ) : null}
      {step.compared.map((p) => (
        <Line key={`${p.a.name}${p.b.name}`} x1={x(p.a.x)} y1={y(p.a.y)} x2={x(p.b.x)} y2={y(p.b.y)} stroke={c.secondary} strokeWidth={1.8} strokeDasharray="4,4" />
      ))}
      <Line x1={x(step.best.a.x)} y1={y(step.best.a.y)} x2={x(step.best.b.x)} y2={y(step.best.b.y)} stroke={c.accent} strokeWidth={5} strokeLinecap="round" />
      {points.map((p) => (
        <G key={p.name}>
          <Circle cx={x(p.x)} cy={y(p.y)} r={active.has(p.name) ? 5 : 3} fill={inStrip.has(p.name) ? c.warning : active.has(p.name) ? c.text : c.textMuted} />
          <SvgText x={x(p.x)} y={y(p.y) - 9} fontSize={12} fontWeight={active.has(p.name) ? '700' : '400'} textAnchor="middle" fill={active.has(p.name) ? c.text : c.textMuted}>
            {p.name}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function ClosestPairLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.points);
  const [width, setWidth] = useState(320);
  const parsed = parseClosest(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveClosest(parseClosest(EXAMPLES[0]!.points).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveClosest(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Closest pair of points" subtitle="Halve the points, solve each half, then look only in a narrow strip along the line." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.points} onPress={() => setText(e.points)} testID={`cp-example-${i}`} />
              ))}
            </Row>
            <Input label="Points as x,y with ; between them (2 to 16)" value={text} onChangeText={setText} autoCorrect={false} testID="cp-points" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.length} points in the plane. This step looks at ${step.points.map((p) => p.name).join(', ')}. Closest so far in this part: ${step.best.a.name} and ${step.best.b.name}, ${showCp(step.best.d)} apart.`}
            >
              <Plane points={r.input} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="━" label="closest in this part" />
              <LegendItem color={c.secondary} mark="┄" label="compared now" />
              {step.line !== null ? <LegendItem color={c.warning} mark="d" label="strip: nearer than d to the line" /> : null}
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every part</T>
            <MonoTable
              label="Each part in the order it is solved"
              header={['#', 'From', 'To', 'Points', 'Distances', 'd']}
              rows={r.steps.map((x, i) => [String(i + 1), x.points[0]!.name, x.points.at(-1)!.name, `${x.points.length}${x.kind === 'strip' ? ' (join)' : ''}`, String(x.compared.length), showCp(x.best.d)])}
              testID="cp-table"
            />
            <T variant="caption" tone="faint">
              From and To are the leftmost and the rightmost point of the part.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'d = min(d left, d right)\nstrip: |x − line| < d, sorted by y\nT(n) = 2T(n/2) + O(n) = O(n log n)'}
            </T>
            <T variant="small">A better pair across the line must have both points nearer than d to it. All other points can be ignored in the join.</T>
            <T variant="small">Two points in the same half are at least d apart, so only a few points fit near each other in the strip. Each one is compared with at most 7 that follow it by y, however many points there are.</T>
            <T variant="small">Comparing every pair needs n(n − 1)/2 distances. For 16 points the gain is small. A million points have about 500 billion pairs, while n log₂ n is only about 20 million.</T>
            <T variant="caption" tone="faint">
              O(n log n) needs the order by y to be kept while merging. This page sorts each strip again, which gives the same steps but O(n log² n) time. If several pairs are equally close, one of them is shown. Points in a plane only.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="closestpair" />
      </Stack>
    </Screen>
  );
}
