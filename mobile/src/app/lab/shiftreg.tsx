import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseShift, SHIFT_NAMES, solveShift, type ShiftKind, type ShiftResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: ShiftKind; seed: string; taps: string }[] = [
  { label: 'LFSR x⁴ + x³ + 1', kind: 'lfsr', seed: '1000', taps: '3, 4' },
  { label: 'LFSR x⁴ + x² + 1', kind: 'lfsr', seed: '1000', taps: '2, 4' },
  { label: '4-bit ring', kind: 'ring', seed: '1000', taps: '' },
  { label: '4-bit Johnson', kind: 'johnson', seed: '0000', taps: '' },
  { label: '8-bit LFSR', kind: 'lfsr', seed: '10000000', taps: '4, 5, 6, 8' },
];
const KINDS: ShiftKind[] = ['ring', 'johnson', 'lfsr'];

/** The register at one clock: flip-flops left to right, the shift arrows and the feedback path. */
function Register({ r, at, width }: { r: ShiftResult; at: number; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const row = r.rows[at]!;
  const box = Math.min(44, (width - 24) / n - 6);
  const gap = Math.min(18, ((width - 24) - n * box) / Math.max(1, n - 1));
  const total = n * box + (n - 1) * gap;
  const x0 = (width - total) / 2;
  const top = 58;
  const bx = (i: number) => x0 + i * (box + gap);
  const tapped = (i: number) => (r.input.kind === 'lfsr' ? r.input.taps.includes(i + 1) : i === n - 1);
  const xorX = x0 - 2 + total / 2;
  const fbY = 22;
  return (
    <Svg width={width} height={top + box + 30}>
      {Array.from({ length: n }, (_, i) => {
        const on = row.state[i] === '1';
        return (
          <G key={i}>
            <Rect x={bx(i)} y={top} width={box} height={box} rx={6} fill={c.accent} fillOpacity={on ? 0.3 : 0.06} stroke={tapped(i) ? c.secondary : c.border} strokeWidth={tapped(i) ? 2.5 : 1.5} />
            <SvgText x={bx(i) + box / 2} y={top + box / 2 + 6} fontSize={Math.min(18, box * 0.5)} fontWeight="700" textAnchor="middle" fill={c.text}>
              {row.state[i]!}
            </SvgText>
            <SvgText x={bx(i) + box / 2} y={top + box + 14} fontSize={10} textAnchor="middle" fill={c.text}>
              {`Q${i + 1}`}
            </SvgText>
            {i < n - 1 ? <Line x1={bx(i) + box} y1={top + box / 2} x2={bx(i + 1)} y2={top + box / 2} stroke={c.text} strokeWidth={1.5} /> : null}
            {tapped(i) ? <Line x1={bx(i) + box / 2} y1={top} x2={bx(i) + box / 2} y2={fbY} stroke={c.secondary} strokeWidth={1.5} /> : null}
          </G>
        );
      })}
      {/* Feedback bus from the taps to Q1. */}
      <Polyline
        points={`${Math.max(...Array.from({ length: n }, (_, i) => (tapped(i) ? bx(i) + box / 2 : 0)))},${fbY} ${x0 - 10},${fbY} ${x0 - 10},${top + box / 2} ${x0},${top + box / 2}`}
        fill="none"
        stroke={c.secondary}
        strokeWidth={1.5}
      />
      <Circle cx={xorX} cy={fbY} r={11} fill={c.card} stroke={c.secondary} strokeWidth={2} />
      <SvgText x={xorX} y={fbY + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {r.input.kind === 'lfsr' ? '⊕' : r.input.kind === 'johnson' ? 'NOT' : '→'}
      </SvgText>
      <SvgText x={xorX + 16} y={fbY - 6} fontSize={10} fill={c.text}>
        {`feedback ${row.feedback}`}
      </SvgText>
      <SvgText x={bx(n - 1) + box} y={top - 6} fontSize={10} textAnchor="end" fill={c.text}>
        {`out ${row.out}`}
      </SvgText>
    </Svg>
  );
}

export default function ShiftRegLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<ShiftKind>(e0.kind);
  const [seed, setSeed] = useState(e0.seed);
  const [taps, setTaps] = useState(e0.taps);
  const [width, setWidth] = useState(320);
  const parsed = parseShift(kind, seed, taps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ShiftResult>(() => solveShift(parseShift(e0.kind, e0.seed, e0.taps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveShift(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const shown = r.rows.slice(0, 64);

  return (
    <Screen title="Shift-register counters" subtitle="Ring, Johnson and linear-feedback shift registers clock by clock: the period, the output bits and maximal-length sequences." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && seed === e.seed && (e.kind !== 'lfsr' || taps === e.taps)}
                  onPress={() => {
                    setKind(e.kind);
                    setSeed(e.seed);
                    setTaps(e.taps);
                  }}
                  testID={`sr-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k} label={SHIFT_NAMES[k]} selected={kind === k} onPress={() => setKind(k)} testID={`sr-kind-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Starting state Q1…Qn" value={seed} onChangeText={setSeed} keyboardType="number-pad" autoCorrect={false} testID="sr-seed" />
              </View>
              {kind === 'lfsr' ? (
                <View style={{ flex: 1, minWidth: 130 }}>
                  <Input label="Tapped bits (XOR into Q1)" value={taps} onChangeText={setTaps} autoCorrect={false} testID="sr-taps" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sr-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The register</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Clock ${row.clock}: Q1 to Q${r.n} hold ${row.state.split('').join(' ')}. Feedback bit ${row.feedback}, output ${row.out}.`}
            >
              <Register r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Flip-flop holding 1" />
              <LegendItem color={c.secondary} mark="□" label="Tapped (fed back)" />
            </Row>
            <StepControls s={s} note={`Clock ${row.clock}: ${row.state}. Feedback ${row.feedback} goes into Q1 on the next clock; output Q${r.n} = ${row.out}.`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Clock by clock</T>
            <MonoTable
              label="State, feedback and output at every clock"
              header={['Clock', 'Q1…Qn', 'Feedback', 'Out']}
              rows={shown.map((x) => [String(x.clock), x.state, String(x.feedback), String(x.out)])}
              testID="sr-table"
            />
            {r.rows.length > shown.length ? (
              <T variant="caption" tone="faint">
                {`First ${shown.length} of ${r.rows.length} clocks shown.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Ring counter: n states from n flip-flops. Johnson counter: 2n states, each decoded by a 2-input AND gate. A maximal-length LFSR visits all 2ⁿ − 1 non-zero states.'}</T>
            <T variant="small">{'An LFSR is maximal length only when its feedback polynomial is primitive. All-zero locks an XOR LFSR; ring and Johnson counters can fall into unused cycles if they start in a wrong state.'}</T>
            <T variant="caption" tone="faint">
              {'Fibonacci (external XOR) LFSR shifting right, 2 to 12 bits, the last bit always tapped. Galois LFSRs, XNOR feedback and self-correcting logic are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shiftreg" />
      </Stack>
    </Screen>
  );
}
