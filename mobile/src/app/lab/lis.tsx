import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseLis, showLis, solveLis, type LisResult, type LisStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook list', xs: '10 9 2 5 3 7 101 18' },
  { label: 'Longer list', xs: '0 8 4 12 2 10 6 14 1 9 5 13 3 11 7 15' },
  { label: 'Equal numbers', xs: '3 1 3 2 2 4 3 3 5' },
  { label: 'Falling', xs: '9 7 6 4 2' },
];

/** The numbers as points from left to right; the answer is joined at the end. */
function Points({ r, step, width }: { r: LisResult; step: LisStep; width: number }) {
  const { c } = useTheme();
  const { xs } = r.input;
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const x = (i: number) => 16 + (i / (xs.length - 1)) * (width - 32);
  const y = (v: number) => (hi === lo ? 70 : 112 - ((v - lo) / (hi - lo)) * 84);
  const done = step.i < 0 ? xs.length : step.i + 1;
  const link = step.i >= 0 ? r.back[step.i]! : -1;
  return (
    <Svg width={width} height={130}>
      {step.picked.length > 1 ? <Polyline points={step.picked.map((i) => `${x(i)},${y(xs[i]!)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} /> : null}
      {link >= 0 ? <Line x1={x(link)} y1={y(xs[link]!)} x2={x(step.i)} y2={y(xs[step.i]!)} stroke={c.secondary} strokeWidth={2} strokeDasharray="5,4" /> : null}
      {xs.map((v, i) => {
        const on = step.picked.includes(i);
        const now = i === step.i;
        return (
          <G key={i}>
            <Circle cx={x(i)} cy={y(v)} r={now || on ? 6 : 4} fill={now ? c.secondary : on ? c.accent : i < done ? c.textMuted : c.card} stroke={c.textMuted} strokeWidth={1} />
            <SvgText x={x(i)} y={y(v) - 10} fontSize={12} fontWeight={now || on ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {showLis(v)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** The piles; the newest number of each pile is its top and lies lowest on the picture. */
function Piles({ r, step, width }: { r: LisResult; step: LisStep; width: number }) {
  const { c } = useTheme();
  const { xs } = r.input;
  const count = r.steps.at(-1)!.piles.length;
  const deep = Math.max(...r.steps.at(-1)!.piles.map((p) => p.length));
  const w = Math.min(52, (width - 4) / count);
  const row = 26;
  return (
    <Svg width={width} height={22 + deep * row + 4}>
      {step.piles.map((p, k) => (
        <G key={k}>
          <SvgText x={2 + (k + 0.5) * w} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(k + 1)}
          </SvgText>
          {p.map((i, d) => {
            const now = i === step.i;
            const on = step.picked.includes(i);
            const top = d === p.length - 1;
            return (
              <G key={i}>
                <Rect x={3 + k * w} y={21 + d * row} width={w - 3} height={row - 2} rx={4} fill={on ? c.accent : now ? c.secondary : c.textMuted} fillOpacity={on || now ? 0.3 : top ? 0.2 : 0.06} stroke={on ? c.accent : now ? c.secondary : c.textMuted} strokeWidth={on || now ? 2.5 : 1} />
                <SvgText x={2 + (k + 0.5) * w} y={21 + d * row + 17} fontSize={w < 26 ? 11 : 14} fontWeight={top || on ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {showLis(xs[i]!)}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

export default function LisLab() {
  const { c } = useTheme();
  const [xs, setXs] = useState(EXAMPLES[0]!.xs);
  const [equal, setEqual] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseLis({ xs, equal });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<LisResult>(() => solveLis(parseLis({ xs: EXAMPLES[0]!.xs, equal: false }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveLis(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Longest increasing subsequence" subtitle="Cross out as few numbers as possible so that the rest go up." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={e.xs === xs} onPress={() => setXs(e.xs)} testID={`li-example-${i}`} />
              ))}
            </Row>
            <Input label="Numbers" value={xs} onChangeText={setXs} autoCorrect={false} testID="li-xs" />
            <Row wrap gap={space.xs}>
              <Chip label="Strictly rising" selected={!equal} onPress={() => setEqual(false)} testID="li-strict" />
              <Chip label="Equal allowed" selected={equal} onPress={() => setEqual(true)} testID="li-equal" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="li-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="li-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Piles from left to right, top last: ${step.piles.map((p) => p.map((i) => showLis(r.input.xs[i]!)).join(', ')).join('; ')}.`}
            >
              <Points r={r} step={step} width={width} />
              <Piles r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="placed now" />
              <LegendItem color={c.secondary} mark="- -" label="remembers" />
              <LegendItem color={c.accent} mark="●" label="the answer" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The simple table</T>
            <MonoTable label="Length of the longest subsequence that ends at each number" rows={[['number', ...r.input.xs.map(showLis)], ['length', ...r.len.map(String)]]} testID="li-table" />
            <T variant="small" testID="li-cost">
              {`The table compares all ${r.pairs} pairs. The piles needed ${r.looks} look${r.looks === 1 ? '' : 's'} at a pile top, because the tops are always sorted and binary search works.`}
            </T>
            <T variant="small">The length under a number is also the number of its pile.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'len[i] = 1 + max len[j]\n  for j < i and x[j] < x[i]'}
            </T>
            <T variant="small">Two numbers of one pile can never be in the same rising subsequence, so it has at most one number from each pile.</T>
            <T variant="small">Every number remembers a smaller one on the pile to its left, so a chain through all piles exists. Together: length = number of piles.</T>
            <T variant="small">Time: O(n²) for the table, O(n log n) for the piles.</T>
            <T variant="caption" tone="faint">
              The pile tops alone are not the answer: they can come from different places in the list. That is why the links are needed.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lis" />
      </Stack>
    </Screen>
  );
}
