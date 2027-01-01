import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { conjugatePartition, durfeeSide, parsePartition, PARTITION_RULES, solvePartition, type PartitionResult, type PartitionRule } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; n: string; rule: PartitionRule; k: string }[] = [
  { label: 'All of 5', n: '5', rule: 'all', k: '3' },
  { label: '8, different parts', n: '8', rule: 'distinct', k: '3' },
  { label: '10 in 3 parts', n: '10', rule: 'parts', k: '3' },
  { label: '12, self-conjugate', n: '12', rule: 'self', k: '3' },
];

/** One partition as rows of dots, with its Durfee square, and the same diagram flipped. */
function Ferrers({ p, width }: { p: number[]; width: number }) {
  const { c } = useTheme();
  const q = conjugatePartition(p);
  const half = (width - 16) / 2;
  const most = Math.max(p.length, q.length);
  const cell = Math.min(22, (half - 24) / most);
  const side = durfeeSide(p);
  const height = 24 + most * cell + 8;
  return (
    <Svg width={width} height={height}>
      {[p, q].map((parts, which) => (
        <G key={which}>
          <SvgText x={which * (half + 16)} y={13} fontSize={12} fontWeight="700" fill={c.text}>
            {which ? 'conjugate' : 'partition'}
          </SvgText>
          <Rect x={which * (half + 16) + 22} y={23} width={side * cell} height={side * cell} rx={3} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={1.5} />
          {parts.map((x, i) => (
            <G key={i}>
              {cell >= 11 || i % 2 === 0 ? (
                <SvgText x={which * (half + 16) + 16} y={24 + i * cell + cell / 2 + 4} fontSize={11} fill={c.text} textAnchor="end">
                  {String(x)}
                </SvgText>
              ) : null}
              {Array.from({ length: x }, (_, j) => (
                <Circle key={j} cx={which * (half + 16) + 22 + j * cell + cell / 2} cy={23 + i * cell + cell / 2} r={cell * 0.32} fill={which ? c.warning : c.accent} />
              ))}
            </G>
          ))}
        </G>
      ))}
    </Svg>
  );
}

export default function PartitionsLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePartition(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PartitionResult>(() => solvePartition(parsePartition(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePartition(parsed.values));
  const r = last;
  const s = useStepper(r.list.length, JSON.stringify(r.input));
  const p = r.list[s.index];
  const show = (x: readonly number[]) => x.join(' + ');
  const side = p ? durfeeSide(p) : 0;
  const cols = Math.min(r.input.n, 8);

  return (
    <Screen title="Integer partitions" subtitle="Split a whole number into parts, order ignored, and see each split as rows of dots." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.n === x.n && f.rule === x.rule && (x.rule !== 'parts' || f.k === x.k)} onPress={() => setF(x)} testID={`pt-example-${i}`} />
              ))}
            </Row>
            <Input label="n (1 to 20)" value={f.n} onChangeText={(n) => setF({ ...f, n })} keyboardType="number-pad" testID="pt-n" />
            <T variant="smallStrong">Which partitions</T>
            <Row wrap gap={space.xs}>
              {PARTITION_RULES.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.rule === x.id} onPress={() => setF({ ...f, rule: x.id })} testID={`pt-rule-${x.id}`} />
              ))}
            </Row>
            {f.rule === 'parts' || f.rule === 'largest' ? <Input label="k" value={f.k} onChangeText={(k) => setF({ ...f, k })} keyboardType="number-pad" testID="pt-k" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {p ? (
              <>
                <View
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`Ferrers diagram with rows of ${p.join(', ')} dots, beside its conjugate with rows of ${conjugatePartition(p).join(', ')} dots. Durfee square of side ${side}.`}
                >
                  <Ferrers p={p} width={width} />
                </View>
                <StepControls s={s} note={`${r.input.n} = ${show(p)}. Columns read as rows give the conjugate ${show(conjugatePartition(p))}. The Durfee square has side ${side}.`} />
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.accent} mark="●" label="one row for each part" />
                  <LegendItem color={c.warning} mark="●" label="flipped over the diagonal" />
                  <LegendItem color={c.secondary} mark="□" label="Durfee square" />
                </Row>
              </>
            ) : (
              <T variant="body" testID="pt-none">
                No partition follows this rule, so there is nothing to draw.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Counting without listing</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pt-line">
                {line}
              </T>
            ))}
            <MonoTable
              label="Partitions of m that use parts of at most j"
              header={['j \\ m', ...Array.from({ length: cols + 1 }, (_, m) => String(m))]}
              rows={r.ways.slice(1, cols + 1).map((row, j) => [String(j + 1), ...row.slice(0, cols + 1).map(String)])}
              testID="pt-table"
            />
            <T variant="caption" tone="faint">
              Each entry is the one above it (no part j) plus the one j places to its left in the same row (one part j taken off).{r.input.n > cols ? ` Only the first ${cols} rows and columns are shown.` : ''}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'p(m, j) = p(m, j−1) + p(m−j, j)\nΣ p(n)xⁿ = Π 1 ÷ (1 − xʲ)'}
            </T>
            <T variant="small">3 + 1 and 1 + 3 are the same partition. If order counts, they are compositions, and n has 2ⁿ⁻¹ of those.</T>
            <T variant="small">Flipping a diagram swaps the number of parts with the largest part. That one picture proves that the two counts are equal for every n and k.</T>
            <T variant="caption" tone="faint">
              n stops at 20 here because every partition is listed. The count grows fast: p(100) is 190,569,292. No short exact formula made of simple functions is known.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="partitions" />
      </Stack>
    </Screen>
  );
}
