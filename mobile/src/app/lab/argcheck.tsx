import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseArgument, showFormula, solveArgument, type ArgumentResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  premises: string;
  conclusion: string;
}

const EXAMPLES: Example[] = [
  { label: 'Modus ponens', premises: 'p -> q\np', conclusion: 'q' },
  { label: 'Affirming the consequent', premises: 'p -> q\nq', conclusion: 'p' },
  { label: 'Constructive dilemma', premises: 'p -> q\nr -> s\np | r', conclusion: 'q | s' },
  { label: 'Rain and the match', premises: 'r -> ~m\nm | c\n~c', conclusion: '~r' },
  { label: 'Inconsistent premises', premises: 'p\n~p', conclusion: 'q' },
];

/** The truth table: letters, each premise and the conclusion; critical rows tinted, counterexamples in red. */
function Table({ r, width }: { r: ArgumentResult; width: number }) {
  const { c } = useTheme();
  const vars = r.input.variables;
  const heads = [...vars, ...r.input.premises.map((_, i) => `P${i + 1}`), 'C'];
  const w = Math.max(240, Math.min(width, 520));
  const L = 34;
  const col = Math.min(48, (w - L - 4) / heads.length);
  const rowH = 20;
  const top = 22;
  const h = top + r.rows.length * rowH + 4;
  const bad = new Set(r.counterexamples);
  return (
    <Svg width={L + heads.length * col + 4} height={h}>
      <G>
        {heads.map((t, j) => (
          <SvgText key={t} x={L + j * col + col / 2} y={15} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
            {t}
          </SvgText>
        ))}
        {r.rows.map((row, i) => {
          const y = top + i * rowH;
          const color = bad.has(i) ? c.danger : c.accent;
          const cells = [...row.values, ...row.premises, row.conclusion];
          return (
            <G key={i}>
              {row.critical ? <Rect x={L} y={y + 1} width={heads.length * col} height={rowH - 2} rx={4} fill={color} fillOpacity={bad.has(i) ? 0.3 : 0.2} stroke={color} strokeWidth={1.5} /> : null}
              <SvgText x={L - 8} y={y + 14} fontSize={11} fill={c.text} textAnchor="end">
                {String(i + 1)}
              </SvgText>
              {cells.map((b, j) => (
                <SvgText key={j} x={L + j * col + col / 2} y={y + 14} fontSize={12} fill={c.text} fontWeight={j >= vars.length ? 'bold' : 'normal'} textAnchor="middle">
                  {b ? 'T' : 'F'}
                </SvgText>
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ArgumentLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [premises, setPremises] = useState(e0.premises);
  const [conclusion, setConclusion] = useState(e0.conclusion);
  const [width, setWidth] = useState(320);
  const parsed = parseArgument(premises, conclusion);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ArgumentResult>(() => solveArgument(parseArgument(e0.premises, e0.conclusion).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveArgument(parsed.values));
  const r = last;

  return (
    <Screen title="Validity of arguments" subtitle="Check premises ⊢ conclusion with a truth table, find a counterexample, and name the rule of inference or the fallacy." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={premises === e.premises && conclusion === e.conclusion}
                  onPress={() => {
                    setPremises(e.premises);
                    setConclusion(e.conclusion);
                  }}
                  testID={`ag-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Premises, one per line (~ not, & and, | or, -> implies, <-> iff)" value={premises} onChangeText={setPremises} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 100 }} testID="ag-premises" />
            <Input label="Conclusion" value={conclusion} onChangeText={setConclusion} autoCapitalize="none" autoCorrect={false} testID="ag-conclusion" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ag-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ag-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ag-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Truth table</T>
            <MonoTable label="Columns" rows={[...r.input.premises.map((p, i) => [`P${i + 1}`, showFormula(p)]), ['C', showFormula(r.input.conclusion)]]} testID="ag-columns" />
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Truth table with ${r.rows.length} rows. Critical rows: ${r.rows.flatMap((x, i) => (x.critical ? [i + 1] : [])).join(', ') || 'none'}. Counterexamples: ${r.counterexamples.map((i) => i + 1).join(', ') || 'none'}.`}
            >
              <Table r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Critical row, conclusion true" />
              <LegendItem color={c.danger} mark="■" label="Counterexample" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An argument is valid when the conclusion is true in every row where all the premises are true, that is, when (P1 ∧ … ∧ Pn) → C is a tautology. Valid says nothing about whether the premises are actually true.'}</T>
            <T variant="small">{'Rules of inference: modus ponens (p → q, p ⊢ q), modus tollens (p → q, ¬q ⊢ ¬p), hypothetical syllogism, disjunctive syllogism, resolution, addition, simplification, conjunction.'}</T>
            <T variant="small">{'Fallacies look similar but fail: affirming the consequent (p → q, q ⊢ p) and denying the antecedent (p → q, ¬p ⊢ ¬q).'}</T>
            <T variant="caption" tone="faint">
              {'Propositional logic only (no quantifiers), up to 5 premises and 5 letters. Names are found only when the argument has the textbook shape exactly; a valid argument may need several rules chained.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="argcheck" />
      </Stack>
    </Screen>
  );
}
