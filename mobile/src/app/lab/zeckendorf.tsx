import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { ZECK_EXAMPLES, zeckFibs, parseZeck, solveZeck, type ZeckFields, type ZeckResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;

/** The number as a bar, filled by the Fibonacci numbers found so far. */
function Bar({ r, at }: { r: ZeckResult; at: number }) {
  const { c } = useTheme();
  const s = r.steps[at]!;
  const { n } = r.words[s.item]!;
  const X = (v: number) => 4 + (v / n) * (W - 8);
  const starts = s.terms.map((_, i) => s.terms.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <Svg width={W} height={84}>
      <G>
        <SvgText x={4} y={14} fontSize={13} fontWeight="700" fill={c.text}>
          {`${n}`}
        </SvgText>
        <Rect x={4} y={22} width={W - 8} height={34} rx={4} fill={c.textMuted} fillOpacity={0.12} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 3" />
        {s.terms.map((f, i) => {
          const wide = X(f) - 4;
          const tone = i === s.terms.length - 1 ? c.warning : c.accent;
          return (
            <G key={f}>
              <Rect x={X(starts[i]!)} y={22} width={Math.max(2, wide)} height={34} rx={Math.min(4, wide / 2)} fill={tone} fillOpacity={0.25} stroke={tone} strokeWidth={2} />
              {wide > String(f).length * 8 + 4 ? (
                <SvgText x={X(starts[i]!) + wide / 2} y={43} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {f}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <SvgText x={W - 4} y={76} fontSize={12} textAnchor="end" fill={c.text}>
          {`left: ${s.rest}`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** One column for each Fibonacci number: used or not. */
function Bits({ word }: { word: ZeckResult['words'][number] }) {
  const { c } = useTheme();
  const cell = 34;
  const bits = [...word.code];
  const fibs = zeckFibs(word.n);
  return (
    <Svg width={bits.length * cell + 4} height={62}>
      <G>
        {bits.map((b, i) => {
          const end = i === bits.length - 1;
          const tone = end ? c.secondary : c.accent;
          return (
            <G key={i}>
              <SvgText x={2 + (i + 0.5) * cell} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
                {end ? 'end' : fibs[i]}
              </SvgText>
              <Rect x={4 + i * cell} y={22} width={cell - 4} height={32} rx={5} fill={tone} fillOpacity={b === '1' ? 0.24 : 0.04} stroke={b === '1' ? tone : c.textMuted} strokeWidth={b === '1' ? 2 : 1} />
              <SvgText x={2 + (i + 0.5) * cell} y={43} fontSize={14} fontWeight={b === '1' ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {b}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = ZECK_EXAMPLES[0]!.fields;

export default function ZeckLab() {
  const { c } = useTheme();
  const [t, setT] = useState<ZeckFields>(START);
  const parsed = parseZeck(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZeckResult>(() => solveZeck(parseZeck(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveZeck(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const word = r.words[now.item]!;

  return (
    <Screen title="Fibonacci coding" subtitle="Every whole number is a sum of Fibonacci numbers, in exactly one way without neighbours." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ZECK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`zek-example-${i}`} />
              ))}
            </Row>
            <Input label="Whole numbers from 1 (up to 8)" value={t.numbers} onChangeText={(numbers) => setT({ ...t, numbers })} autoCorrect={false} testID="zek-numbers" />
            <Input label="Wrong bit on the way (0 for none)" value={t.flip} onChangeText={(flip) => setT({ ...t, flip })} keyboardType="number-pad" testID="zek-flip" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="zek-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="zek-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Take the largest that fits</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${word.n}: ${now.terms.join(' + ')}, ${now.rest} left.`} style={{ alignItems: 'center' }}>
              <Bar r={r} at={s.index} />
            </View>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The code word of ${word.n}`}</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`Code word ${word.code}. Scroll sideways if it is wider than the screen.`}>
              <Bits word={word} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="in the sum" />
              <LegendItem color={c.secondary} mark="1" label="end of the word" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Send and read back</T>
            <MonoTable label="Each number, its sum and its code word" header={['number', 'sum', 'code word']} rows={r.words.map((w) => [String(w.n), w.terms.join('+'), w.code])} testID="zek-table" />
            <T variant="small" testID="zek-received" style={{ fontFamily: 'monospace' }}>{`received: ${r.received}`}</T>
            <T variant="small" testID="zek-decoded">{`Cut after every 11: ${r.decoded.join(', ') || 'no complete number'}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"100 = 89 + 8 + 3\n8 + 5 is not allowed: write 13"}
            </T>
            <T variant="small">{"Two neighbours can always be replaced by the next Fibonacci number, so the sum needs none."}</T>
            <T variant="small">{"No code word has 11 inside, so 11 can mark the end. No lengths and no commas are needed."}</T>
            <T variant="small">{"After a wrong bit the reader soon finds its place again. If every number is 2 or more, at most two neighbours are spoiled. A row of 1s (11 11 11) has no 0 to find the place by, so the mistake can travel through it."}</T>
            <T variant="caption" tone="faint">
              {"The numbers here start 1, 2, 3, 5: the usual list with the first 1 left out. The code is good when small numbers are common; it has no word for 0. If one bit is lost or added the reader also recovers, but that is not shown."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="zeckendorf" />
      </Stack>
    </Screen>
  );
}
