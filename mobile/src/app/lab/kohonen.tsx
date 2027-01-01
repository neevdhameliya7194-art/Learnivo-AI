import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseSom, solveSom, somPair, type SomPoint, type SomResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Along a curve', neurons: '4 4\n5 4\n4 5\n5 5\n6 5', points: '1 1\n2 4\n4 7\n7 8\n9 5\n9 2', rate: '0.5', decay: '0.9', radius: '2', rounds: '8' },
  { label: 'Winner only', neurons: '0 0\n10 0', points: '2 1\n8 2\n1 3\n9 1', rate: '0.6', decay: '0.5', radius: '0', rounds: '3' },
  { label: 'Unused neuron', neurons: '1 1\n5 9\n9 1', points: '1 2\n2 1\n8 1\n9 2', rate: '0.5', decay: '0.5', radius: '0', rounds: '4' },
  { label: 'Three groups', neurons: '5 5\n5.5 5\n6 5', points: '1 1\n2 1\n1 8\n2 9\n8 8\n9 9', rate: '0.5', decay: '0.8', radius: '1', rounds: '8' },
];

function Plane({ r, index, width }: { r: SomResult; index: number; width: number }) {
  const { c } = useTheme();
  const h = 300;
  const pad = 28;
  const all: SomPoint[] = [...r.input.points, ...r.input.neurons];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), 0.5);
  const spanY = Math.max(Math.max(...ys) - Math.min(...ys), 0.5);
  // The same scale in both directions, so that near looks near.
  const k = Math.min((width - 2 * pad) / span, (h - 2 * pad) / spanY);
  const X = (v: number) => width / 2 + (v - (Math.max(...xs) + Math.min(...xs)) / 2) * k;
  const Y = (v: number) => h / 2 - (v - (Math.max(...ys) + Math.min(...ys)) / 2) * k;
  const step = r.steps[index]!;
  return (
    <Svg width={width} height={h}>
      <Rect x={1} y={1} width={width - 2} height={h - 2} rx={8} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
      <Polyline points={step.after.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      {step.moved.map((i) => (
        <Line key={i} x1={X(step.before[i]![0])} y1={Y(step.before[i]![1])} x2={X(step.after[i]![0])} y2={Y(step.after[i]![1])} stroke={c.warning} strokeWidth={2} strokeDasharray="4,3" />
      ))}
      {r.input.points.map((p, i) => {
        const now = i === step.point;
        return (
          <G key={i}>
            <Rect x={X(p[0]) - 5} y={Y(p[1]) - 5} width={10} height={10} rx={2} fill={now ? c.warning : c.textMuted} />
            {now ? <Circle cx={X(p[0])} cy={Y(p[1])} r={14} fill="none" stroke={c.warning} strokeWidth={2.5} /> : null}
          </G>
        );
      })}
      {step.after.map((p, i) => {
        const win = i === step.winner;
        return (
          <G key={i}>
            <Circle cx={X(p[0])} cy={Y(p[1])} r={9} fill={win ? c.accent : c.secondary} fillOpacity={0.25} stroke={win ? c.accent : c.secondary} strokeWidth={win ? 4 : 2} />
            <SvgText x={X(p[0]) + 11} y={Y(p[1]) - 8} fontSize={13} fontWeight="700" fill={c.text}>
              {String(i + 1)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function KohonenLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSom(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveSom(parseSom(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveSom(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const field = (key: 'rate' | 'decay' | 'radius' | 'rounds', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} keyboardType="decimal-pad" testID={`ko-${key}`} />
    </View>
  );

  return (
    <Screen title="Self-organising map" subtitle="Neurons in a chain move to the data. Nobody tells them which group is which." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ko-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Input label="Neurons (x y)" value={f.neurons} onChangeText={(neurons) => setF({ ...f, neurons })} multiline autoCorrect={false} testID="ko-neurons" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Points (x y)" value={f.points} onChangeText={(points) => setF({ ...f, points })} multiline autoCorrect={false} testID="ko-points" />
              </View>
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('rate', 'Learning rate η')}
              {field('decay', 'η × … each round')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('radius', 'Radius at the start')}
              {field('rounds', 'Rounds')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ko-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ko-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Map after step ${s.index + 1}: ${step.after.map((p, i) => `N${i + 1} at ${somPair(p)}`).join(', ')}.`}
            >
              <Plane r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="1" label="neuron" />
              <LegendItem color={c.accent} mark="1" label="winner" />
              <LegendItem color={c.textMuted} mark="■" label="point" />
              <LegendItem color={c.warning} mark="■" label="point of this step, and the way moved" />
            </Row>
            <StepControls s={s} note={step.note} />
            <T variant="small" tone="muted" testID="ko-dist">
              {`Squared distances: ${step.dist2.map((d, i) => `N${i + 1} ${Number(d.toPrecision(4))}`).join(', ')}. Radius in this round: ${step.radius}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who has which points at the end?</T>
            <MonoTable
              label="Final place and points of every neuron"
              header={['', 'place', 'points']}
              rows={r.final.map((p, i) => [`N${i + 1}`, somPair(p), r.map.flatMap((m, k) => (m === i ? [`P${k + 1}`] : [])).join(' ') || 'none'])}
              testID="ko-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'winner = nearest neuron\nw ← w + η·(x − w)   winner, neighbours'}
            </T>
            <T variant="small">Neighbours in the chain move together. So neurons with close numbers end up close to each other, and similar data goes to similar places on the map.</T>
            <T variant="small">Start with a wide radius and a large η to put the map in order. Then make both small to fit the details.</T>
            <T variant="small">With radius 0 only the winner learns. Then a neuron that starts far away may never win: a dead unit.</T>
            <T variant="small">No labels are used, so this is unsupervised learning. k-means is similar, but its centres have no neighbours.</T>
            <T variant="caption" tone="faint">
              Real maps are mostly two-dimensional grids with many neurons, random starting weights and data of many dimensions. Here all neurons within the radius move by the same share; often a bell curve is used, so that far neighbours move less. A tie goes to the neuron with the smaller number.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kohonen" />
      </Stack>
    </Screen>
  );
}
