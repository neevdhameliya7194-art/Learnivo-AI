import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { BEAMSRCH_EXAMPLES, beamsrchScore, fmtBeamsrch, parseBeamsrch, solveBeamsrch, type BeamsrchFields, type BeamsrchResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The openings kept so far: one column for each step, joined to the opening they grew from. */
function Tree({ r, at }: { r: BeamsrchResult; at: number }) {
  const { c } = useTheme();
  const wide = Math.min(70, 296 / r.steps.length);
  const box = Math.min(wide - 8, 48);
  const rows = Math.max(...r.steps.map((s) => s.kept));
  const X = (s: number) => 2 + s * wide;
  const Y = (i: number) => 6 + i * 44;
  const kept = r.steps.map((s) => s.tried.slice(0, s.kept));
  return (
    <Svg width={Math.max(140, r.steps.length * wide + 2)} height={Y(rows)}>
      <G>
        {kept.slice(0, at + 1).map((col, s) =>
          col.map((x, i) => {
            const from = s === 0 ? -1 : kept[s - 1]!.findIndex((y) => !y.done && y.words.join(' ') === (x.done ? x.words : x.words.slice(0, -1)).join(' '));
            const color = x.done ? c.success : s === at ? c.accent : c.secondary;
            return (
              <G key={`${s}-${i}`}>
                {from >= 0 ? <Line x1={X(s - 1) + box} y1={Y(from) + 17} x2={X(s)} y2={Y(i) + 17} stroke={c.text} strokeWidth={1.4} /> : null}
                <Rect x={X(s)} y={Y(i)} width={box} height={34} rx={5} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={1.6} />
                <SvgText x={X(s) + box / 2} y={Y(i) + 14} fontSize={11} textAnchor="middle" fill={c.text}>
                  {x.done ? 'END' : x.words.at(-1)!}
                </SvgText>
                <SvgText x={X(s) + box / 2} y={Y(i) + 28} fontSize={11} textAnchor="middle" fill={c.text}>
                  {String(Number(x.p.toPrecision(2)))}
                </SvgText>
              </G>
            );
          }),
        )}
      </G>
    </Svg>
  );
}

const START = BEAMSRCH_EXAMPLES[0]!.fields;

export default function BeamSearchLab() {
  const { c } = useTheme();
  const [t, setT] = useState<BeamsrchFields>(START);
  const parsed = parseBeamsrch(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BeamsrchResult>(() => solveBeamsrch(parseBeamsrch(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBeamsrch(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const f = fmtBeamsrch;

  return (
    <Screen title="Beam search" subtitle="How a language model picks a whole sentence, not just the next word." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BEAMSRCH_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`bms-example-${k}`} />
              ))}
            </Row>
            <Input label="What can follow each word, with its chance" value={t.model} onChangeText={(v) => setT({ ...t, model: v })} multiline autoCapitalize="none" autoCorrect={false} testID="bms-model" />
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Openings kept (1 to 5)" value={t.width} onChangeText={(v) => setT({ ...t, width: v })} keyboardType="number-pad" testID="bms-width" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Most words (1 to 5)" value={t.most} onChangeText={(v) => setT({ ...t, most: v })} keyboardType="number-pad" testID="bms-most" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Length rule (0 to 1)" value={t.power} onChangeText={(v) => setT({ ...t, power: v })} keyboardType="decimal-pad" testID="bms-power" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bms-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bms-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bms-greedy">{`${r.greedy ? `Always taking the likeliest next word gives “${r.greedy.words.join(' ')}” (${f(r.greedy.p)}).` : 'Always taking the likeliest next word never reaches END in time.'} The beam looked at ${r.work} openings.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Step ${step.step}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Openings kept at step ${step.step}: ${step.tried.slice(0, step.kept).map((x) => `${x.words.join(' ')}${x.done ? ', finished' : ''}`).join('; ')}.`} style={{ alignItems: 'center' }}>
              <Tree r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▮" label="kept now" />
              <LegendItem color={c.secondary} mark="▮" label="kept before" />
              <LegendItem color={c.success} mark="▮" label="finished" />
            </Row>
            <StepControls s={s} note={step.note} />
            <MonoTable label={`Openings tried at step ${step.step}`} header={['Opening', 'Chance', '']} rows={step.tried.map((x, i) => [[...x.words, ...(x.done ? ['END'] : [])].join(' '), f(x.p), i < step.kept ? 'keep' : 'drop'])} testID="bms-tried" />
          </Stack>
        </Card>

        {r.finished.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Finished sentences</T>
              <MonoTable label="Finished sentences, best first" header={['Sentence', 'Chance', 'Score']} rows={r.finished.map((x) => [x.words.join(' '), f(x.p), f(beamsrchScore(x, r.input.power))])} testID="bms-done" />
              <T variant="small">{r.input.power ? `Score = ln(chance) ÷ words^${f(r.input.power)}. The highest score wins.` : 'Score = ln(chance). The highest score wins.'}</T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The likeliest next word can lead into a weak sentence. Keeping a few openings alive gives a second chance to the ones that start slowly.'}</T>
            <T variant="small">{'A beam of one is the greedy choice. A wider beam costs more work, and it can still miss the best sentence.'}</T>
            <T variant="small">{'Each word multiplies the chance by a number below 1, so short sentences win. Dividing the logarithm by the length evens this out.'}</T>
            <T variant="caption" tone="faint">
              {'In this small model a word depends only on the one before it. A real language model looks at the whole text and has tens of thousands of words. Finished sentences take a place in the beam at the step where they end.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="beamsrch" />
      </Stack>
    </Screen>
  );
}
