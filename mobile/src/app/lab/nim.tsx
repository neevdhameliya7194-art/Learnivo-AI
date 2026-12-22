import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseNim, solveNim, type NimResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '3, 4, 5', heaps: '3 4 5', takes: 'any' },
  { label: 'Second player wins', heaps: '1 4 5', takes: 'any' },
  { label: '21 counters', heaps: '21', takes: '1 2 3' },
  { label: 'Take 1, 3 or 4', heaps: '6 9 11', takes: '1 3 4' },
];

/** Each heap as a row of counters. Counters taken by the last move are shown as empty circles. */
function Heaps({ r, at, width }: { r: NimResult; at: number; width: number }) {
  const { c } = useTheme();
  const step = r.steps[at]!;
  const most = Math.max(...r.input.heaps);
  const left = 26;
  const right = 44;
  const gap = Math.min(24, (width - left - right) / most);
  const dot = Math.min(8, gap * 0.4);
  const rowH = 34;
  return (
    <Svg width={width} height={step.heaps.length * rowH + 22}>
      <SvgText x={width - 2} y={13} fontSize={11} textAnchor="end" fill={c.text}>
        Grundy
      </SvgText>
      {step.heaps.map((h, i) => {
        const y = 22 + rowH * (i + 0.5);
        const taken = step.move?.heap === i ? step.move.take : 0;
        return (
          <G key={i}>
            <Line x1={0} y1={y + rowH / 2} x2={width} y2={y + rowH / 2} stroke={c.text} strokeOpacity={0.12} />
            <SvgText x={2} y={y + 5} fontSize={12} fontWeight="700" fill={c.text}>
              {String(i + 1)}
            </SvgText>
            {Array.from({ length: h + taken }, (_, k) => (
              <Circle key={k} cx={left + gap * (k + 0.5)} cy={y} r={dot} fill={k < h ? c.accent : 'none'} stroke={k < h ? c.accent : c.warning} strokeWidth={1.8} />
            ))}
            <SvgText x={width - 14} y={y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(r.grundy[h])}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function NimLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseNim(f.heaps, f.takes);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NimResult>(() => solveNim(parseNim(e0.heaps, e0.takes).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNim(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Nim and Grundy numbers" subtitle="Take counters from one heap at a time. Whoever takes the last one wins." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={f.heaps === e.heaps && f.takes === e.takes} onPress={() => setF(e)} testID={`nim-example-${i}`} />
              ))}
            </Row>
            <Input label="Heaps (up to 6)" value={f.heaps} onChangeText={(heaps) => setF({ ...f, heaps })} autoCorrect={false} testID="nim-heaps" />
            <Input label="How many may be taken: any, or a list such as 1 2 3" value={f.takes} onChangeText={(takes) => setF({ ...f, takes })} autoCapitalize="none" autoCorrect={false} testID="nim-takes" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nim-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nim-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="nim-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Play it out</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Heaps now: ${step.heaps.join(', ')}. Grundy numbers: ${step.heaps.map((h) => r.grundy[h]).join(', ')}. XOR ${step.xor}.`}
            >
              <Heaps r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="Counter left" />
              <LegendItem color={c.warning} mark="○" label="Just taken" />
            </Row>
            <T variant="small" testID="nim-xor">
              {`XOR now: ${step.heaps.map((h) => r.grundy[h]).join(' ⊕ ')} = ${step.xor}.`}
            </T>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Grundy number of every heap size</T>
            <MonoTable label="Grundy numbers by heap size" rows={[['Heap', ...r.grundy.map((_, h) => String(h))], ['Grundy', ...r.grundy.map(String)]]} divider={1} testID="nim-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'G(position) = mex{ G(next) }\nG(several games) = XOR of each G\nXOR = 0  → player to move loses'}
            </T>
            <T variant="small">mex means the smallest whole number, from 0, that is missing. A position with no moves has Grundy number 0.</T>
            <T variant="small">From XOR 0 every move makes it something else, and from anything else some move brings it back to 0. The player who can keep returning to 0 takes the last counter.</T>
            <T variant="caption" tone="faint">
              Both players may make the same moves, and the last to move wins. The version where taking the last counter loses (misère) is not covered. When no winning move exists, the losing player here takes as few as possible from the largest heap.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nim" />
      </Stack>
    </Screen>
  );
}
