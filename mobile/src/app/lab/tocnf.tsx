import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseToCnf, solveToCnf, type ToCnfResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: S → ASA | aB', grammar: 'S -> ASA | aB\nA -> B | S\nB -> b | ε' },
  { label: 'aⁿbⁿ with ε', grammar: 'S -> aSb | ε' },
  { label: 'Useless symbols', grammar: 'S -> AB | a\nA -> b\nB -> C\nC -> Cc' },
  { label: 'Long bodies', grammar: 'S -> aAbB | ab\nA -> aA | a\nB -> bB | b' },
];

const SHORT: Record<string, string> = { given: 'Given', start: 'Start', eps: 'ε', unit: 'Unit', useless: 'Useless', term: 'Terms', bin: 'Binary' };

/** One bar per stage: how many rules the grammar has after it, with the current stage highlighted. */
function StageBars({ r, index, width }: { r: ToCnfResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 440));
  const h = 170;
  const top = 22;
  const base = h - 30;
  const n = r.stages.length;
  const slot = (w - 16) / n;
  const most = Math.max(1, ...r.stages.map((s) => s.ruleCount));
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={8} y1={base} x2={w - 8} y2={base} stroke={c.border} strokeWidth={1.5} />
        {r.stages.map((s, i) => {
          const bh = ((base - top) * s.ruleCount) / most;
          const x = 8 + i * slot + slot * 0.18;
          const bw = slot * 0.64;
          const now = i === index;
          const col = now ? c.accent : i < index ? c.secondary : c.border;
          return (
            <G key={s.key}>
              <Rect x={x} y={base - bh} width={bw} height={Math.max(bh, 1)} rx={4} fill={col} fillOpacity={now ? 0.45 : 0.25} stroke={col} strokeWidth={now ? 2.5 : 1} />
              <SvgText x={x + bw / 2} y={base - bh - 6} fontSize={12} fontWeight={now ? 'bold' : 'normal'} fill={c.text} textAnchor="middle">
                {String(s.ruleCount)}
              </SvgText>
              <SvgText x={x + bw / 2} y={base + 16} fontSize={10} fontWeight={now ? 'bold' : 'normal'} fill={c.text} textAnchor="middle">
                {SHORT[s.key] ?? s.key}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ToCnfLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [grammar, setGrammar] = useState(e0.grammar);
  const [width, setWidth] = useState(320);
  const parsed = parseToCnf(grammar);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ToCnfResult>(() => solveToCnf(parseToCnf(e0.grammar).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveToCnf(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify(r.input));
  const stage = r.stages[s.index]!;
  const final = r.stages[r.stages.length - 1]!;

  return (
    <Screen title="Chomsky normal form" subtitle="Convert any context-free grammar to Chomsky normal form one stage at a time: new start, ε-rules, unit rules, useless symbols, terminals and long bodies." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={grammar === e.grammar} onPress={() => setGrammar(e.grammar)} testID={`tc-example-${i}`} />
              ))}
            </Row>
            <Input label="Grammar, one rule per line" value={grammar} onChangeText={setGrammar} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="tc-grammar" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Capital letters are variables; small letters and digits are terminals. Write ε, eps or # for the empty string. The first rule gives the start symbol. Up to 8 variables, 16 alternatives and 5 symbols in a body.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View>
              {final.lines.map((l) => (
                <T key={l} variant="mono" testID="tc-final">
                  {l}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Stage by stage</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Number of rules after each stage: ${r.stages.map((x) => `${x.title} ${x.ruleCount}`).join(', ')}. Now showing: ${stage.title}.`}
            >
              <StageBars r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="This stage" />
              <LegendItem color={c.secondary} mark="▮" label="Done" />
              <LegendItem color={c.border} mark="▮" label="Still to come" />
            </Row>
            <StepControls s={s} note={`${stage.title}. ${stage.note}`} />
            <View style={{ backgroundColor: c.cardAlt, borderRadius: 10, padding: space.sm }}>
              <T variant="caption" tone="muted">
                {`After “${stage.title}” (${stage.ruleCount} rule${stage.ruleCount === 1 ? '' : 's'})`}
              </T>
              {stage.lines.length ? (
                stage.lines.map((l) => (
                  <T key={l} variant="mono" testID="tc-stage-line">
                    {l}
                  </T>
                ))
              ) : (
                <T variant="small" testID="tc-stage-line">
                  (no rules)
                </T>
              )}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What was found</T>
            <T variant="small" testID="tc-nullable">
              Nullable variables: {r.nullable.length ? r.nullable.join(', ') : 'none'}.
            </T>
            <T variant="small" testID="tc-units">
              Unit pairs: {r.unitPairs.length ? r.unitPairs.join(', ') : 'none'}.
            </T>
            <T variant="small" testID="tc-removed">
              Useless variables removed: {r.removed.length ? r.removed.join(', ') : 'none'}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'In Chomsky normal form every rule is A → BC or A → a, and only the start symbol may have → ε, when it never appears on a right side.'}</T>
            <T variant="small">{'The order matters: remove ε-rules before unit rules (leaving symbols out can create new unit rules), and remove non-generating symbols before unreachable ones.'}</T>
            <T variant="small">{'A string of length n ≥ 1 always has a derivation of exactly 2n − 1 steps in Chomsky normal form, which is what the CYK algorithm relies on.'}</T>
            <T variant="caption" tone="faint">
              {'New names follow Sipser: S0 for the new start, Ta for the terminal a and X1, X2… for chains. Equal tails share one chain variable, so another textbook may get a few more rules for the same language. Rules that become duplicates are written once.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tocnf" />
      </Stack>
    </Screen>
  );
}
