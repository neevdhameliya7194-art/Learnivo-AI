import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseBakery, solveBakery, type BakeryPhase, type BakeryResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Taking turns', n: '2', steps: 'P1 P1 P1 P1 P1 P2 P2 P2 P2 P2 P1 P2' },
  { label: 'Same ticket', n: '2', steps: 'P1 P2 P1 P2 P1 P2 P1 P2 P1 P2' },
  { label: 'Still choosing', n: '2', steps: 'P1 P2 P2 P1 P1 P1 P1 P2 P2 P1 P2' },
  { label: 'Three processes', n: '3', steps: 'P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3 P1 P2 P3' },
];

const PHASE_TEXT: Record<BakeryPhase, string> = {
  remainder: 'outside',
  read: 'choosing',
  take: 'choosing',
  release: 'choosing',
  check: 'waiting',
  cs: 'in the critical section',
};

function Timeline({ r, width, at }: { r: BakeryResult; width: number; at: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const cols = r.rows.length;
  const w = Math.max(260, Math.min(width, 640));
  const left = 30;
  const cw = (w - left - 4) / cols;
  const rh = 28;
  const top = 6;
  const h = top + n * rh + 10;
  const color = (p: BakeryPhase) => (p === 'cs' ? c.accent : p === 'check' ? c.secondary : p === 'remainder' ? null : c.warning);
  return (
    <Svg width={w} height={h}>
      <G>
        {Array.from({ length: n }, (_, i) => (
          <SvgText key={`l${i}`} x={4} y={top + i * rh + rh / 2 + 4} fontSize={11} fontWeight="700" fill={c.text}>
            {`P${i + 1}`}
          </SvgText>
        ))}
        {r.rows.map((row, s) => (
          <G key={s}>
            {row.phase.map((p, i) => {
              const col = color(p);
              const ran = row.who === i + 1;
              return (
                <G key={i}>
                  <Rect x={left + s * cw + 0.5} y={top + i * rh + 2} width={Math.max(1, cw - 1)} height={rh - 4} rx={2} fill={col ?? c.border} fillOpacity={col ? 0.3 : 0.12} stroke={ran ? c.text : 'none'} strokeWidth={ran ? 1.2 : 0} />
                  {cw >= 13 && row.number[i] ? (
                    <SvgText x={left + s * cw + cw / 2} y={top + i * rh + rh / 2 + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {row.number[i]}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        ))}
        <Line x1={left + (at + 0.5) * cw} x2={left + (at + 0.5) * cw} y1={top - 4} y2={top + n * rh + 4} stroke={c.danger} strokeWidth={2} />
      </G>
    </Svg>
  );
}

export default function BakeryLab() {
  const { c } = useTheme();
  const [n, setN] = useState(EXAMPLES[0]!.n);
  const [steps, setSteps] = useState(EXAMPLES[0]!.steps);
  const [width, setWidth] = useState(320);
  const parsed = parseBakery(n, steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BakeryResult>(() => solveBakery(parseBakery(EXAMPLES[0]!.n, EXAMPLES[0]!.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBakery(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Bakery algorithm" subtitle="Lamport's mutual exclusion for many processes: take a numbered ticket, wait for every smaller ticket, break ties by process number." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && steps === e.steps}
                  onPress={() => {
                    setN(e.n);
                    setSteps(e.steps);
                  }}
                  testID={`bk-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of processes (2 to 5)" value={n} onChangeText={setN} keyboardType="number-pad" testID="bk-n" />
            <Input label="Order the processes run in, one action each (up to 48)" value={steps} onChangeText={setSteps} autoCapitalize="characters" autoCorrect={false} multiline testID="bk-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bk-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Timeline of ${r.rows.length} steps for ${r.input.n} processes. At step ${row.step}: ${row.phase.map((p, i) => `P${i + 1} ${PHASE_TEXT[p]}${row.number[i] ? `, ticket ${row.number[i]}` : ''}`).join('; ')}.`}>
              <Timeline r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="■" label="Choosing a ticket" />
              <LegendItem color={c.secondary} mark="■" label="Waiting (checking others)" />
              <LegendItem color={c.accent} mark="■" label="Critical section" />
              <LegendItem color={c.text} mark="□" label="Ran this step; numbers are tickets" />
            </Row>
            <MonoTable
              label="State after this step"
              header={['Process', 'choosing', 'number', 'State']}
              rows={row.phase.map((p, i) => [`P${i + 1}`, row.choosing[i] ? 'true' : 'false', String(row.number[i]), PHASE_TEXT[p]])}
              testID="bk-state"
            />
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'choosing[i] = true\nnumber[i] = 1 + max(number[0..n−1])\nchoosing[i] = false\nfor each j ≠ i:\n  while choosing[j]: wait\n  while number[j] ≠ 0 and (number[j], j) < (number[i], i): wait\ncritical section\nnumber[i] = 0'}
            </T>
            <T variant="small">{'Two processes can read the same maximum and draw equal tickets; the pair (ticket, process number) still gives a strict order. Waiting while choosing[j] stops a process from overtaking one that is halfway through taking a smaller ticket.'}</T>
            <T variant="small">{'It gives mutual exclusion, no deadlock and first-come first-served entry using only reads and writes, no special hardware instruction. Tickets can grow without limit while some process is always waiting.'}</T>
            <T variant="caption" tone="faint">{'Each step here is one atomic action of one process; real processors also need memory fences so that these reads and writes are not reordered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="bakery" />
      </Stack>
    </Screen>
  );
}
