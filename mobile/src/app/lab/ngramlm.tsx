import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { NGRAMLM_EXAMPLES, fmtNgramLm, ngramLmShow, parseNgramLm, solveNgramLm, type NgramLmFields, type NgramLmResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const ROW = 32;
const LEFT = 104;

/** What the model expects next, with the word that really came marked. */
function Next({ r, at }: { r: NgramLmResult; at: number }) {
  const { c } = useTheme();
  const step = r.steps[at]!;
  const wide = W - LEFT - 62;
  return (
    <Svg width={W} height={step.next.length * ROW + 4}>
      <G>
        {step.next.map((q, i) => {
          const y = i * ROW + 2;
          const here = q.word === step.word;
          return (
            <G key={q.word}>
              <SvgText x={LEFT - 8} y={y + 18} fontSize={12.5} fontWeight={here ? '700' : '400'} textAnchor="end" fill={c.text}>
                {`${here ? '▸ ' : ''}${ngramLmShow(q.word)}`}
              </SvgText>
              <Rect x={LEFT} y={y + 5} width={wide} height={18} rx={5} fill={c.textMuted} fillOpacity={0.1} />
              {q.p > 0 ? <Rect x={LEFT} y={y + 5} width={Math.max(2, wide * q.p)} height={18} rx={Math.min(5, (wide * q.p) / 2)} fill={here ? c.accent : c.secondary} fillOpacity={here ? 1 : 0.55} /> : null}
              <SvgText x={W - 4} y={y + 18} fontSize={12} textAnchor="end" fill={c.text}>
                {fmtNgramLm(Number(q.p.toPrecision(3)))}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = NGRAMLM_EXAMPLES[0]!.fields;

export default function NgramLmLab() {
  const { c } = useTheme();
  const [t, setT] = useState<NgramLmFields>(START);
  const parsed = parseNgramLm(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NgramLmResult>(() => solveNgramLm(parseNgramLm(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNgramLm(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const show = ngramLmShow;

  return (
    <Screen title="Bigram language model" subtitle="Count which word follows which, then ask how surprising a new sentence is." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {NGRAMLM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`ngl-example-${i}`} />
              ))}
            </Row>
            <Input label="Training sentences, one on each line" value={t.text} onChangeText={(text) => setT({ ...t, text })} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="ngl-text" />
            <Input label="Sentence to test" value={t.test} onChangeText={(test) => setT({ ...t, test })} autoCorrect={false} autoCapitalize="none" testID="ngl-test" />
            <Row wrap gap={space.xs}>
              <Chip label="No smoothing" selected={!t.smooth} onPress={() => setT({ ...t, smooth: false })} testID="ngl-plain" />
              <Chip label="Add-k smoothing" selected={t.smooth} onPress={() => setT({ ...t, smooth: true })} testID="ngl-smooth" />
            </Row>
            {t.smooth ? <Input label="k" value={t.k} onChangeText={(k) => setT({ ...t, k })} keyboardType="decimal-pad" testID="ngl-k" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ngl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ngl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ngl-after">{`What comes after ${show(now.before)}?`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Likeliest next words after ${show(now.before)}: ${now.next.map((q) => `${show(q.word)} ${fmtNgramLm(q.p)}`).join(', ')}. The sentence goes on with ${show(now.word)}.`}>
              <Next r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▸" label="the word in the sentence" />
              <LegendItem color={c.secondary} mark="■" label="other likely words" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The whole sentence</T>
            <MonoTable label="Every pair of the test sentence" header={['after', 'comes', 'pair', 'first', 'P']} rows={r.steps.map((q) => [show(q.before), show(q.word), String(q.pair), String(q.times), fmtNgramLm(q.p)])} testID="ngl-table" />
            <T variant="small">{`The model can predict ${r.vocabulary.length} things: ${r.vocabulary.length - 2} words, the end of the sentence, and an unknown word.`}</T>
            {r.unknown.length ? <T variant="small" testID="ngl-unknown">{`Not in the training text: ${r.unknown.join(', ')}. Such words are treated as (unknown).`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"P(w | h) = count(h w) / count(h)\nadd-k: (count(h w) + k) / (count(h) + k·V)\nperplexity = (P₁ · P₂ · … · P_N)^(−1/N)"}
            </T>
            <T variant="small">{"Low perplexity means little surprise. A model that always gives the right word probability 1 has perplexity 1; one that only guesses among V words has perplexity V."}</T>
            <T variant="small">{"A pair that never occurred gets probability 0, and one zero wipes out the whole product. Smoothing takes a little from the pairs that were seen and gives it to all others."}</T>
            <T variant="small">{"With little text, add-one takes far too much. A smaller k is often better; choose it on sentences kept aside, not on the training text."}</T>
            <T variant="small">{"Large language models are judged with the same measure. They look back over thousands of words instead of one."}</T>
            <T variant="caption" tone="faint">
              {"Only one word of history is used, so the model has no idea of grammar or meaning. Books differ in whether V includes the end mark and the unknown word, which changes smoothed values a little. Compare perplexities only between models with the same vocabulary."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ngramlm" />
      </Stack>
    </Screen>
  );
}
