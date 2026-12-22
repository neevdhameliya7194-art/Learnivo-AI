import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Text as SvgText } from 'react-native-svg';
import { CHOMSKY_TYPES, parseChomsky, showForm, showChomskyRule, solveChomsky, type ChomskyResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'aⁿbⁿcⁿ', rules: 'S -> aSBC | aBC\nCB -> BC\naB -> ab\nbB -> bb\nbC -> bc\ncC -> cc', word: 'aabbcc' },
  { label: 'aⁿbⁿ', rules: 'S -> aSb | ε', word: 'aaabbb' },
  { label: 'Right-linear', rules: 'S -> aS | bA\nA -> bA | ε', word: 'aabb' },
  { label: 'Left and right mixed', rules: 'S -> aA\nA -> Sb | b', word: 'aabb' },
  { label: 'A shrinking rule', rules: 'S -> aAb\naA -> aaAb | a\nA -> b', word: 'aabb' },
];

/** The four classes as ovals inside each other, with this grammar's own class filled. */
function Hierarchy({ r, width }: { r: ChomskyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 420);
  const cx = width / 2;
  const bottom = 236;
  return (
    <Svg width={width} height={244}>
      {CHOMSKY_TYPES.slice()
        .reverse()
        .map((t) => {
          const ry = 116 - t.type * 27;
          const rx = (w / 2 - 4) * (1 - t.type * 0.15);
          const mine = t.type === r.type;
          const cy = bottom - ry - t.type * 3;
          return (
            <G key={t.type}>
              <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={mine ? c.accent : c.card} fillOpacity={mine ? 0.3 : 1} stroke={mine ? c.accent : c.textMuted} strokeWidth={mine ? 3 : 1.4} />
              <SvgText x={cx} y={cy - ry + (t.type === 3 ? 33 : 26)} fontSize={13} fontWeight={mine ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {`${mine ? '● ' : ''}Type ${t.type} ${t.name.toLowerCase()}`}
              </SvgText>
              {t.type === 3 ? (
                <SvgText x={cx} y={cy - ry + 51} fontSize={12} textAnchor="middle" fill={c.text}>
                  e.g. a*b*
                </SvgText>
              ) : null}
            </G>
          );
        })}
    </Svg>
  );
}

export default function ChomskyLab() {
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ rules: e0.rules, word: e0.word });
  const [width, setWidth] = useState(320);
  const parsed = parseChomsky(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChomskyResult>(() => solveChomsky(parseChomsky(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveChomsky(parsed.values));
  const r = last;
  const info = CHOMSKY_TYPES.find((t) => t.type === r.type)!;

  return (
    <Screen title="Chomsky hierarchy" subtitle="Which of the four types is a grammar, and which rule decides it?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.rules === x.rules && f.word === x.word} onPress={() => setF({ rules: x.rules, word: x.word })} testID={`ch-example-${i}`} />
              ))}
            </Row>
            <Input label="Rules, the start variable first" value={f.rules} onChangeText={(rules) => setF({ ...f, rules })} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="none" testID="ch-rules" />
            <Input label="Word to make (optional)" value={f.word} onChangeText={(word) => setF({ ...f, word })} autoCorrect={false} autoCapitalize="none" testID="ch-word" />
            <T variant="caption" tone="faint">
              Capital letters are variables, everything else is a terminal. Write | between alternatives and ε or eps for the empty word.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ch-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ch-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ch-reason">
              {r.reason}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Four classes, each inside the next: regular, context-free, context-sensitive, unrestricted. This grammar is type ${r.type}, ${info.name.toLowerCase()}.`}
            >
              <Hierarchy r={r} width={width} />
            </View>
            <T variant="small">
              Languages of this type are accepted by a {info.machine}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rule by rule</T>
            {r.rules.map((x, i) => {
              const blocks = r.blockers.includes(showChomskyRule(x));
              return (
                <View key={i} testID="ch-rule">
                  <T variant="mono">{`${showChomskyRule(x)}   ${blocks ? '◀ ' : ''}type ${x.type}`}</T>
                  <T variant="caption" tone="muted">
                    {x.why}
                  </T>
                </View>
              );
            })}
            <T variant="caption" tone="faint">
              The type beside a rule is the highest it allows. ◀ marks the rules that decide the grammar’s type.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Making a word</T>
            <T variant="small" testID="ch-word-line">
              {r.wordLine}
            </T>
            {r.derivation?.map((d, i) => (
              <T key={i} variant="mono" testID="ch-step">
                {`${i ? '⇒ ' : '  '}${showForm(d.form)}${d.rule ? `   by ${d.rule}` : ''}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Type 3: A → wB or A → w (one side only)\nType 2: A → anything\nType 1: left side never longer than right\nType 0: at least one variable on the left'}
            </T>
            <T variant="small">Every type 3 grammar is also type 2, and so on outwards, apart from the care that ε needs in type 1. A grammar gets the highest number that all its rules allow.</T>
            <T variant="small">The type belongs to the grammar. Its language may be simpler: S → aSa | a is type 2, but the words are just an odd number of a’s, which a regular grammar can also make.</T>
            <T variant="caption" tone="faint">
              Here w is any string of terminals; stricter books allow only one terminal in a type 3 rule. Type 1 is taken in its “never shorter” form, which gives the same languages as rules with a fixed context. The search covers words of up to 9 symbols.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chomsky" />
      </Stack>
    </Screen>
  );
}
