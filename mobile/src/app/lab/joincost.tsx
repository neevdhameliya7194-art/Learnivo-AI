import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseJoinCost, showJc, solveJoinCost, type JcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; nr: string; br: string; ns: string; bs: string; m: string; h: string };
const EXAMPLES: Ex[] = [
  { label: 'Only 3 buffers', nr: '5000', br: '100', ns: '10000', bs: '400', m: '3', h: '3' },
  { label: '25 buffers', nr: '5000', br: '100', ns: '10000', bs: '400', m: '25', h: '3' },
  { label: 'r fits in memory', nr: '5000', br: '100', ns: '10000', bs: '400', m: '120', h: '3' },
  { label: 'Few r tuples, use the index', nr: '20', br: '1', ns: '1000000', bs: '50000', m: '12', h: '4' },
];

/** One bar per algorithm on a logarithmic scale; the cheapest is filled. */
function CostBars({ r, width }: { r: JcResult; width: number }) {
  const { c } = useTheme();
  const rowH = 40;
  const labelH = 14;
  const max = Math.max(...r.rows.map((x) => x.cost));
  const min = Math.min(...r.rows.map((x) => x.cost));
  const lo = Math.log10(Math.max(1, min)) - 0.5;
  const hi = Math.log10(max) + 0.05;
  const w = (cost: number) => Math.max(6, ((Math.log10(cost) - lo) / (hi - lo)) * (width - 4));
  return (
    <Svg width={width} height={rowH * r.rows.length + 4}>
      {r.rows.map((row, i) => {
        const y = i * rowH + 2;
        const best = row.id === r.best;
        return (
          <G key={row.id}>
            <SvgText x={2} y={y + 11} fontSize={11} fontWeight={best ? '700' : '400'} fill={c.text}>
              {`${row.name}: ${showJc(row.cost)}`}
            </SvgText>
            <Rect x={2} y={y + labelH + 2} width={w(row.cost)} height={rowH - labelH - 10} rx={4} fill={best ? c.accent : c.secondary} fillOpacity={best ? 0.85 : 0.3} stroke={best ? c.accent : c.secondary} strokeWidth={1} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function JoinCostLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseJoinCost(v.nr, v.br, v.ns, v.bs, v.m, v.h);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JcResult>(() => solveJoinCost(parseJoinCost(e0.nr, e0.br, e0.ns, e0.bs, e0.m, e0.h).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJoinCost(parsed.values));
  const r = last;
  const field = (key: keyof Ex, label: string) => (
    <View style={{ flex: 1, minWidth: 130 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} autoCorrect={false} keyboardType="number-pad" testID={`jc-${key}`} />
    </View>
  );

  return (
    <Screen title="Join algorithms: cost" subtitle="How many disk blocks each way of joining r and s must read: nested-loop, block nested-loop, indexed, sort-merge and hash join." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`jc-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('nr', 'Tuples of r (n_r)')}
              {field('br', 'Blocks of r (b_r)')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('ns', 'Tuples of s (n_s)')}
              {field('bs', 'Blocks of s (b_s)')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('m', 'Buffer blocks M')}
              {field('h', 'Index height on s')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="jc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="jc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Block transfers, compared</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of block transfers on a logarithmic scale. ${r.rows.map((x) => `${x.name} ${showJc(x.cost)}`).join(', ')}.`}
            >
              <CostBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Cheapest" />
              <LegendItem color={c.secondary} mark="■" label="Others" />
            </Row>
            <T variant="caption" tone="faint">
              {'Bars use a logarithmic scale, so each step to the right is many times more transfers.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Block nested-loop reads the outer relation in chunks of M − 2 blocks, so put the smaller relation outside. Indexed nested-loop wins when the outer relation is small and the inner one has an index. Sort-merge and hash join read each relation only a few times, which is why databases prefer them for large equi-joins.'}</T>
            <T variant="small">{'Hash join needs about √b_s buffer blocks to avoid recursive partitioning; sort-merge pays extra merge passes when memory is small.'}</T>
            <T variant="caption" tone="faint">
              {'Counts block transfers only, as in the usual textbook formulas: seeks, writing the result, partially filled hash partitions and the fudge factor are left out. Indexed nested-loop assumes one matching tuple of s per tuple of r (a lookup costs h + 1 transfers). Sort-merge assumes neither relation is already sorted; hash join and sort-merge only work for equi-joins.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="joincost" />
      </Stack>
    </Screen>
  );
}
