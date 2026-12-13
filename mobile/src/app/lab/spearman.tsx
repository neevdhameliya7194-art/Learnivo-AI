import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSpearman, sig4, solveSpearman, type SpearmanResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; x: string; y: string }[] = [
  { label: 'Two judges', x: '1, 6, 5, 10, 3, 2, 4, 9, 7, 8', y: '3, 5, 8, 4, 7, 10, 2, 1, 6, 9' },
  { label: 'Marks with ties', x: '68, 64, 75, 50, 64, 80, 75, 40, 55, 64', y: '62, 58, 68, 45, 81, 60, 68, 48, 50, 70' },
  { label: 'Opposite order', x: '12, 18, 25, 31, 40, 52', y: '95, 90, 71, 64, 50, 33' },
];

const PAD = 34;
const TOP = 16;
const RIGHT = 18;
const BOTTOM = 34;

/** Rank in the second list against rank in the first: points on the diagonal agree exactly; the vertical gap is d. */
function RankPlot({ r, width }: { r: SpearmanResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 360);
  const n = r.n;
  const inner = size - PAD - RIGHT;
  const t = (rank: number) => ((rank - 1) / Math.max(1, n - 1)) * inner;
  // Rank 1 at the top so that "best" sits up and left.
  const px = (rank: number) => PAD + t(rank);
  const py = (rank: number) => TOP + t(rank);
  const h = TOP + inner + BOTTOM;
  return (
    <Svg width={size} height={h}>
      <Rect x={PAD} y={TOP} width={inner} height={inner} fill="none" stroke={c.text} strokeOpacity={0.25} />
      <Line x1={px(1)} y1={py(1)} x2={px(n)} y2={py(n)} stroke={c.accent} strokeWidth={2} strokeDasharray="6 4" />
      {[1, n].map((k) => (
        <G key={k}>
          <SvgText x={px(k)} y={TOP + inner + 14} fontSize={10} textAnchor="middle" fill={c.text}>
            {String(k)}
          </SvgText>
          <SvgText x={PAD - 6} y={py(k) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {String(k)}
          </SvgText>
        </G>
      ))}
      <SvgText x={PAD + inner / 2} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        rank in first list
      </SvgText>
      <SvgText x={12} y={TOP + inner / 2} fontSize={10} textAnchor="middle" fill={c.text} rotation={-90} originX={12} originY={TOP + inner / 2}>
        rank in second
      </SvgText>
      {r.rx.map((rx, i) => {
        const ry = r.ry[i]!;
        return (
          <G key={i}>
            {rx !== ry ? <Line x1={px(rx)} y1={py(rx)} x2={px(rx)} y2={py(ry)} stroke={c.secondary} strokeWidth={2} strokeOpacity={0.8} /> : null}
            <Circle cx={px(rx)} cy={py(ry)} r={5} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.5} />
            <SvgText x={px(rx) + 7} y={py(ry) - 5} fontSize={9} fill={c.text}>
              {String(i + 1)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function SpearmanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [x, setX] = useState(e0.x);
  const [y, setY] = useState(e0.y);
  const [width, setWidth] = useState(320);
  const parsed = parseSpearman(x, y);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SpearmanResult>(() => solveSpearman(parseSpearman(e0.x, e0.y).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSpearman(parsed.values));
  const r = last;

  return (
    <Screen title="Spearman’s rank correlation" subtitle="Rank both lists, take the rank differences d, and see how closely the two orders agree." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={x === e.x && y === e.y}
                  onPress={() => {
                    setX(e.x);
                    setY(e.y);
                  }}
                  testID={`sp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="First list (marks, scores or ranks)" value={x} onChangeText={setX} testID="sp-x" />
            <Input label="Second list, in the same order" value={y} onChangeText={setY} testID="sp-y" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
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
            <T variant="h3">Rank against rank</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Rank plot of ${r.n} pairs. ${r.rx.map((rx, i) => `Pair ${i + 1}: ranks ${rx} and ${r.ry[i]}`).join('; ')}.`}
            >
              <RankPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="┄" label="Same rank in both (d = 0)" />
              <LegendItem color={c.secondary} mark="●" label="A pair, numbered" />
              <LegendItem color={c.secondary} mark="│" label="Gap = d" />
            </Row>
            <MonoTable
              label="Ranks and differences"
              header={['#', 'First', 'Second', 'R1', 'R2', 'd', 'd²']}
              rows={r.rx.map((rx, i) => [String(i + 1), sig4(r.input.x[i]!), sig4(r.input.y[i]!), String(rx), String(r.ry[i]), sig4(r.d[i]!), sig4(r.d2[i]!)])}
              testID="sp-table"
            />
            <T variant="small" testID="sp-sum">
              {`Σd² = ${sig4(r.sumD2)}, n = ${r.n}, n(n² − 1) = ${r.n * (r.n * r.n - 1)}.`}
            </T>
            <T variant="small" testID="sp-ties">
              {r.ties.length
                ? `Ties: ${r.ties.map((t) => `${t.count} × ${sig4(t.value)} in the ${t.list === 'x' ? 'first' : 'second'} list share rank ${t.rank}, adding (${t.count}³ − ${t.count})/12 = ${sig4(t.correction)}`).join('; ')}. Correction CF = ${sig4(r.correction)}.`
                : 'No ties, so no correction is needed and ρ equals Pearson’s r on the ranks.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'ρ = 1 − 6Σd² / (n(n² − 1)) lies between −1 and +1. +1 means both lists put everyone in the same order, −1 the exact opposite order.'}</T>
            <T variant="small">{'Spearman only uses the order, so it is fine for ranks given by judges and is not upset by a few extreme values. Tied values share the average of their ranks.'}</T>
            <T variant="caption" tone="faint">
              {'Here the largest value gets rank 1; ranking the other way round gives the same ρ. The (m³ − m)/12 tie correction is the textbook formula; with many ties it differs slightly from Pearson’s r on the ranks, which is also shown. A rank correlation is not proof of cause and effect, and this lab does not test significance.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="spearman" />
      </Stack>
    </Screen>
  );
}
