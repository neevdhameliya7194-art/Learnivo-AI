import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseQm, solveQm, type QmResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  vars: string;
  minterms: string;
  dontCares: string;
}

const EXAMPLES: Example[] = [
  { label: 'Four variables', vars: '4', minterms: '0, 1, 2, 5, 6, 7, 8, 9, 10, 14', dontCares: '' },
  { label: "With don't-cares", vars: '4', minterms: '4, 8, 10, 11, 12, 15', dontCares: '9, 14' },
  { label: 'Cyclic chart', vars: '3', minterms: '0, 1, 2, 5, 6, 7', dontCares: '' },
  { label: 'Five variables', vars: '5', minterms: '0, 2, 4, 6, 9, 13, 21, 23, 25, 29, 31', dontCares: '' },
];

/** Prime implicant chart: a row per prime, a column per minterm, × where the prime covers it. */
function Chart({ r }: { r: QmResult }) {
  const { c } = useTheme();
  const ess = new Set(r.essential.map((e) => e.prime));
  const because = new Set(r.essential.map((e) => e.because));
  const chosen = new Set(r.chosen);
  const labelW = 92;
  const cell = 26;
  const W = labelW + cell * r.input.minterms.length + 6;
  const H = 24 + cell * r.primes.length + 4;
  return (
    <Svg width={W} height={H}>
      <G>
        {r.input.minterms.map((m, j) => (
          <G key={m}>
            {because.has(m) ? <Circle cx={labelW + j * cell + cell / 2} cy={12} r={10} fill="none" stroke={c.danger} strokeWidth={2} /> : null}
            <SvgText x={labelW + j * cell + cell / 2} y={16} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
              {String(m)}
            </SvgText>
          </G>
        ))}
        {r.primes.map((p, i) => {
          const y = 24 + i * cell;
          return (
            <G key={p.name}>
              {chosen.has(p.name) ? <Rect x={0} y={y} width={W} height={cell} fill={ess.has(p.name) ? c.accent : c.secondary} fillOpacity={0.16} /> : null}
              <SvgText x={4} y={y + cell / 2 + 4} fontSize={11} fontWeight={chosen.has(p.name) ? 'bold' : 'normal'} fill={c.text}>
                {`${p.name} ${p.term}${ess.has(p.name) ? ' *' : ''}`}
              </SvgText>
              <Line x1={0} y1={y} x2={W} y2={y} stroke={c.border} strokeWidth={1} />
              {r.input.minterms.map((m, j) =>
                p.cells.includes(m) ? (
                  <SvgText key={m} x={labelW + j * cell + cell / 2} y={y + cell / 2 + 5} fontSize={14} fontWeight="bold" fill={c.text} textAnchor="middle">
                    ×
                  </SvgText>
                ) : null,
              )}
            </G>
          );
        })}
        {r.input.minterms.map((m, j) => (
          <Line key={m} x1={labelW + j * cell} y1={2} x2={labelW + j * cell} y2={H - 4} stroke={c.border} strokeWidth={1} />
        ))}
      </G>
    </Svg>
  );
}

