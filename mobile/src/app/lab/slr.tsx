import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseSlr, showItem, showRhs, showSlrAction, solveSlr, type SlrResult, type SlrRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Expressions', grammar: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id', input: 'id + id * id' },
  { label: 'S → CC', grammar: 'S -> CC\nC -> cC | d', input: 'cdcd' },
  { label: 'L = R (not SLR)', grammar: 'S -> L = R | R\nL -> * R | id\nR -> L', input: 'id = id' },
  { label: 'Dangling else', grammar: 'S -> i E t S | i E t S e S | a\nE -> b', input: 'i b t i b t a e a' },
  { label: 'aⁿbⁿ with ε', grammar: 'S -> aSb | ε', input: 'aabb' },
];

/** The parser's stack (states and grammar symbols) and the unread input at one step. */
function StackPicture({ row, width }: { row: SlrRow; width: number }) {
  const { c } = useTheme();
  const cells: { text: string; state: boolean }[] = [{ text: String(row.states[0]), state: true }];
  row.symbols.forEach((s, i) => cells.push({ text: s, state: false }, { text: String(row.states[i + 1]), state: true }));
  const rest = row.input.split(' ');
  const w = Math.max(18, Math.min(34, (width - 8) / Math.max(cells.length, rest.length, 1)));
  const font = w < 26 ? 9 : 12;
  return (
    <Svg width={width} height={112}>
      <G>
        <SvgText x={2} y={12} fontSize={10} fill={c.text}>
          stack (bottom → top)
        </SvgText>
        {cells.map((cell, i) => (
          <G key={i}>
            <Rect x={2 + i * w} y={18} width={w - 3} height={30} rx={5} fill={cell.state ? c.accent : c.secondary} fillOpacity={cell.state ? 0.25 : 0.2} stroke={cell.state ? c.accent : c.secondary} strokeWidth={1.2} />
            <SvgText x={2 + i * w + (w - 3) / 2} y={37} fontSize={font} fill={c.text} textAnchor="middle" fontWeight={cell.state ? 'bold' : 'normal'}>
              {cell.text}
            </SvgText>
          </G>
        ))}
        <SvgText x={2} y={68} fontSize={10} fill={c.text}>
          unread input
        </SvgText>
        {rest.map((t, i) => (
          <G key={i}>
            <Rect x={2 + i * w} y={74} width={w - 3} height={30} rx={5} fill={c.warning} fillOpacity={i === 0 ? 0.3 : 0.1} stroke={c.warning} strokeWidth={i === 0 ? 2 : 1} />
            <SvgText x={2 + i * w + (w - 3) / 2} y={93} fontSize={font} fill={c.text} textAnchor="middle">
              {t}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

function ParseCard({ r }: { r: SlrResult }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(320);
  const rows = r.parse!.rows;
  const s = useStepper(rows.length, `${JSON.stringify(r.productions)}|${(r.input ?? []).join(' ')}`);
  const row = rows[s.index]!;
  return (
    <Card>
      <Stack gap={space.sm}>
        <T variant="h3">Shift-reduce parse</T>
        <T variant="small" tone={r.parse!.accepted ? 'default' : 'danger'} testID="slr-parse-message">
          {r.parse!.message}
        </T>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Step ${s.index + 1}: stack ${row.stack}; unread input ${row.input}; action ${row.action}.`}>
          <StackPicture row={row} width={width} />
        </View>
        <Row wrap gap={space.md}>
          <LegendItem color={c.accent} mark="■" label="State" />
          <LegendItem color={c.secondary} mark="■" label="Grammar symbol" />
          <LegendItem color={c.warning} mark="■" label="Next input symbol" />
        </Row>
        <StepControls s={s} note={`Stack ${row.stack}. Input ${row.input}. ${row.action}.`} />
        <Stack gap={2}>
          {rows.map((x, i) => (
            <T key={i} variant="mono" tone={i === s.index ? 'accent' : 'default'} testID="slr-row">
              {`${x.stack}  |  ${x.input}  |  ${x.action}`}
            </T>
          ))}
        </Stack>
      </Stack>
    </Card>
  );
}

export default function SlrLab() {
  const [grammar, setGrammar] = useState(EXAMPLES[0]!.grammar);
  const [input, setInput] = useState(EXAMPLES[0]!.input);
  const parsed = parseSlr(grammar, input);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ key: string; r: SlrResult }>(() => {
    const v = parseSlr(EXAMPLES[0]!.grammar, EXAMPLES[0]!.input).values!;
    return { key: JSON.stringify(v), r: solveSlr(v) };
  });
  if (parsed.values && JSON.stringify(parsed.values) !== last.key) setLast({ key: JSON.stringify(parsed.values), r: solveSlr(parsed.values) });
  const r = last.r;
  const columns = r.terminals;
  const nts = r.grammar.nonterminals;

  return (
    <Screen title="SLR(1) parsing" subtitle="Bottom-up parsing: LR(0) item sets with closure and goto, the ACTION and GOTO table, shift/reduce and reduce/reduce conflicts, and a shift-reduce parse step by step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={grammar === e.grammar && input === e.input}
                  onPress={() => {
                    setGrammar(e.grammar);
                    setInput(e.input);
                  }}
                  testID={`slr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Grammar, one nonterminal per line (the first is the start symbol)" value={grammar} onChangeText={setGrammar} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 110 }} testID="slr-grammar" />
            <Input label="Input to parse (empty for the table only)" value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} testID="slr-input" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="slr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="slr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.conflicts.map((cf, i) => (
              <T key={i} variant="small" tone="warning" testID="slr-conflict">
                {`${cf.kind === 'shift/reduce' ? 'Shift/reduce' : 'Reduce/reduce'} conflict. ${cf.message}`}
              </T>
            ))}
            <T variant="smallStrong">Augmented grammar</T>
            {r.productions.map((p, i) => (
              <T key={i} variant="mono" testID="slr-production">
                {`${i}. ${p.lhs} → ${showRhs(p.rhs)}`}
              </T>
            ))}
            <T variant="small" testID="slr-follow">
              {`FOLLOW: ${nts.map((n) => `${n} = { ${(r.follow[n] ?? []).join(', ')} }`).join('; ')}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">LR(0) item sets</T>
            {r.states.map((st) => (
              <View key={st.id} testID={`slr-state-${st.id}`}>
                <T variant="smallStrong">{st.from ? `I${st.id} = goto(I${st.from.state}, ${st.from.symbol})` : `I${st.id}: closure of ${r.augmentedStart} → • ${r.grammar.start}`}</T>
                <T variant="mono">{st.items.map((it) => showItem(r.productions, it)).join('\n')}</T>
              </View>
            ))}
            <T variant="caption" tone="faint">The dot marks how much of a production has been seen. Closure adds X → • γ for every nonterminal X just after a dot; goto moves the dot over one symbol.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">ACTION and GOTO table</T>
            {r.states.map((st, s) => {
              const acts = columns.filter((t) => r.action[s]?.[t]?.length).map((t) => `${t} ${r.action[s]![t]!.map(showSlrAction).join('/')}`);
              const gotos = nts.filter((n) => r.goto[s]?.[n] !== undefined).map((n) => `${n} ${r.goto[s]![n]}`);
              const clash = columns.some((t) => (r.action[s]?.[t]?.length ?? 0) > 1);
              return (
                <T key={s} variant="mono" tone={clash ? 'danger' : 'default'} testID={`slr-table-${s}`}>
                  {`I${s}:  ${acts.join(', ') || '—'}${gotos.length ? `  |  goto ${gotos.join(', ')}` : ''}`}
                </T>
              );
            })}
            <T variant="caption" tone="faint">sN = shift and go to state N; rN = reduce by production N (placed under every symbol in FOLLOW of its left side); acc = accept. Missing entries are errors.</T>
          </Stack>
        </Card>

        {r.parse ? <ParseCard r={r} /> : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Augment the grammar with S\' → S, build the LR(0) item sets with closure and goto, then fill the table: a terminal after the dot gives a shift, a complete item A → α • gives reduce under FOLLOW(A), and S\' → S • gives accept.'}</T>
            <T variant="small">{'A cell with two actions is a conflict, and the grammar is not SLR(1). Shift/reduce conflicts such as the dangling else are often settled by shifting; L = R needs the more precise LALR(1) or canonical LR(1) lookaheads.'}</T>
            <T variant="small">{'Unlike LL(1), SLR handles left recursion such as E → E + T directly.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 80 item sets and 400 parse moves. When the table has a conflict the parse prefers shifting, then the first reduction, and says so. LALR(1) and canonical LR(1) tables and error recovery are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="slr" />
      </Stack>
    </Screen>
  );
}
