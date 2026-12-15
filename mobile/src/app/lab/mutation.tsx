import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { MUTATION_EXAMPLES, MUTATION_PROGRAMS, parseMutation, solveMutation, type MutationResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The kill matrix: one row per mutant, one column per test, a filled dot where the test kills the mutant. */
function Matrix({ r, width }: { r: MutationResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const left = 44;
  const n = r.input.tests.length;
  const cell = Math.min(44, (w - left - 8) / n);
  const rowH = 26;
  const top = 22;
  const h = top + r.rows.length * rowH + 24;
  const colour = (s: string) => (s === 'killed' ? c.accent : s === 'live' ? c.danger : c.textMuted);
  return (
    <Svg width={w} height={h}>
      {r.input.tests.map((_, j) => (
        <SvgText key={j} x={left + j * cell + cell / 2} y={14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {`T${j + 1}`}
        </SvgText>
      ))}
      {r.rows.map((m, i) => {
        const y = top + i * rowH;
        const col = colour(m.status);
        return (
          <G key={m.id}>
            <Rect x={2} y={y + 2} width={left - 6} height={rowH - 4} rx={4} fill={col} fillOpacity={0.15} stroke={col} strokeWidth={1.5} strokeDasharray={m.status === 'equivalent' ? '4 3' : undefined} />
            <SvgText x={left / 2 - 1} y={y + rowH / 2 + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {m.id}
            </SvgText>
            <Line x1={left} y1={y + rowH} x2={left + n * cell} y2={y + rowH} stroke={c.border} strokeWidth={1} />
            {r.input.tests.map((_, j) =>
              m.killers.includes(j) ? (
                <Circle key={j} cx={left + j * cell + cell / 2} cy={y + rowH / 2} r={7} fill={c.accent} />
              ) : (
                <Circle key={j} cx={left + j * cell + cell / 2} cy={y + rowH / 2} r={2.5} fill={c.textMuted} />
              ),
            )}
          </G>
        );
      })}
      {r.killsPerTest.map((k, j) => (
        <SvgText key={j} x={left + j * cell + cell / 2} y={top + r.rows.length * rowH + 16} fontSize={11} textAnchor="middle" fill={c.text}>
          {String(k)}
        </SvgText>
      ))}
    </Svg>
  );
}

type Form = { program: string; tests: string };
const first: Form = { program: MUTATION_EXAMPLES[0].program, tests: MUTATION_EXAMPLES[0].tests };
const solve = (f: Form) => {
  const p = parseMutation(f.program, f.tests);
  return p.values ? { r: solveMutation(p.values) } : { error: p.error };
};
const STATUS = { killed: 'killed', live: 'LIVE', equivalent: 'equivalent' } as const;

export default function MutationLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MutationResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const p = r.program;
  const addTest = (t: [number, number]) => setForm({ program: r.input.program, tests: [...r.input.tests, t].map(([a, b]) => `${a}, ${b}`).join('; ') });

  return (
    <Screen title="Mutation testing" subtitle="Make small faults (mutants) in a program on purpose, then see which of your tests notice them: a test suite is only as good as the mutants it kills." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MUTATION_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={form.program === e.program && form.tests === e.tests} onPress={() => setForm({ program: e.program, tests: e.tests })} testID={`mu-example-${i}`} />
              ))}
            </Row>
            <T variant="caption" tone="muted">
              Program
            </T>
            <Row wrap gap={space.xs}>
              {MUTATION_PROGRAMS.map((x) => (
                <Chip key={x.id} label={x.name} selected={form.program === x.id} onPress={() => setForm((f) => ({ ...f, program: x.id }))} testID={`mu-prog-${x.id}`} />
              ))}
            </Row>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="mu-code">
              {p.code}
            </T>
            <Input
              label={`Tests as "${p.inputs[0]}, ${p.inputs[1]}" (0 to 100), separated by semicolons`}
              value={form.tests}
              onChangeText={(v) => setForm((f) => ({ ...f, tests: v }))}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              autoCorrect={false}
              testID="mu-tests"
            />
            {now.error ? (
              <T variant="small" tone="danger" testID="mu-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="mu-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mu-expected">
              {`Original outputs: ${r.input.tests.map(([a, b], i) => `(${a}, ${b}) → ${r.expected[i]}`).join('; ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Kill matrix</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Kill matrix for ${r.rows.length} mutants and ${r.input.tests.length} tests. ${r.rows.map((m) => `${m.id} ${STATUS[m.status]}${m.killers.length ? ` by ${m.killers.map((k) => `T${k + 1}`).join(', ')}` : ''}`).join('. ')}.`}
            >
              <Matrix r={r} width={width} />
            </View>
            <T variant="caption" tone="muted">
              The numbers under each test column count the mutants it kills.
            </T>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="test kills mutant" />
              <LegendItem color={c.danger} mark="▢" label="live mutant" />
              <LegendItem color={c.textMuted} mark="┅" label="equivalent" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every mutant</T>
            {r.rows.map((m) => (
              <Stack key={m.id} gap={4}>
                <T variant={m.status === 'live' ? 'smallStrong' : 'small'} testID={`mu-row-${m.id}`}>
                  {`${m.id} · ${m.op} · ${m.change} · ${STATUS[m.status]}${m.killers.length ? ` by ${m.killers.map((k) => `T${k + 1}`).join(', ')}` : ''}`}
                </T>
                {m.status === 'live' && m.witness && r.input.tests.length < 10 ? (
                  <Row>
                    <Chip label={`Add (${m.witness[0]}, ${m.witness[1]}) to kill ${m.id}`} onPress={() => addTest(m.witness!)} testID={`mu-kill-${m.id}`} />
                  </Row>
                ) : null}
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`mu-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Mutation score = killed ÷ (all mutants − equivalent mutants) × 100. A live mutant points to a missing test: usually a boundary value, such as m = 40 for m >= 40.'}</T>
            <T variant="small">{'Operators: ROR swaps a relational operator, LCR swaps && and ||, CRP changes a constant, AOR swaps an arithmetic operator and OPR swaps an operand. Each mutant has exactly one change (first-order mutants).'}</T>
            <T variant="small">{'An equivalent mutant behaves exactly like the original, such as m > 39 for whole-number m >= 40, so no test can kill it. Deciding equivalence is undecidable in general; here the lab tries every input from 0 to 100.'}</T>
            <T variant="caption" tone="faint">
              {'Three one-line programs with hand-picked mutants, not a full mutation tool such as PIT or Stryker. Inputs are whole numbers from 0 to 100, and outputs are compared exactly.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mutation" />
      </Stack>
    </Screen>
  );
}
