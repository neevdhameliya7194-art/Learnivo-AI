import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { betaPriorDensity, parseBetaPrior, solveBetaPrior, type BetaPriorResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Is the coin fair?', data: '7/10, 12/20, 31/50', a: '2', b: '2', level: '95', mark: '0.5' },
  { label: 'No opinion yet', data: '7/10', a: '1', b: '1', level: '95', mark: '0.5' },
  { label: 'Strong belief', data: '7/10', a: '50', b: '50', level: '95', mark: '0.5' },
  { label: 'Rare faults', data: '0/40, 1/60, 0/100', a: '1', b: '9', level: '90', mark: '0.02' },
];

const SPOTS = Array.from({ length: 401 }, (_, i) => 0.0005 + (i / 400) * 0.999);

/** The curve of p before and after the step, with the credible interval shaded. */
function Drawing({ r, step, width }: { r: BetaPriorResult; step: number; width: number }) {
  const { c } = useTheme();
  const now = r.frames[step]!;
  const was = step ? r.frames[step - 1]! : null;
  const [left, top, h] = [10, 10, 170];
  const w = width - 2 * left;
  // Curves that shoot up at an end are cut off, so the scale looks only at the middle part.
  const inner = SPOTS.filter((p) => p > 0.004 && p < 0.996);
  const tallest = Math.max(...inner.flatMap((p) => [betaPriorDensity(p, now.a, now.b), was ? betaPriorDensity(p, was.a, was.b) : 0]));
  const X = (p: number) => left + p * w;
  const Y = (d: number) => top + h * (1 - Math.min(1.04, d / (tallest * 1.05)));
  const curve = (a: number, b: number, from = 0, to = 1) =>
    [from, ...SPOTS.filter((p) => p > from && p < to), to]
      .filter((p) => p > 0 && p < 1)
      .map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)},${Y(betaPriorDensity(p, a, b)).toFixed(1)}`)
      .join('');
  return (
    <Svg width={width} height={top + h + 36}>
      <Path d={`${curve(now.a, now.b, now.low, now.high)}L${X(now.high)},${top + h}L${X(now.low)},${top + h}Z`} fill={c.accent} fillOpacity={0.2} />
      {was ? <Path d={curve(was.a, was.b)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" fill="none" /> : null}
      <Path d={curve(now.a, now.b)} stroke={c.accent} strokeWidth={3} fill="none" />
      <Line x1={left} y1={top + h} x2={left + w} y2={top + h} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={X(r.input.mark)} y1={top} x2={X(r.input.mark)} y2={top + h} stroke={c.warning} strokeWidth={2} />
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <SvgText key={p} x={X(p)} y={top + h + 16} fontSize={11} textAnchor={p === 0 ? 'start' : p === 1 ? 'end' : 'middle'} fill={c.text}>
          {p}
        </SvgText>
      ))}
      <SvgText x={left + w / 2} y={top + h + 31} fontSize={11} textAnchor="middle" fill={c.text}>
        possible values of p; the credible interval is shaded
      </SvgText>
    </Svg>
  );
}

export default function BetaPriorLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseBetaPrior(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BetaPriorResult>(() => solveBetaPrior(parseBetaPrior(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBetaPrior(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: 'a' | 'b' | 'level' | 'mark', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`bp-${key}`} />
    </View>
  );

  return (
    <Screen title="Bayesian updating: beta prior" subtitle="Start with a guess, add data, and see how sure you can be." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`bp-example-${i}`} />
              ))}
            </Row>
            <Input label="Results, as successes/trials" value={f.data} onChangeText={(data) => setF({ ...f, data })} autoCorrect={false} autoCapitalize="none" testID="bp-data" />
            <Row gap={space.sm}>
              {field('a', 'Prior a')}
              {field('b', 'Prior b')}
            </Row>
            <Row gap={space.sm}>
              {field('level', 'Credible level (%)')}
              {field('mark', 'Compare p with')}
            </Row>
            <T variant="caption" tone="faint">
              a and b work like successes and failures seen earlier. a = b = 1 means that every share is equally likely.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`How likely each value of p is after this step. The mean is ${now.mean.toFixed(3)} and the ${r.input.level}% credible interval runs from ${now.low.toFixed(3)} to ${now.high.toFixed(3)}. The chance that p is above ${r.input.mark} is ${(now.above * 100).toFixed(1)}%.`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="after this step" />
              <LegendItem color={c.secondary} mark="2" label="before this step" />
              <LegendItem color={c.warning} mark="│" label="your value" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="bp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Beta(a, b) + s of n → Beta(a + s, b + n − s)\nmean = (a + s) / (a + b + n)'}
            </T>
            <T variant="small">The order of the data does not matter, and neither does the size of the batches. Only the totals count.</T>
            <T variant="small">A strong prior needs much data to move. With enough data, different priors end up close together.</T>
            <T variant="small">A credible interval says: given the prior and the data, p lies in here with this probability. A confidence interval makes no such statement about p itself.</T>
            <T variant="caption" tone="faint">
              Every trial is a success or a failure, independent of the others, and p stays the same all the time. The interval leaves out equal chances at both ends; it is not always the shortest one.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="betaprior" />
      </Stack>
    </Screen>
  );
}
