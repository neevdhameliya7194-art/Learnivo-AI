import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseBuddy, solveBuddy, type BuddyResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; total: string; min: string; ops: string }[] = [
  { label: 'Textbook 1 MB', total: '1024', min: '16', ops: 'A 70, B 35, C 80, free A, D 60, free B, free D, free C' },
  { label: 'Free but in pieces', total: '256', min: '16', ops: 'A 60, B 60, C 60, D 60, free A, free C, E 100' },
  { label: 'Internal waste', total: '512', min: '32', ops: 'P 40, Q 200, R 64, free P, S 130' },
];

const ROW = 24;
const LABEL = 64;

/** One bar per step: the memory from address 0 on the left, blocks to scale. */
function Memory({ r, width, current }: { r: BuddyResult; width: number; current: number }) {
  const { c } = useTheme();
  const W = Math.max(120, width - LABEL - 4);
  const total = r.input.total;
  const x = (kb: number) => LABEL + (kb / total) * W;
  const top = 18;
  return (
    <Svg width={width} height={top + r.steps.length * ROW + 4}>
      {[0, total / 2, total].map((kb, i) => (
        <SvgText key={kb} x={x(kb)} y={12} fontSize={10} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={c.text}>
          {`${kb} KB`}
        </SvgText>
      ))}
      {r.steps.map((s, i) => {
        const y = top + i * ROW;
        return (
          <G key={s.step}>
            {i === current ? <Rect x={0} y={y} width={width} height={ROW} fill={c.accent} fillOpacity={0.14} /> : null}
            <SvgText x={4} y={y + 16} fontSize={10} fontWeight={i === current ? '700' : '400'} fill={c.text}>
              {s.failed ? `✗ ${s.label}` : s.label}
            </SvgText>
            {s.blocks.map((b) => {
              const bx = x(b.start);
              const bw = (b.size / total) * W;
              const usedW = b.owner ? (Math.min(b.asked, b.size) / b.size) * bw : 0;
              return (
                <G key={`${b.start}-${b.size}`}>
                  {b.owner ? <Rect x={bx} y={y + 3} width={bw} height={ROW - 6} fill={c.secondary} fillOpacity={0.18} /> : null}
                  {b.owner ? <Rect x={bx} y={y + 3} width={usedW} height={ROW - 6} fill={c.secondary} fillOpacity={0.5} /> : null}
                  <Rect x={bx} y={y + 3} width={bw} height={ROW - 6} fill="none" stroke={c.text} strokeOpacity={b.owner ? 0.9 : 0.4} strokeWidth={1} strokeDasharray={b.owner ? undefined : '3 2'} />
                  {bw >= 22 ? (
                    <SvgText x={bx + bw / 2} y={y + 16} fontSize={9} fontWeight={b.owner ? '700' : '400'} textAnchor="middle" fill={c.text}>
                      {b.owner ? (bw >= 52 ? `${b.owner} ${b.size}` : b.owner) : String(b.size)}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        );
      })}
      <Line x1={LABEL} y1={top} x2={LABEL} y2={top + r.steps.length * ROW} stroke={c.text} strokeOpacity={0.3} />
    </Svg>
  );
}

export default function BuddyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [total, setTotal] = useState(e0.total);
  const [min, setMin] = useState(e0.min);
  const [ops, setOps] = useState(e0.ops);
  const [width, setWidth] = useState(320);
  const parsed = parseBuddy(total, min, ops);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BuddyResult>(() => solveBuddy(parseBuddy(e0.total, e0.min, e0.ops).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBuddy(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Buddy system allocation" subtitle="Memory split into halves for each request and merged back with its buddy when freed, step by step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={total === e.total && min === e.min && ops === e.ops}
                  onPress={() => {
                    setTotal(e.total);
                    setMin(e.min);
                    setOps(e.ops);
                  }}
                  testID={`bd-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Memory size (KB)" value={total} onChangeText={setTotal} keyboardType="number-pad" testID="bd-total" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Smallest block (KB)" value={min} onChangeText={setMin} keyboardType="number-pad" testID="bd-min" />
              </View>
            </Row>
            <Input label='Requests and frees, in order (such as "A 70, free A")' value={ops} onChangeText={setOps} autoCapitalize="none" testID="bd-ops" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Memory after each step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Memory after step ${s.index}: ${step.blocks.map((b) => `${b.start} to ${b.start + b.size} kilobytes ${b.owner ? `held by ${b.owner}` : 'free'}`).join('; ')}.`}
            >
              <Memory r={r} width={width} current={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▮" label="Asked for" />
              <LegendItem color={c.secondary} mark="▯" label="Unused inside the block" />
              <LegendItem color={c.text} mark="┄" label="Free block" />
              <LegendItem color={c.text} mark="✗" label="Request failed" />
            </Row>
            <StepControls s={s} note={s.index === 0 ? step.note : `${step.label}: ${step.note}`} />
            <MonoTable
              label={`Blocks after step ${s.index}`}
              header={['Start', 'Size', 'Holder', 'Asked', 'Unused']}
              rows={step.blocks.map((b) => [String(b.start), String(b.size), b.owner ?? 'free', b.owner ? String(b.asked) : '—', b.owner ? String(b.size - b.asked) : '—'])}
              testID="bd-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Every block is a power of two in size and starts at a multiple of its size. A block’s buddy starts at its address XOR its size, so the pair can be merged by a single check.'}</T>
            <T variant="small">{'Rounding up wastes space inside blocks (internal fragmentation, up to almost half a block). Free memory can also be scattered so that a request fails although enough is free in all (external fragmentation).'}</T>
            <T variant="caption" tone="faint">
              {'Sizes in KB from address 0. A request takes the smallest free block that fits, the lowest address on a tie, and keeps the lower half when it splits. A request that cannot be met fails here instead of waiting. Real allocators (such as Linux’s) differ in details.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="buddy" />
      </Stack>
    </Screen>
  );
}
