import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { earleyItemText, parseEarley, solveEarley, type EarleyItem, type EarleyResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Expression', grammar: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', text: 'id + id * id' },
  { label: 'Mistake', grammar: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', text: 'id + * id' },
  { label: 'Ambiguous', grammar: 'S -> S S | a', text: 'a a a' },
  { label: 'Empty rule', grammar: 'S -> a S b | eps', text: 'a a b b' },
  { label: 'Palindrome', grammar: 'P -> a P a | b P b | a | b | eps', text: 'a b b a' },
];

const MARK: Record<EarleyItem['how'], string> = { start: 'P', predict: 'P', scan: 'S', complete: 'C', empty: 'C' };

/** The input with the place that has been reached, and the items of the set for that place. */
function Drawing({ r, step, width }: { r: EarleyResult; step: number; width: number }) {
  const { c } = useTheme();
  const { symbols, grammar } = r.input;
  const i = r.frames[step]!.set;
  const items = r.sets[i]!;
  const colour = { P: c.secondary, S: c.warning, C: c.accent } as Record<string, string>;
  const cw = Math.min(46, (width - 4) / Math.max(1, symbols.length));
  const top = 78;
  const row = 27;
  return (
    <Svg width={width} height={top + 24 + items.length * row}>
      <SvgText x={2} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        {symbols.length ? 'The input' : 'The input is empty'}
      </SvgText>
      {symbols.map((x, k) => {
        const read = k < i;
        const bad = !r.accepted && k === r.stuck && i === r.stuck;
        return (
          <G key={k}>
            <Rect x={2 + k * cw + 1} y={22} width={cw - 2} height={30} rx={5} fill={bad ? c.danger : read ? c.accent : c.card} fillOpacity={bad || read ? 0.18 : 1} stroke={bad ? c.danger : read ? c.accent : c.textMuted} strokeWidth={bad || k === i - 1 ? 3 : 1.2} />
            <SvgText x={2 + k * cw + cw / 2} y={42} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={2} y={top} fontSize={12} fontWeight="700" fill={c.text}>
        {`Set ${i}`}
      </SvgText>
      <SvgText x={width - 4} y={top} fontSize={12} textAnchor="end" fill={c.text}>
        began in set
      </SvgText>
      {items.map((x, k) => {
        const mark = MARK[x.how];
        const y = top + 10 + k * row;
        const full = x.dot === grammar.productions[x.production]!.rhs.length;
        return (
          <G key={k}>
            <Rect x={1} y={y} width={width - 2} height={row - 4} rx={5} fill={colour[mark]} fillOpacity={0.12} stroke={colour[mark]} strokeWidth={full ? 2.5 : 1} />
            <SvgText x={9} y={y + 16} fontSize={12} fontWeight="700" fill={c.text}>
              {mark}
            </SvgText>
            <SvgText x={30} y={y + 16} fontSize={13} fontWeight={full ? '700' : '400'} fill={c.text}>
              {earleyItemText(grammar, x)}
            </SvgText>
            <SvgText x={width - 12} y={y + 16} fontSize={13} textAnchor="end" fill={c.text}>
              {x.from}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function EarleyLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseEarley(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EarleyResult>(() => solveEarley(parseEarley(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEarley(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;

  return (
    <Screen title="Earley parsing" subtitle="Follow every possible reading at once, and never go back." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ea-example-${i}`} />
              ))}
            </Row>
            <Input label="Grammar, one nonterminal on each line" value={f.grammar} onChangeText={(grammar) => setF({ ...f, grammar })} multiline autoCorrect={false} autoCapitalize="none" testID="ea-grammar" />
            <Input label="Input" value={f.text} onChangeText={(text) => setF({ ...f, text })} autoCorrect={false} autoCapitalize="none" testID="ea-text" />
            <T variant="caption" tone="faint">
              The first nonterminal is the start symbol. Write eps for the empty string.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ea-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ea-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Set ${now.set}, after ${now.set} of ${r.input.symbols.length} symbols: ${r.sets[now.set]!.map((x) => `${earleyItemText(r.input.grammar, x)} from ${x.from}`).join('; ')}.`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="P" label="predicted, or the start" />
              <LegendItem color={c.warning} mark="S" label="scanned" />
              <LegendItem color={c.accent} mark="C" label="completed" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ea-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'A → α · β (j) in set i means:\nα was found in the input from j to i'}
            </T>
            <T variant="small">Left recursion is no problem, because the same item is never added twice.</T>
            <T variant="small">An unambiguous grammar takes at most about n² steps and any other one n³. Most programming languages need only about n.</T>
            <T variant="small">When a symbol cannot be read, the dots of the last set say what could have come. That gives good error messages.</T>
            <T variant="caption" tone="faint">
              Up to 12 productions and 10 input symbols. The chart answers yes or no; building the parse trees from it is a further step. A nonterminal that can be empty is passed over at once when it is predicted, so that no completion is missed.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="earley" />
      </Stack>
    </Screen>
  );
}
