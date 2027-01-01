import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { CMS_EXAMPLES, parseCms, solveCms, type CmsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { width: string; depth: string; words: string; query: string };

/** The counters after one word: one row for each hash. */
function Counters({ r, at, width }: { r: CmsResult; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const step = r.steps[at]!;
  const cell = (w - 30) / r.input.width;
  return (
    <Svg width={w} height={step.table.length * 44 + 22}>
      <G>
        {step.table[0]!.map((_, j) => (
          <SvgText key={j} x={28 + (j + 0.5) * cell} y={13} fontSize={11} textAnchor="middle" fill={c.text}>
            {j}
          </SvgText>
        ))}
        {step.table.map((row, i) => (
          <G key={i}>
            <SvgText x={2} y={44 * i + 44} fontSize={12} fill={c.text}>
              {`h${i + 1}`}
            </SvgText>
            {row.map((v, j) => {
              const up = step.cells[i] === j;
              const asked = r.queryCells[i] === j;
              return (
                <G key={j}>
                  <Rect x={29 + j * cell} y={44 * i + 20} width={cell - 3} height={36} rx={4} fill={up ? c.accent : c.cardAlt} fillOpacity={up ? 0.28 : 1} stroke={asked ? c.secondary : up ? c.accent : c.border} strokeWidth={asked ? 3 : 1.4} />
                  <SvgText x={28 + (j + 0.5) * cell} y={44 * i + 43} fontSize={14} fontWeight={up || asked ? '700' : '400'} textAnchor="middle" fill={c.text}>
                    {v}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ width: e.width, depth: e.depth, words: e.words, query: e.query });
const START = pickFields(CMS_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string; wide?: boolean }[] = [
  { key: 'width', label: 'Counters (2 to 12)' },
  { key: 'depth', label: 'Rows (1 to 4)' },
  { key: 'words', label: 'Words in the order they arrive', wide: true },
  { key: 'query', label: 'Word to ask about' },
];

export default function CountMinLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseCms(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CmsResult>(() => solveCms(parseCms(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCms(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const { query, words, depth } = r.input;

  return (
    <Screen title="Count-min sketch" subtitle="Count what goes past in a few small counters, without keeping a list of every word." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CMS_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`cm-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: x.wide ? 280 : 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`cm-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Word by word</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Counters after ${s.index + 1} words. ${step.table.map((row, i) => `Row ${i + 1}: ${row.join(', ')}`).join('. ')}.`} style={{ alignItems: 'center' }}>
              <Counters r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="+1" label="raised by this word" />
              <LegendItem color={c.secondary} mark="□" label={`counters of “${query}”`} />
            </Row>
            <StepControls s={s} note={`“${step.word}” arrives. ${step.cells.map((j, i) => `h${i + 1} picks counter ${j}`).join(', ')}. Each goes up by 1.`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Asking the sketch</T>
            <T variant="small" testID="cm-asked">{`“${query}” uses ${r.queryCells.map((j, i) => `counter ${j} in row ${i + 1}`).join(', ')}. After all ${words.length} words they hold ${r.queryValues.join(', ')}. The smallest is ${r.estimate}.`}</T>
            <MonoTable label="Real count and estimate for every word" header={['word', 'real', 'sketch', 'too high by']} rows={r.counts.map((x) => [x.word, String(x.real), String(x.estimate), String(x.estimate - x.real)])} testID="cm-table" />
            <T variant="small" testID="cm-bound">{`With random hashes, an estimate is at most ${Number(r.bound.toPrecision(3))} too high (e × ${words.length} ÷ ${r.input.width}) with a chance of at least ${Math.floor(r.confidence * 1000) / 10}% (1 − e^−${depth}).`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'add x:  row i, counter hᵢ(x) goes up by 1\nask x:  smallest of its counters'}
            </T>
            <T variant="small">{'The answer is never too low. It is too high when other words land on all of the same counters.'}</T>
            <T variant="small">{'More counters in a row make the error smaller. More rows make a bad error rarer.'}</T>
            <T variant="small">{'The size stays the same however many words go past. Routers and databases use it to find heavy hitters: the few items that make up most of the traffic.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: words are only added, never removed. The hashes here are simple fixed ones, so that you can check them; real systems pick them at random.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cmsketch" />
      </Stack>
    </Screen>
  );
}
