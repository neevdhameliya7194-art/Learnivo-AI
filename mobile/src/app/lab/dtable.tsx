import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { decTableTestCase, parseDecisionTable, showDecTableRule, solveDecisionTable, type DecTableResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  {
    label: 'Cash machine',
    conditions: 'c: card valid?\np: PIN correct?\nb: balance enough?\nl: within daily limit?',
    actions: 'Reject card: ~c\nAsk PIN again: c & ~p\nDispense cash: c & p & b & l\nRefuse amount: c & p & (~b | ~l)',
  },
  { label: 'Shop discount', conditions: 'm: member?\nb: bill at least 1000?\nc: has a coupon?', actions: '10% off: m & b\n5% off: (m & ~b) | (~m & c)\nFree delivery: b' },
  { label: 'Login (with a gap)', conditions: 'u: username valid?\np: password valid?', actions: 'Show home page: u & p\nWrong password message: u & ~p' },
];

const tf = (v: boolean | null) => (v === null ? '−' : v ? 'T' : 'F');

/** The full table: one column per rule, the columns of the collapsed rule being shown are lit. */
function TableGrid({ r, shown, width }: { r: DecTableResult; shown: number; width: number }) {
  const { c } = useTheme();
  const n = r.input.conditions.length;
  const m = r.input.actions.length;
  const cols = r.full.length;
  const w = Math.max(280, Math.min(width, 620));
  const left = 34;
  const cw = (w - left - 4) / cols;
  const ch = 22;
  const rows = 1 + n + m + 1;
  const h = rows * ch + 8;
  const group = (k: number) => r.collapsed.findIndex((x) => x.covers.includes(k));
  const lit = new Set(r.collapsed[shown]?.covers ?? []);
  const X = (j: number) => left + j * cw;
  const Y = (i: number) => 4 + i * ch;
  const fs = cw < 16 ? 9 : 11;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.full.map((rule, j) =>
          lit.has(j + 1) ? <Rect key={`hl${j}`} x={X(j) + 1} y={Y(0)} width={cw - 2} height={rows * ch} rx={4} fill={c.accent} fillOpacity={0.2} stroke={c.accent} strokeWidth={1.5} /> : null,
        )}
        <SvgText x={4} y={Y(0) + 15} fontSize={10} fill={c.text}>
          Rule
        </SvgText>
        {r.input.conditions.map((cond, i) => (
          <SvgText key={`cl${i}`} x={4} y={Y(1 + i) + 15} fontSize={11} fill={c.text}>
            {cond.letter}
          </SvgText>
        ))}
        {r.input.actions.map((_, i) => (
          <SvgText key={`al${i}`} x={4} y={Y(1 + n + i) + 15} fontSize={11} fill={c.text}>
            {`A${i + 1}`}
          </SvgText>
        ))}
        <SvgText x={4} y={Y(1 + n + m) + 15} fontSize={10} fill={c.text}>
          Test
        </SvgText>
        <Line x1={2} y1={Y(1 + n)} x2={w - 2} y2={Y(1 + n)} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={2} y1={Y(1 + n + m)} x2={w - 2} y2={Y(1 + n + m)} stroke={c.textFaint} strokeWidth={1} />
        {r.full.map((rule, j) => {
          const cx = X(j) + cw / 2;
          const none = !rule.actions.some(Boolean);
          return (
            <G key={`col${j}`}>
              <SvgText x={cx} y={Y(0) + 15} fontSize={fs} fill={c.text} textAnchor="middle">
                {String(j + 1)}
              </SvgText>
              {rule.values.map((v, i) => (
                <G key={`v${i}`}>
                  {v ? <Rect x={X(j) + 2} y={Y(1 + i) + 2} width={cw - 4} height={ch - 4} rx={3} fill={c.secondary} fillOpacity={0.22} /> : null}
                  <SvgText x={cx} y={Y(1 + i) + 15} fontSize={fs} fill={c.text} textAnchor="middle">
                    {tf(v)}
                  </SvgText>
                </G>
              ))}
              {rule.actions.map((a, i) => (
                <SvgText key={`a${i}`} x={cx} y={Y(1 + n + i) + 15} fontSize={fs} fill={c.text} textAnchor="middle">
                  {a ? 'X' : none && i === 0 ? '!' : ''}
                </SvgText>
              ))}
              <SvgText x={cx} y={Y(1 + n + m) + 15} fontSize={fs} fill={c.text} textAnchor="middle" fontWeight="bold">
                {String(group(j + 1) + 1)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function DecisionTableLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [conditions, setConditions] = useState(e0.conditions);
  const [actions, setActions] = useState(e0.actions);
  const [width, setWidth] = useState(320);
  const parsed = parseDecisionTable(conditions, actions);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DecTableResult>(() => solveDecisionTable(parseDecisionTable(e0.conditions, e0.actions).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDecisionTable(parsed.values));
  const r = last;
  const s = useStepper(r.collapsed.length, JSON.stringify(r.input));
  const rule = r.collapsed[s.index]!;
  const covers = rule.covers.map((k) => `R${k}`).join(', ');
  const note = `Rule ${s.index + 1} of ${r.collapsed.length}: ${showDecTableRule(rule, r.input)}. It stands for ${rule.covers.length === 1 ? 'full-table rule' : `${rule.covers.length} full-table rules`} ${covers}. Test case: ${decTableTestCase(rule, r.input)}.`;
  const letters = r.input.conditions.map((x) => x.letter);

  return (
    <Screen title="Decision-table testing" subtitle="Turn a specification into rules: every combination of conditions, the actions each one needs, gaps, and the fewest test cases." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={conditions === e.conditions && actions === e.actions}
                  onPress={() => {
                    setConditions(e.conditions);
                    setActions(e.actions);
                  }}
                  testID={`dtab-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Conditions, one per line: letter: question" value={conditions} onChangeText={setConditions} multiline autoCorrect={false} style={{ minHeight: 96 }} testID="dtab-conditions" />
            <Input label="Actions, one per line: name: when it happens (~ not, & and, | or)" value={actions} onChangeText={setActions} multiline autoCorrect={false} autoCapitalize="none" style={{ minHeight: 96 }} testID="dtab-actions" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dtab-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dtab-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.merges.map((line, i) => (
                <T key={i} variant="small" testID="dtab-merge">
                  {line}
                </T>
              ))}
              {r.noAction.length ? (
                <T variant="small" testID="dtab-gap">
                  {`No action in ${r.noAction.map((k) => `R${k}`).join(', ')}: the specification does not say what should happen there. Ask before testing.`}
                </T>
              ) : null}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The full table</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Decision table with ${r.full.length} rules over conditions ${letters.join(', ')}. ${note}`}
            >
              <TableGrid r={r} shown={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Rules merged into the test shown" />
              <LegendItem color={c.secondary} mark="T" label="Condition true" />
              <LegendItem color={c.textFaint} mark="!" label="No action (a gap)" />
            </Row>
            <T variant="small" testID="dtab-actionkey">
              {r.input.actions.map((a, i) => `A${i + 1} = ${a.name}`).join('; ')}
            </T>
            <StepControls s={s} note={note} />
            <MonoTable
              label="Collapsed rules and their test cases"
              header={['Test', ...letters, ...r.input.actions.map((_, i) => `A${i + 1}`), 'Covers']}
              rows={r.collapsed.map((x, k) => [String(k + 1), ...x.values.map(tf), ...x.actions.map((a) => (a ? 'X' : '')), String(x.covers.length)])}
              testID="dtab-collapsed"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'n yes/no conditions give 2ⁿ rules in the full table. Write them in a fixed order (the first condition changes slowest) so none is missed.'}</T>
            <T variant="small">{'A rule with no action is a gap in the specification, and two rules that ask for conflicting actions are a contradiction: both are found before any code is written.'}</T>
            <T variant="small">{'Rules with the same actions are merged with “don’t care” (−) entries when every value of that condition gives the same actions. Each collapsed rule needs one test case; a − can be tested with either value.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 4 conditions (16 rules) and 5 actions, each written as a formula of the condition letters with ~, &, | (and ->, <->). The collapsed table here is the smallest possible; when several smallest tables exist, it shows one of them. Conditions with more than two values (extended-entry tables) are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dtable" />
      </Stack>
    </Screen>
  );
}
