import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { fmtShare, parseSimpson, SIMPSON_EXAMPLES, solveSimpson, type SimpsonResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Each group is an arrow (tries across, successes up). The slope is the success rate. */
function Arrows({ r, width }: { r: SimpsonResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const [L, H, B, top] = [40, 230, 34, 16];
  const { a, b } = r.total;
  const maxN = Math.max(a.n, b.n);
  const maxW = Math.max(a.won, b.won, 1);
  const X = (v: number) => L + (v / maxN) * (w - L - 26);
  const Y = (v: number) => top + (1 - v / maxW) * (H - top);
  const trail = (k: 'a' | 'b') => {
    let [n, won] = [0, 0];
    return r.input.groups.map((g) => {
      const from = { n, won };
      n += g[k].n;
      won += g[k].won;
      return { from, to: { n, won } };
    });
  };
  const sides = [
    { k: 'a' as const, name: 'A', tone: c.accent, end: a, dy: -8 },
    { k: 'b' as const, name: 'B', tone: c.secondary, end: b, dy: 16 },
  ];
  return (
    <Svg width={w} height={H + B}>
      <G>
        <Line x1={L} x2={w - 6} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={L} y1={top - 6} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        {sides.map((s) => (
          <G key={s.k}>
            <Line x1={X(0)} y1={Y(0)} x2={X(s.end.n)} y2={Y(s.end.won)} stroke={s.tone} strokeWidth={1.6} strokeDasharray="3 5" />
            {trail(s.k).map((t, i) => (
              <G key={i}>
                <Line x1={X(t.from.n)} y1={Y(t.from.won)} x2={X(t.to.n)} y2={Y(t.to.won)} stroke={s.tone} strokeWidth={3} />
                <Circle cx={X(t.to.n)} cy={Y(t.to.won)} r={4.5} fill={s.tone} stroke={c.card} strokeWidth={1.5} />
              </G>
            ))}
            <SvgText x={X(s.end.n) + 8} y={Y(s.end.won) + (s.end.won >= (s.k === 'a' ? b : a).won ? 0 : 10)} fontSize={13} fontWeight="700" fill={c.text}>
              {s.name}
            </SvgText>
          </G>
        ))}
        <SvgText x={X(maxN)} y={Y(0) + 15} fontSize={11} textAnchor="middle" fill={c.textMuted}>
          {String(maxN)}
        </SvgText>
        <SvgText x={L - 5} y={Y(maxW) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
          {String(maxW)}
        </SvgText>
        <SvgText x={(L + w) / 2} y={Y(0) + 28} fontSize={12} textAnchor="middle" fill={c.text}>
          Tries
        </SvgText>
        <SvgText x={L + 6} y={top + 4} fontSize={12} fill={c.text}>
          Successes
        </SvgText>
      </G>
    </Svg>
  );
}

const START: string = SIMPSON_EXAMPLES[0].text;
const solve = (text: string) => {
  const v = parseSimpson(text);
  return v.values ? { r: solveSimpson(v.values) } : { error: v.error };
};

export default function SimpsonLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const [width, setWidth] = useState(320);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SimpsonResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { a, b } = r.total;
  const mix = (k: 'a' | 'b') => r.input.groups.map((g) => `${fmtShare(g[k].n / r.total[k].n)} ${g.name}`).join(', ');

  return (
    <Screen title="Simpson’s paradox" subtitle="An option can win in every group and still lose when the groups are added together." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SIMPSON_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`sp-example-${i}`} />
              ))}
            </Row>
            <Input label="One group on each line: successes/tries for A, then for B" value={text} onChangeText={setText} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 88 }} testID="sp-groups" />
            {now.error ? (
              <T variant="small" tone="danger" testID="sp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Success rates</T>
            <MonoTable
              label="Success rate of A and B in each group"
              header={['Group', 'A', 'B', 'Better']}
              rows={[...r.rows.map((x) => [x.name, fmtShare(x.rateA), fmtShare(x.rateB), x.better]), ['All together', fmtShare(r.total.rateA), fmtShare(r.total.rateB), r.total.better]]}
              testID="sp-table"
            />
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Arrows for each group added tip to tail. A ends at ${a.won} of ${a.n}, B at ${b.won} of ${b.n}.`} style={{ alignItems: 'center' }}>
              <Arrows r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="A, group by group" />
              <LegendItem color={c.secondary} mark="—" label="B, group by group" />
              <LegendItem color={c.textMuted} mark="···" label="overall rate" />
            </Row>
            <T variant="small">{'A steeper line means a higher success rate. The groups are drawn one after another, in the order you typed them.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">A fair comparison</T>
            <T variant="small" testID="sp-mix-a">{`A’s tries: ${mix('a')}.`}</T>
            <T variant="small" testID="sp-mix-b">{`B’s tries: ${mix('b')}.`}</T>
            <T variant="small" testID="sp-adjusted">{`If both had the same mix of groups as everyone together, A would succeed ${fmtShare(r.adjusted.a)} of the time and B ${fmtShare(r.adjusted.b)}.`}</T>
            <T variant="small" tone="muted" testID="sp-working">{`For A: ${r.rows.map((x) => `${fmtShare(x.weight)} × ${fmtShare(x.rateA)}`).join(' + ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An overall rate is a weighted average of the group rates. If A is tried mostly in the hard group and B mostly in the easy one, B can look better without being better.'}</T>
            <T variant="small">{'The hidden factor, here the group, is called a confounder. It affects both which option is chosen and how likely success is. If both options have the same mix of groups, the paradox cannot happen.'}</T>
            <T variant="small">{'Splitting is not always right. If the option itself changes which group someone ends up in, the overall rate may be the fair one. The numbers alone cannot tell you which.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: two options and 2 to 4 groups. The page compares the rates in the data and does not test whether the differences could be chance. The kidney-stone figures are from a 1986 study by Charig and others; the branches example is made up.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="simpsonpara" />
      </Stack>
    </Screen>
  );
}
