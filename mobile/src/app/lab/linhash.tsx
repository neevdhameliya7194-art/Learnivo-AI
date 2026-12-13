import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseLinhash, solveLinhash, type LinhashResult, type LinhashStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Ten keys, N = 2', keys: '12, 7, 33, 18, 25, 4, 9, 21, 16, 30', n: '2', cap: '2' },
  { label: 'N = 3, multiples of 3', keys: '3, 6, 9, 12, 15, 18, 21', n: '3', cap: '2' },
  { label: 'One key per page', keys: '1, 5, 9, 13, 17', n: '2', cap: '1' },
  { label: 'Skewed keys, N = 4', keys: '8, 16, 24, 32, 40', n: '4', cap: '2' },
];

/** Every bucket as a row of page slots: primary page, then overflow keys, with the next pointer. */
function Buckets({ step, capacity, width }: { step: LinhashStep; capacity: number; width: number }) {
  const { c } = useTheme();
  const { buckets, next } = step.state;
  const slots = Math.max(capacity + 1, ...buckets.map((b) => b.keys.length));
  const left = 66;
  const w = Math.max(260, Math.min(width, 560));
  const sw = Math.min(48, (w - left - 8) / slots);
  const rh = 30;
  const top = 8;
  const created = step.split === null ? -1 : buckets.length - 1;
  return (
    <Svg width={w} height={top + buckets.length * rh + 8} accessibilityLabel={`Buckets after inserting ${step.key}: ${step.state.summary}.`}>
      <G>
        {buckets.map((b, i) => {
          const y = top + i * rh;
          const mark = i === step.split ? 'split' : i === created ? 'new' : '';
          return (
            <G key={b.index}>
              {i === next ? <Polygon points={`4,${y + 8} 14,${y + 13} 4,${y + 18}`} fill={c.secondary} /> : null}
              <SvgText x={18} y={y + 17} fontSize={12} fontWeight="bold" fill={c.text}>
                {String(b.index)}
              </SvgText>
              {mark ? (
                <SvgText x={34} y={y + 17} fontSize={9} fill={c.text}>
                  {mark}
                </SvgText>
              ) : null}
              {Array.from({ length: slots }, (_, j) => {
                const k = b.keys[j];
                const over = j >= capacity;
                if (over && k === undefined) return null;
                const x = left + j * sw;
                const fresh = k === step.key;
                return (
                  <G key={j}>
                    <Rect
                      x={x + 1}
                      y={y + 3}
                      width={sw - 2}
                      height={rh - 6}
                      rx={4}
                      fill={k === undefined ? c.card : over ? c.danger : c.accent}
                      fillOpacity={k === undefined ? 1 : 0.2}
                      stroke={fresh ? c.secondary : c.border}
                      strokeWidth={fresh ? 2.5 : 1}
                      strokeDasharray={over ? '4 3' : undefined}
                    />
                    {k !== undefined ? (
                      <SvgText x={x + sw / 2} y={y + 19} fontSize={12} fill={c.text} textAnchor="middle">
                        {String(k)}
                      </SvgText>
                    ) : null}
                  </G>
                );
              })}
              <Line x1={left + capacity * sw} y1={y + 1} x2={left + capacity * sw} y2={y + rh - 1} stroke={c.text} strokeWidth={1.5} />
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (keys: string, n: string, cap: string) => {
  const p = parseLinhash(keys, n, cap);
  return p.values ? { r: solveLinhash(p.values) } : { error: p.error };
};

export default function LinearHashingLab() {
  const { c } = useTheme();
  const [keys, setKeys] = useState(EXAMPLES[0]!.keys);
  const [n, setN] = useState(EXAMPLES[0]!.n);
  const [cap, setCap] = useState(EXAMPLES[0]!.cap);
  const [width, setWidth] = useState(320);
  const now = solve(keys, n, cap);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LinhashResult>(() => solve(EXAMPLES[0]!.keys, EXAMPLES[0]!.n, EXAMPLES[0]!.cap).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Linear hashing" subtitle="A hash file with no directory: buckets split one after another in a fixed order, whichever bucket overflowed." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keys === e.keys && n === e.n && cap === e.cap}
                  onPress={() => {
                    setKeys(e.keys);
                    setN(e.n);
                    setCap(e.cap);
                  }}
                  testID={`lh-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Keys, in the order they are inserted" value={keys} onChangeText={setKeys} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="lh-keys" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Buckets at the start, N (1 to 8)" value={n} onChangeText={setN} keyboardType="number-pad" testID="lh-n" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Keys per page (1 to 4)" value={cap} onChangeText={setCap} keyboardType="number-pad" testID="lh-cap" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="lh-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 24 whole numbers from 0 to 9999. h_i(k) = k mod (N × 2^i). A split is triggered each time a key lands on an overflow page.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.skipped.length ? (
              <T variant="small" tone="muted" testID="lh-skipped">
                Left out because {r.skipped.length === 1 ? 'it was' : 'they were'} already in the file: {r.skipped.join(', ')}.
              </T>
            ) : null}
            <T variant="smallStrong" testID="lh-state">
              {`After inserting ${step.key}: level ${step.state.level}, next = ${step.state.next}, ${step.state.buckets.length} buckets`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Buckets step={step} capacity={r.input.capacity} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="k" label="On the primary page (left of the bar)" />
              <LegendItem color={c.danger} mark="k" label="On an overflow page (dashed)" />
              <LegendItem color={c.secondary} mark="▶" label="Bucket next; outlined key = just inserted" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. Insert ${step.key}. ${step.events.join(' ')}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">At the end</T>
            <MonoTable
              label="Every bucket at the end with its primary page and overflow keys"
              header={['Bucket', 'Primary page', 'Overflow']}
              rows={r.final.buckets.map((b) => [String(b.index), b.keys.slice(0, r.input.capacity).join(', ') || '—', b.keys.slice(r.input.capacity).join(', ') || '—'])}
              testID="lh-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'To find a key, hash with h_level. If the answer is below next, that bucket has already split in this round, so hash again with h_(level+1).'}</T>
            <T variant="small">{'An overflow splits bucket next, not the bucket that overflowed. Overflowing buckets get their turn later in the round, so overflow chains are temporary.'}</T>
            <T variant="small">{'After N × 2^level splits the round ends: the level goes up by one and next returns to 0. There is never a directory to double.'}</T>
            <T variant="caption" tone="faint">
              {'This shows inserts only, with a split on every overflow (the uncontrolled policy). Many systems split only when the load factor passes a threshold, and deletes can merge buckets; neither is shown here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="linhash" />
      </Stack>
    </Screen>
  );
}
