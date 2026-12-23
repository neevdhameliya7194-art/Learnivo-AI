import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseManacher, solveManacher, type ManacherResult, type ManacherStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = ['banana', 'abba', 'abracadabra', 'aaaaaa', 'abacabadabacaba'];

/** The marked text with the radius under each place. The arc spans the known palindrome. */
function Strip({ r, s, width }: { r: ManacherResult; s: ManacherStep; width: number }) {
  const { c } = useTheme();
  const n = r.marked.length;
  const w = Math.max(20, Math.min(34, width / n));
  const mid = (i: number) => i * w + w / 2;
  const [box, num] = [62, 112];
  return (
    <Svg width={n * w} height={136}>
      {s.right > 0 ? (
        <G>
          <Rect x={(2 * s.center - s.right) * w} y={box - 6} width={(2 * (s.right - s.center) + 1) * w} height={36} rx={6} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 3" />
          <Line x1={mid(s.center)} y1={box - 12} x2={mid(s.center)} y2={box - 6} stroke={c.secondary} strokeWidth={3} />
        </G>
      ) : null}
      {s.mirror >= 0 ? (
        <G>
          <Path d={`M${mid(s.i)},${box - 10}Q${mid(s.center)},${box - 10 - Math.min(46, 12 + (s.i - s.mirror) * 4)} ${mid(s.mirror)},${box - 10}`} stroke={c.warning} strokeWidth={2} fill="none" />
          <Rect x={s.mirror * w + 1} y={box - 2} width={w - 2} height={28} rx={4} fill={c.warning} fillOpacity={0.22} stroke={c.warning} strokeWidth={1.5} />
        </G>
      ) : null}
      {r.marked.map((ch, i) => {
        const now = i === s.i;
        const inPal = Math.abs(i - s.i) <= s.radius;
        return (
          <G key={i}>
            {inPal ? <Rect x={i * w + 1} y={box - 2} width={w - 2} height={28} rx={4} fill={c.accent} fillOpacity={now ? 0.35 : 0.16} stroke={c.accent} strokeWidth={now ? 2.5 : 0.8} /> : null}
            <SvgText x={mid(i)} y={box + 17} textAnchor="middle" fontSize={15} fontWeight={ch === '|' ? '400' : '700'} fill={c.text}>
              {ch}
            </SvgText>
            <SvgText x={mid(i)} y={num} textAnchor="middle" fontSize={13} fontWeight={now ? '700' : '400'} fill={c.text}>
              {s.p[i] === null ? '·' : String(s.p[i])}
            </SvgText>
            <SvgText x={mid(i)} y={num + 19} textAnchor="middle" fontSize={10} fill={c.text}>
              {String(i)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ManacherLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!);
  const [width, setWidth] = useState(320);
  const parsed = parseManacher(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ManacherResult>(() => solveManacher(EXAMPLES[0]!));
  if (parsed.values && parsed.values !== last.text) setLast(solveManacher(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, r.text);
  const step = r.steps[s.index]!;

  return (
    <Screen title="Palindromes: Manacher" subtitle="Words that read the same backwards, found in one pass." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x} label={x} selected={x === text} onPress={() => setText(x)} testID={`pm-example-${i}`} />
              ))}
            </Row>
            <Input label="Text" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="pm-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <ScrollView horizontal tabIndex={0} accessibilityLabel="The marked text. Scroll sideways if it is wider than the screen.">
                <View testID="pm-graph" accessible accessibilityRole="image" accessibilityLabel={`Marked text ${r.marked.join('')}. Place ${step.i} has radius ${step.radius}. Radii so far: ${step.p.filter((v) => v !== null).join(' ')}.`}>
                  <Strip r={r} s={step} width={width} />
                </View>
              </ScrollView>
            </View>
            <T variant="caption" tone="faint">
              Under each letter: its radius p, then its place.
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▮" label="palindrome around this place" />
              <LegendItem color={c.secondary} mark="▯" label="known palindrome that reaches farthest right" />
              <LegendItem color={c.warning} mark="↶" label="mirror place" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the radii tell</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pm-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The marks between the letters give every palindrome a middle: a letter for an odd length, a mark for an even one.</T>
            <T variant="small">Inside a palindrome the right half is the mirror of the left half. So a radius on the left is known again on the right, as long as it does not reach the edge.</T>
            <T variant="small">Every comparison that succeeds moves the right edge, and the edge never goes back. That is why the whole work grows only in step with the length: O(n), against O(n²) for widening every place.</T>
            <T variant="caption" tone="faint">
              Palindromes are counted by place, so the same word at two places counts twice. Capital and small letters are treated as equal. Of equally long palindromes the first one is named.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="manacher" />
      </Stack>
    </Screen>
  );
}
