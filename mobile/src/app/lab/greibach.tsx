import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseGreibach, solveGreibach, type GreibachResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'S → AA | a, A → SS | b', grammar: 'S -> AA | a\nA -> SS | b', word: 'babb' },
  { label: 'Left recursion', grammar: 'S -> Sa | Sb | c', word: 'cabba' },
  { label: 'aⁿbⁿ', grammar: 'S -> aSb | ab', word: 'aaabbb' },
  { label: 'Sums and products', grammar: 'E -> EpT | TmF | x\nT -> TmF | x\nF -> x', word: 'xpxmx' },
];

/** The leftmost derivation: each row has one more letter fixed on the left. */
function Derivation({ r, width }: { r: GreibachResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.word.length;
  const cell = Math.min(44, (width - 8) / n);
  const rowH = 50;
  return (
    <Svg width={width} height={r.derivation!.length * rowH + 4}>
      {r.derivation!.map((step, i) => (
        <G key={i}>
          <SvgText x={4} y={i * rowH + 13} fontSize={12} fill={c.text}>
            {`${i + 1}. ${step.rule}`}
          </SvgText>
          {[...step.done, ...step.rest].map((sym, j) => {
            const letter = j < step.done.length;
            const col = letter ? c.accent : c.secondary;
            return (
              <G key={j}>
                <Rect x={4 + j * cell} y={i * rowH + 18} width={cell - 3} height={26} rx={5} fill={col} fillOpacity={j === i ? 0.4 : 0.14} stroke={col} strokeWidth={j === i ? 2.4 : 1} />
                <SvgText x={4 + j * cell + (cell - 3) / 2} y={i * rowH + 36} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {sym}
                </SvgText>
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

export default function GreibachLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [grammar, setGrammar] = useState(e0.grammar);
  const [word, setWord] = useState(e0.word);
  const [width, setWidth] = useState(320);
  const parsed = parseGreibach(grammar, word);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GreibachResult>(() => solveGreibach(parseGreibach(e0.grammar, e0.word).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGreibach(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify([r.input.variables, r.input.rules]));
  const stage = r.stages[s.index]!;

  return (
    <Screen title="Greibach normal form" subtitle="Rewrite a grammar so that every rule starts with a letter. Each step of a derivation then reads one letter." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={grammar === e.grammar && word === e.word}
                  onPress={() => {
                    setGrammar(e.grammar);
                    setWord(e.word);
                  }}
                  testID={`gn-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Grammar, one rule per line" value={grammar} onChangeText={setGrammar} multiline numberOfLines={4} autoCorrect={false} autoCapitalize="none" testID="gn-grammar" />
            <Input label="A word to derive" value={word} onChangeText={setWord} autoCorrect={false} autoCapitalize="none" testID="gn-word" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Capital letters are variables; small letters and digits are terminals. The first rule gives the start symbol. No ε-rules or unit rules.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View>
              {r.lines.map((l) => (
                <T key={l} variant="mono" testID="gn-final">
                  {l}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Deriving ${r.input.word}`}</T>
            {r.derivation ? (
              <>
                <View
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`Leftmost derivation of ${r.input.word}: ${r.derivation.map((d) => `${d.rule} gives ${[d.done, ...d.rest].join(' ')}`).join('; ')}.`}
                >
                  <Derivation r={r} width={width} />
                </View>
                <Row wrap gap={space.sm}>
                  <LegendItem color={c.accent} mark="a" label="Letter already read" />
                  <LegendItem color={c.secondary} mark="A" label="Variable still to replace" />
                </Row>
              </>
            ) : (
              <T variant="small" testID="gn-none">
                Every way of matching the word letter by letter was tried, and none finishes. The word is not in the language.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The conversion</T>
            <StepControls s={s} note={`${stage.title}. ${stage.note}`} />
            <View style={{ backgroundColor: c.cardAlt, borderRadius: radius.md, padding: space.sm }}>
              <T variant="caption" tone="muted">
                {`${stage.ruleCount} rule${stage.ruleCount === 1 ? '' : 's'} now`}
              </T>
              {stage.lines.map((l) => (
                <T key={l} variant="mono" testID="gn-stage-line">
                  {l}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Every rule:  A → a B₁ B₂ … Bₖ   (k ≥ 0)\nA → Aα | β   becomes\nA → β | βA′     A′ → α | αA′'}
            </T>
            <T variant="small">A word of n letters takes exactly n steps, because each step adds one letter. In Chomsky normal form it takes 2n − 1.</T>
            <T variant="small">There is no left recursion left, so a top-down parser cannot loop. A pushdown automaton can be read straight off the rules: on input a, replace A on the stack by B₁B₂…Bₖ.</T>
            <T variant="caption" tone="faint">
              A grammar has many Greibach normal forms. The result depends on the order of the variables, here the order you write them, and on the method, so a textbook may show different rules for the same language. The number of rules can grow very fast.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="greibach" />
      </Stack>
    </Screen>
  );
}