export default function QmLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vars, setVars] = useState(e0.vars);
  const [minterms, setMinterms] = useState(e0.minterms);
  const [dontCares, setDontCares] = useState(e0.dontCares);
  const parsed = parseQm(vars, minterms, dontCares);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QmResult>(() => solveQm(parseQm(e0.vars, e0.minterms, e0.dontCares).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQm(parsed.values));
  const r = last;
  const name = (p: string) => {
    const x = r.primes.find((q) => q.name === p)!;
    return `${p} = ${x.term}`;
  };
  const dc = new Set(r.input.dontCares);

  return (
    <Screen title="Quine–McCluskey method" subtitle="Tabular minimisation step by step: group, combine, find the prime implicants, then pick the fewest that cover every minterm." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vars === e.vars && minterms === e.minterms && dontCares === e.dontCares}
                  onPress={() => {
                    setVars(e.vars);
                    setMinterms(e.minterms);
                    setDontCares(e.dontCares);
                  }}
                  testID={`qm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of variables (2 to 5; A is the most significant bit)" value={vars} onChangeText={setVars} keyboardType="number-pad" testID="qm-vars" />
            <Input label="Minterms Σm(…)" value={minterms} onChangeText={setMinterms} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="qm-minterms" />
            <Input label="Don't-cares d(…) (optional)" value={dontCares} onChangeText={setDontCares} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="qm-dontcares" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="qm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="qm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted">
              {`F(${r.vars.join(', ')}) = Σm(${r.input.minterms.join(', ')})${r.input.dontCares.length ? ` + d(${r.input.dontCares.join(', ')})` : ''}`}
            </T>
          </Stack>
        </Card>

        {r.columns.map((col, k) => {
          const rows = col.flatMap((group, g) => group.map((t) => [String(g), t.cells.map((x) => (dc.has(x) ? `${x}d` : String(x))).join(','), t.bits, t.ticked ? '✓' : `prime ${r.primes.find((p) => p.bits === t.bits)?.name ?? "(only don't-cares)"}`]));
          if (!rows.length) return null;
          return (
            <Card key={k}>
              <Stack gap={space.sm}>
                <T variant="h3">{k === 0 ? 'Column 1: minterms grouped by number of 1s' : `Column ${k + 1}: terms with ${k} dash${k === 1 ? '' : 'es'}`}</T>
                <MonoTable label={`Column ${k + 1} of the tabulation`} header={['1s', 'Minterms', 'Term', 'Used?']} rows={rows} testID={`qm-col-${k}`} />
              </Stack>
            </Card>
          );
        })}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Prime implicant chart</T>
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Prime implicant chart. Scroll sideways if it is wider than the screen.">
              <View accessible accessibilityRole="image" accessibilityLabel={`Prime implicant chart. ${r.primes.map((p) => `${p.name}, ${p.term}, covers ${p.cells.filter((x) => r.input.minterms.includes(x)).join(', ')}`).join('. ')}.`} style={{ alignSelf: 'flex-start' }}>
                <Chart r={r} />
              </View>
            </ScrollView>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="*" label="Essential prime (row tinted)" />
              <LegendItem color={c.secondary} mark="+" label="Chosen by Petrick's method" />
              <LegendItem color={c.danger} mark="○" label="Minterm covered by one prime only" />
            </Row>
            <T variant="small" testID="qm-essential">
              {r.essential.length ? `Essential: ${r.essential.map((e) => `${name(e.prime)} (only it covers ${e.because})`).join('; ')}.` : 'No essential prime implicants: every minterm is covered by at least two primes (a cyclic chart).'}
            </T>
            <T variant="small" testID="qm-petrick">
              {r.left.length
                ? `Still to cover: ${r.left.join(', ')}. Petrick's method: ${r.petrick}. Fewest primes, then fewest literals: ${r.petrickOptions.join(' or ')}${r.petrickOptions.length > 1 ? ' (equally good; the first is used)' : ''}.`
                : 'The essential prime implicants already cover every minterm, so Petrick’s method is not needed.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Two terms combine only if they are in neighbouring groups (one more 1) and differ in exactly one bit, with their dashes in the same places. Tick both; a term never ticked is a prime implicant.'}</T>
            <T variant="small">{'A minterm column with a single × makes that prime essential: it must be in every answer. Petrick’s method writes "minterm m is covered by Pa or Pb" for each minterm left, multiplies out, and keeps the cheapest product.'}</T>
            <T variant="small">{'Don’t-cares join the tabulation (they help make bigger groups) but get no column in the chart.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 5 variables. Cost is the number of prime implicants, then the number of literals; when several covers tie, the one with lower-numbered primes is shown, so your book may print an equally good answer. Product of sums is not covered here; the K-map lab has it.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="qm" />
      </Stack>
    </Screen>
  );
}
