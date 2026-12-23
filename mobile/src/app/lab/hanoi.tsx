import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseHanoi, solveHanoi, type HanoiResult, type Peg } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three discs', start: 'AAA', target: 'C' },
  { label: 'Five discs', start: 'AAAAA', target: 'C' },
  { label: 'Mixed up', start: 'ABCB', target: 'C' },
  { label: 'Almost done', start: 'CCAB', target: 'C' },
  { label: 'Eight discs', start: 'AAAAAAAA', target: 'B' },
];

/** The three pegs with their discs after this move. */
function Drawing({ r, step, width }: { r: HanoiResult; step: number; width: number }) {
  const { c } = useTheme();
  const now = r.frames[step]!;
  const n = r.discs;
  const slot = width / 3;
  const high = Math.min(24, 170 / n);
  const base = 26 + n * high;
  return (
    <Svg width={width} height={base + 30}>
      {(['A', 'B', 'C'] as Peg[]).map((p, i) => {
        const x = slot * (i + 0.5);
        return (
          <G key={p}>
            <Line x1={x} y1={12} x2={x} y2={base} stroke={c.textMuted} strokeWidth={4} />
            <Line x1={x - slot / 2 + 3} y1={base} x2={x + slot / 2 - 3} y2={base} stroke={c.textMuted} strokeWidth={3} />
            {now.pegs[p].map((d, k) => {
              const w = 24 + ((slot - 34) * d) / n;
              const y = base - (k + 1) * high;
              const moved = now.disc === d;
              const colour = moved ? c.warning : d % 2 ? c.accent : c.secondary;
              return (
                <G key={d}>
                  {/* The card colour underneath hides the peg behind the tinted disc. */}
                  <Rect x={x - w / 2} y={y + 1} width={w} height={high - 2} rx={6} fill={c.bgElevated} />
                  <Rect x={x - w / 2} y={y + 1} width={w} height={high - 2} rx={6} fill={colour} fillOpacity={0.25} stroke={colour} strokeWidth={moved ? 3 : 1.8} />
                  <SvgText x={x} y={y + high / 2 + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {d}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={x} y={base + 20} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {p === r.input.target ? `${p} (goal)` : p}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function HanoiLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseHanoi(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HanoiResult>(() => solveHanoi(parseHanoi(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHanoi(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} autoCorrect={false} autoCapitalize="none" testID={`hn-${key}`} />
    </View>
  );

  return (
    <Screen title="Tower of Hanoi" subtitle="Never put a disc on a smaller one, and waste no move." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`hn-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('start', 'Pegs, largest disc first')}
              {field('target', 'Goal peg')}
            </Row>
            <T variant="caption" tone="faint">
              ACB means: the largest disc is on A, the middle one on C and the smallest on B.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${(['A', 'B', 'C'] as Peg[]).map((p) => `Peg ${p}: ${now.pegs[p].length ? `discs ${now.pegs[p].join(', ')} from the bottom up` : 'empty'}`).join('. ')}. ${now.note}`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="odd discs" />
              <LegendItem color={c.secondary} mark="■" label="even discs" />
              <LegendItem color={c.warning} mark="■" label="moved in this step" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="hn-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'T(n) = 2·T(n − 1) + 1, T(1) = 1\nT(n) = 2^n − 1'}
            </T>
            <T variant="small">The largest disc can move only when all the others stand on the third peg. That is where the recurrence comes from.</T>
            <T variant="small">Induction proves the formula: 2(2^(n − 1) − 1) + 1 = 2^n − 1.</T>
            <T variant="small">Each extra disc doubles the work. With 64 discs and one move a second it would take about 585 billion years.</T>
            <T variant="caption" tone="faint">
              Three pegs and up to 8 discs. The way shown is the only shortest one when the goal is a single peg. From one mixed position to another mixed position there can be two shortest ways, which this page does not cover.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hanoi" />
      </Stack>
    </Screen>
  );
}
