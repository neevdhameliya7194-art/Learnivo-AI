import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { parseLogistic, showLogistic, sigmoid, solveLogistic, type LogisticResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Hours studied → passed', points: '0.5 0\n1 0\n1.5 0\n2 0\n2.5 1\n3 0\n3.5 1\n4 1\n4.5 1\n5 1', rate: '0.1', epochs: '1000' },
  { label: 'Cleanly split', points: '1 0\n2 0\n3 1\n4 1', rate: '1', epochs: '200' },
  { label: 'Learning rate too big', points: '0.5 0\n1 0\n1.5 0\n2 0\n2.5 1\n3 0\n3.5 1\n4 1\n4.5 1\n5 1', rate: '5', epochs: '50' },
];

/** Points at y = 0 or 1, the S-curve for the current weights, and the 0.5 boundary. */
function Plot({ r, w, b, width }: { r: LogisticResult; w: number; b: number; width: number }) {
  const { c } = useTheme();
  const h = 170;
  const xs = r.input.points.map((p) => p.x);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const padX = (hi - lo) * 0.15 || 1;
  const x0 = lo - padX;
  const x1 = hi + padX;
  const X = (v: number) => 14 + ((v - x0) / (x1 - x0)) * (width - 28);
  const Y = (p: number) => h - 14 - p * (h - 28);
  const curve = Array.from({ length: 121 }, (_, i) => {
    const v = x0 + ((x1 - x0) * i) / 120;
    return `${X(v).toFixed(1)},${Y(sigmoid(w * v + b)).toFixed(1)}`;
  }).join(' ');
  const boundary = w === 0 ? null : -b / w;
  return (
    <Svg width={width} height={h}>
      <Line x1={14} y1={Y(0.5)} x2={width - 14} y2={Y(0.5)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="3 4" />
      {boundary !== null && boundary > x0 && boundary < x1 ? <Line x1={X(boundary)} y1={8} x2={X(boundary)} y2={h - 8} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 3" /> : null}
      <Polyline points={curve} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      {r.input.points.map((p, i) => {
        const right = (sigmoid(w * p.x + b) >= 0.5 ? 1 : 0) === p.y;
        return <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={6} fill={p.y ? c.accent : c.card} stroke={right ? c.text : c.danger} strokeWidth={right ? 1.5 : 3} />;
      })}
    </Svg>
  );
}

export default function LogisticLab() {
  const [points, setPoints] = useState(EXAMPLES[0]!.points);
  const [rate, setRate] = useState(EXAMPLES[0]!.rate);
  const [epochs, setEpochs] = useState(EXAMPLES[0]!.epochs);
  const [width, setWidth] = useState(320);
  const { c } = useTheme();
  const parsed = parseLogistic(points, rate, epochs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LogisticResult>(() => solveLogistic(parseLogistic(EXAMPLES[0]!.points, '0.1', '1000').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLogistic(parsed.values));
  const r = last;
  const s = useStepper(r.history.length, JSON.stringify(r.input));
  const snap = r.history[s.index]!;
  const prev = s.index > 0 ? r.history[s.index - 1]! : null;
  const note = `Epoch ${snap.epoch}: w = ${showLogistic(snap.w)}, b = ${showLogistic(snap.b)}, loss ${showLogistic(snap.loss)}.${prev ? (snap.loss > prev.loss ? ' The loss went up: the learning rate is too big, so steps overshoot.' : ' The loss went down.') : ' Starting from w = b = 0, every point gets p = 0.5.'}`;

  return (
    <Screen title="Logistic regression" subtitle="Fit a yes-or-no classifier to one feature with gradient descent: the S-curve, the loss and the decision boundary." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && rate === e.rate && epochs === e.epochs}
                  onPress={() => {
                    setPoints(e.points);
                    setRate(e.rate);
                    setEpochs(e.epochs);
                  }}
                  testID={`lr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points, one per line: x then class 0 or 1" value={points} onChangeText={setPoints} multiline autoCorrect={false} style={{ minHeight: 110 }} testID="lr-points" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Learning rate" value={rate} onChangeText={setRate} keyboardType="decimal-pad" testID="lr-rate" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Epochs" value={epochs} onChangeText={setEpochs} keyboardType="number-pad" testID="lr-epochs" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Points of class 0 and 1 against x, with the S-shaped probability curve at epoch ${snap.epoch}.`}>
              <Plot r={r} w={snap.w} b={snap.b} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="p(class 1)" />
              <LegendItem color={c.secondary} mark="|" label="Boundary, p = 0.5" />
              <LegendItem color={c.danger} mark="○" label="Misclassified" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Reading the model</T>
            <T variant="small" testID="lr-odds">
              {`Each extra unit of x multiplies the odds of class 1 by e^w = ${showLogistic(Math.exp(r.w))}.`}
            </T>
            {r.separable ? (
              <T variant="small" tone="muted" testID="lr-separable">
                {'These classes can be split cleanly by one threshold, so the loss can keep shrinking towards 0 and w keeps growing the longer you train. Real projects add regularisation to stop this.'}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The model gives p = σ(w·x + b), where σ(z) = 1 ÷ (1 + e^(−z)) squashes any number into 0 to 1.'}</T>
            <T variant="small">{'Training lowers the cross-entropy loss. Its gradient is simply the average of (p − y)·x for w and (p − y) for b.'}</T>
            <T variant="caption" tone="faint">
              {'One feature, batch gradient descent from w = b = 0, threshold 0.5, no regularisation. Values to 4 significant figures. Several features and softmax are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="logistic" />
      </Stack>
    </Screen>
  );
}
