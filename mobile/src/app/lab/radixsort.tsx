import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRadixSort, radixPlaceName, solveRadixSort, type RadixSortPass, type RadixSortResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook list', keys: '170 45 75 90 802 24 2 66', base: '10' },
  { label: 'Three digits each', keys: '329 457 657 839 436 720 355', base: '10' },
  { label: 'Binary digits', keys: '5 3 7 0 6 1 4 2', base: '2' },
  { label: 'Base 4', keys: '27 9 63 14 30 5 48', base: '4' },
];

function Buckets({ p, base, width }: { p: RadixSortPass; base: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const bw = (w - 4) / base;
  const rowH = 16;
  const tall = Math.max(3, ...p.counts);
  const top = 6;
  const floor = top + tall * rowH + 4;
  const fs = bw < 30 ? 9 : 11;
  return (
    <Svg width={w} height={floor + 36}>
      <G>
        {p.buckets.map((keys, d) => {
          const x = 2 + d * bw;
          return (
            <G key={d}>
              <Rect x={x + 1} y={top} width={bw - 2} height={floor - top} rx={4} fill={c.accent} fillOpacity={keys.length ? 0.16 : 0.04} stroke={keys.length ? c.accent : c.border} strokeWidth={keys.length ? 1.5 : 1} />
              {keys.map((k, i) => (
                <SvgText key={i} x={x + bw / 2} y={floor - 6 - i * rowH} fontSize={fs} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {String(k)}
                </SvgText>
              ))}
              <SvgText x={x + bw / 2} y={floor + 15} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(d)}
              </SvgText>
              <SvgText x={x + bw / 2} y={floor + 30} fontSize={9} textAnchor="middle" fill={c.textMuted}>
                {`×${keys.length}`}
              </SvgText>
            </G>
          );
        })}
        <Line x1={2} y1={floor + 2} x2={w - 2} y2={floor + 2} stroke={c.border} strokeWidth={1} />
      </G>
    </Svg>
  );
}

export default function RadixSortLab() {
  const { c } = useTheme();
  const [keys, setKeys] = useState(EXAMPLES[0]!.keys);
  const [base, setBase] = useState(EXAMPLES[0]!.base);
  const [width, setWidth] = useState(320);
  const parsed = parseRadixSort(keys, base);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RadixSortResult>(() => solveRadixSort(parseRadixSort(EXAMPLES[0]!.keys, EXAMPLES[0]!.base).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRadixSort(parsed.values));
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const p = r.passes[s.index]!;
  const b = r.input.base;

  return (
    <Screen title="Radix sort and counting sort" subtitle="Sort whole numbers without comparing them: one stable counting sort for each digit, starting from the last digit." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keys === e.keys && base === e.base}
                  onPress={() => {
                    setKeys(e.keys);
                    setBase(e.base);
                  }}
                  testID={`rx-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Numbers to sort (2 to 12 whole numbers, each 0 to 9999)" value={keys} onChangeText={setKeys} keyboardType="numbers-and-punctuation" testID="rx-keys" />
            <Input label="Base, the number of buckets (2 to 10)" value={base} onChangeText={setBase} keyboardType="number-pad" testID="rx-base" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted" testID="rx-before">
              {`Before pass ${p.pass}: ${p.before.join(' ')}`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Buckets for pass ${p.pass}, the ${radixPlaceName(p.pass, b)} digit: ${p.buckets.map((k, d) => `bucket ${d} holds ${k.length ? k.join(', ') : 'nothing'}`).join('; ')}.`}>
              <Buckets p={p} base={b} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Bucket in use (keys stack upwards in arrival order)" />
              <LegendItem color={c.textMuted} mark="×" label="Count of keys in the bucket" />
            </Row>
            <T variant="smallStrong" testID="rx-after">
              {`After pass ${p.pass}: ${p.after.join(' ')}`}
            </T>
            <StepControls s={s} note={p.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Counting sort inside pass ${p.pass}`}</T>
            <MonoTable
              label={`Counts and starting positions in pass ${p.pass}`}
              header={['Digit', 'Count', 'Starts at index', 'Keys']}
              rows={p.counts.map((cnt, d) => [String(d), String(cnt), cnt ? String(p.starts[d]) : '—', p.buckets[d]!.join(' ') || '—'])}
              testID="rx-table"
            />
            <T variant="small" testID="rx-moved">{`${p.moved} of ${p.before.length} keys changed position in this pass. A digit’s first key goes to the index equal to the number of keys with smaller digits.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'digit = (key ÷ base^p) mod base\ncount[d] = keys with digit d\nstart[d] = count[0] + … + count[d − 1]\ntime = d × (n + b)   for d digits, n keys, base b'}
            </T>
            <T variant="small">{'Each pass must be stable: keys with the same digit keep the order the earlier passes gave them. That is why sorting from the last digit works, and why an unstable sort inside would break it.'}</T>
            <T variant="small">{'No keys are compared, so the n log n limit of comparison sorts does not apply. With a fixed number of digits radix sort is linear in n, but it needs extra memory for the output and the counters.'}</T>
            <T variant="caption" tone="faint">
              {'This lab sorts non-negative whole numbers up to 9999 with the least significant digit first (LSD). Negative numbers, strings and most-significant-digit-first radix sort need extra handling that is not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="radixsort" />
      </Stack>
    </Screen>
  );
}
