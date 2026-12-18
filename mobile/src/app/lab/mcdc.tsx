import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { mcdcBits, parseMcdc, solveMcdc, type McdcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'a & (b | c)', expr: 'a & (b | c)', tests: '110 010 100 101' },
  { label: 'a & b & c', expr: 'a & b & c', tests: '111 011 101 110' },
  { label: 'Condition coverage only', expr: 'a & (b | c)', tests: '100 011' },
  { label: 'Redundant: a | a & b', expr: 'a | a & b', tests: '00 10' },
  { label: 'Four conditions', expr: '(a | b) & (c | d)', tests: '' },
];

/** The truth table with every independence pair drawn as a rung between its two rows. */
function Ladder({ r }: { r: McdcResult }) {
  const { c } = useTheme();
  const { conditions, tests } = r.input;
  const n = conditions.length;
  const total = 2 ** n;
  const rowH = 20;
  const top = 22;
  const numW = 30;
  const bitW = 18;
  const outX = numW + n * bitW + 14;
  const laneX0 = outX + 30;
  const laneW = 34;
  const w = laneX0 + n * laneW + 6;
  const h = top + total * rowH + 6;
  const y = (row: number) => top + row * rowH + rowH / 2;
  const mine = new Set(tests);
  const minimal = new Set(r.minimal);
  return (
    <Svg width={w} height={h}>
      <G>
        <SvgText x={numW - 8} y={14} fontSize={10} fill={c.text} textAnchor="end">
          #
        </SvgText>
        {conditions.map((name, i) => (
          <SvgText key={`h${name}`} x={numW + i * bitW + bitW / 2} y={14} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
            {name}
          </SvgText>
        ))}
        <SvgText x={outX + 6} y={14} fontSize={10} fill={c.text} textAnchor="middle">
          out
        </SvgText>
        {conditions.map((name, i) => (
          <SvgText key={`l${name}`} x={laneX0 + i * laneW + laneW / 2} y={14} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
            {name}
          </SvgText>
        ))}
        {Array.from({ length: total }, (_, row) => (
          <G key={`r${row}`}>
            {mine.has(row) ? <Rect x={0} y={top + row * rowH + 1} width={w} height={rowH - 2} fill={c.accent} fillOpacity={0.18} rx={4} /> : null}
            {minimal.has(row) ? <Circle cx={5} cy={y(row)} r={3.5} fill={c.secondary} /> : null}
            <SvgText x={numW - 8} y={y(row) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {String(row)}
            </SvgText>
            {mcdcBits(row, n)
              .split('')
              .map((b, i) => (
                <SvgText key={`b${i}`} x={numW + i * bitW + bitW / 2} y={y(row) + 4} fontSize={11} fill={c.text} textAnchor="middle" fontFamily="monospace">
                  {b}
                </SvgText>
              ))}
            <SvgText x={outX + 6} y={y(row) + 4} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle" fontFamily="monospace">
              {r.outcomes[row] ? 'T' : 'F'}
            </SvgText>
          </G>
        ))}
        {conditions.map((name, i) => {
          const used = r.covered[i]!.pair;
          const pairs = r.pairs[i]!;
          return (
            <G key={`p${name}`}>
              <Line x1={laneX0 + i * laneW} y1={top} x2={laneX0 + i * laneW} y2={h - 4} stroke={c.border} strokeWidth={1} />
              {pairs.map((p, k) => {
                const on = used !== null && used[0] === p.rows[0] && used[1] === p.rows[1];
                const x = laneX0 + i * laneW + 8 + (k % 3) * 9;
                return (
                  <G key={`k${k}`}>
                    <Line x1={x} y1={y(p.rows[0])} x2={x} y2={y(p.rows[1])} stroke={on ? c.accent : c.textMuted} strokeWidth={on ? 3 : 1.5} />
                    <Circle cx={x} cy={y(p.rows[0])} r={on ? 3.5 : 2.5} fill={on ? c.accent : c.textMuted} />
                    <Circle cx={x} cy={y(p.rows[1])} r={on ? 3.5 : 2.5} fill={on ? c.accent : c.textMuted} />
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function McdcLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [expr, setExpr] = useState(e0.expr);
  const [tests, setTests] = useState(e0.tests);
  const parsed = parseMcdc(expr, tests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<McdcResult>(() => solveMcdc(parseMcdc(e0.expr, e0.tests).values!));
  const key = (v: { text: string; tests: number[] }) => `${v.text}|${v.tests.join(',')}`;
  if (parsed.values && key(parsed.values) !== key(last.input)) setLast(solveMcdc(parsed.values));
  const r = last;
  const n = r.input.conditions.length;
  const bits = (x: number) => mcdcBits(x, n);

  return (
    <Screen title="MC/DC coverage" subtitle="Modified condition/decision coverage: show that every condition in a decision changes the outcome on its own, with as few tests as possible." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={expr === e.expr && tests === e.tests}
                  onPress={() => {
                    setExpr(e.expr);
                    setTests(e.tests);
                  }}
                  testID={`mcd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Decision: letters a, b, c, d with & (and), | (or), ~ (not) and brackets" value={expr} onChangeText={setExpr} autoCapitalize="none" autoCorrect={false} testID="mcd-expr" />
            <Input label={`Your tests: ${n} digits each, 1 = true, in the order ${r.input.conditions.join(', ')}`} value={tests} onChangeText={setTests} autoCapitalize="none" autoCorrect={false} testID="mcd-tests" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mcd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mcd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mcd-yours">
              {r.yours}
            </T>
            {r.input.tests.length && !r.mcdc ? (
              <T variant="small" testID="mcd-missing">
                {`Still to show: ${r.covered
                  .filter((x, i) => !x.pair && r.pairs[i]!.length)
                  .map((x) => {
                    const p = r.pairs[r.input.conditions.indexOf(x.name)]![0]!.rows;
                    return `${x.name} (for example add ${bits(p[0])} and ${bits(p[1])})`;
                  })
                  .join('; ')}.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Truth table and independence pairs</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Truth table of ${r.shown} with ${2 ** n} rows. ${r.input.conditions.map((x, i) => `${x} has ${r.pairs[i]!.length} independence pair${r.pairs[i]!.length === 1 ? '' : 's'}`).join('; ')}.`}>
              <Ladder r={r} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Your tests and the pair they use" />
              <LegendItem color={c.textMuted} mark="┃" label="Other pairs" />
              <LegendItem color={c.secondary} mark="●" label="Smallest set" />
            </Row>
            <MonoTable
              label="Independence pairs of each condition"
              header={['Condition', 'Pairs (false row, true row)', 'Yours']}
              rows={r.input.conditions.map((x, i) => [x, r.pairs[i]!.length ? r.pairs[i]!.map((p) => `${bits(p.rows[0])}–${bits(p.rows[1])}`).join(' ') : 'none', r.covered[i]!.pair ? `${bits(r.covered[i]!.pair![0])}–${bits(r.covered[i]!.pair![1])}` : '—'])}
              testID="mcd-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Decision coverage: the whole decision is both true and false. Condition coverage: every condition is both true and false. MC/DC adds that each condition is shown to change the outcome while the others stay fixed.'}</T>
            <T variant="small">{'An and/or decision with n different conditions needs at least n + 1 tests for MC/DC, compared with 2ⁿ for every combination. For a & b & c: all true, then each one false in turn.'}</T>
            <T variant="small">{'A condition with no pair never decides the outcome on its own (here a | a & b is just a), which usually points to redundant or wrong logic.'}</T>
            <T variant="caption" tone="faint">
              {'This lab uses unique-cause MC/DC on one decision with independent conditions. Masking MC/DC (used when a letter repeats or conditions are coupled) and short-circuit evaluation allow other pairs. Avionics standards such as DO-178C require MC/DC for the most critical software.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mcdc" />
      </Stack>
    </Screen>
  );
}
