import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePla, solvePla, type PlaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Shared AB', vars: '3', fns: 'F1: 4 6 7; F2: 3 6 7' },
  { label: 'A bigger term saves one', vars: '3', fns: 'F1: 5 6 7; F2: 6' },
  { label: 'Three outputs, 4 inputs', vars: '4', fns: 'X: 0 1 2 3 8 9 10 11; Y: 0 2 8 10 15; Z: 1 3 9 11 15' },
  { label: 'Nothing to share', vars: '3', fns: 'F1: 0 1 2 4; F2: 0 5 6 7' },
];

/** The PLA as it is drawn in textbooks: input lines and their complements, one row per product term, output lines on the right. */
function Arrays({ r, width }: { r: PlaResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const m = r.outputs.length;
  const k = r.terms.length;
  const label = 34;
  const gap = 22;
  const col = Math.max(18, Math.min(36, (width - label - gap - 8) / (2 * n + m)));
  const rowH = 26;
  const top = 26;
  const andX = label;
  const orX = andX + 2 * n * col + gap;
  const right = orX + m * col;
  const height = top + Math.max(1, k) * rowH + 30;
  const inputs = r.vars.flatMap((v) => [v, `${v}'`]);
  return (
    <Svg width={width} height={height}>
      <G>
        <Rect x={andX} y={top - 6} width={2 * n * col} height={Math.max(1, k) * rowH + 6} fill={c.accent} fillOpacity={0.08} rx={6} />
        <Rect x={orX} y={top - 6} width={m * col} height={Math.max(1, k) * rowH + 6} fill={c.secondary} fillOpacity={0.1} rx={6} />
        {inputs.map((name, i) => (
          <G key={name}>
            <Line x1={andX + (i + 0.5) * col} y1={top - 6} x2={andX + (i + 0.5) * col} y2={top + Math.max(1, k) * rowH} stroke={c.border} strokeWidth={1.5} />
            <SvgText x={andX + (i + 0.5) * col} y={top - 10} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
              {name}
            </SvgText>
          </G>
        ))}
        {r.outputs.map((o, j) => (
          <G key={o.name}>
            <Line x1={orX + (j + 0.5) * col} y1={top - 6} x2={orX + (j + 0.5) * col} y2={top + Math.max(1, k) * rowH + 4} stroke={c.border} strokeWidth={1.5} />
            <SvgText x={orX + (j + 0.5) * col} y={top + Math.max(1, k) * rowH + 18} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
              {o.name}
            </SvgText>
          </G>
        ))}
        {r.terms.map((t, row) => {
          const y = top + (row + 0.5) * rowH;
          return (
            <G key={t.name}>
              <Line x1={andX - 2} y1={y} x2={right} y2={y} stroke={c.textMuted} strokeWidth={t.usedBy.length > 1 ? 2.5 : 1} />
              <SvgText x={andX - 6} y={y + 4} fontSize={11} fill={c.text} textAnchor="end" fontWeight={t.usedBy.length > 1 ? 'bold' : 'normal'}>
                {t.name}
              </SvgText>
              {[...t.bits].map((b, i) => (b === '-' ? null : <Circle key={i} cx={andX + (2 * i + (b === '1' ? 0 : 1) + 0.5) * col} cy={y} r={5} fill={c.accent} />))}
              {r.outputs.map((o, j) => (o.terms.includes(t.name) ? <Rect key={o.name} x={orX + (j + 0.5) * col - 5} y={y - 5} width={10} height={10} fill={c.secondary} /> : null))}
            </G>
          );
        })}
        {k === 0 ? (
          <SvgText x={(andX + right) / 2} y={top + rowH / 2 + 4} fontSize={12} fill={c.text} textAnchor="middle">
            No product terms: every output is 0.
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

export default function PlaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vars, setVars] = useState(e0.vars);
  const [fns, setFns] = useState(e0.fns);
  const [width, setWidth] = useState(320);
  const parsed = parsePla(vars, fns);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlaResult>(() => solvePla(parsePla(e0.vars, e0.fns).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePla(parsed.values));
  const r = last;
  const outNames = r.outputs.map((o) => o.name);

  return (
    <Screen title="Programmable logic: PLA, PAL and PROM" subtitle="Build several outputs from shared product terms: the fewest terms a PLA needs, its programming table, and what a PAL or a PROM would need instead." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vars === e.vars && fns === e.fns}
                  onPress={() => {
                    setVars(e.vars);
                    setFns(e.fns);
                  }}
                  testID={`pla-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Input variables (2 to 4: A, B, C, D, A most significant)" value={vars} onChangeText={setVars} keyboardType="number-pad" testID="pla-vars" />
            <Input label="Outputs as minterm lists, separated by semicolons (up to 4), e.g. F1: 1 3 5; F2: 2 3" value={fns} onChangeText={setFns} autoCapitalize="none" autoCorrect={false} testID="pla-fns" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pla-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pla-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.outputs.map((o, i) => (
              <T key={o.name} variant="small" style={{ fontFamily: 'monospace' }} testID={`pla-out-${i}`}>
                {`${o.name} = ${o.sop}`}
              </T>
            ))}
            {!r.exact ? (
              <T variant="caption" tone="faint">
                {'The search stopped at its limit, so this is the best PLA found, not proved the smallest.'}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two arrays</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`PLA with ${r.input.n} inputs, ${r.terms.length} product terms and ${r.outputs.length} outputs. ${r.terms.map((t) => `${t.name} = ${t.term} feeds ${t.usedBy.join(' and ')}`).join('. ')}.`}
            >
              <Arrays r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="AND array: input wired into the term" />
              <LegendItem color={c.secondary} mark="■" label="OR array: term wired into the output" />
              <LegendItem color={c.textMuted} mark="━" label="Thick row: shared term" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">PLA programming table</T>
            <T variant="small" tone="muted">
              {'Inputs: 1 takes the variable, 0 its complement, - leaves it out. Outputs: 1 connects the term to that OR gate.'}
            </T>
            <MonoTable
              label="PLA programming table"
              header={['Term', 'Product', ...r.vars, ...outNames]}
              rows={r.terms.map((t) => [t.name, t.term, ...t.bits.split(''), ...r.outputs.map((o) => (o.terms.includes(t.name) ? '1' : '-'))])}
              testID="pla-table"
            />
            <T variant="small" testID="pla-links">{`${r.andLinks} connections in the AND array and ${r.orLinks} in the OR array.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Shared or alone</T>
            <MonoTable
              label="Each output minimised alone and in the PLA"
              header={['Output', 'Minterms', 'Alone (PAL)', 'In the PLA']}
              rows={r.outputs.map((o) => [o.name, o.minterms.join(' ') || '—', o.alone, o.sop])}
              testID="pla-compare"
            />
            <MonoTable
              label="PLA, PAL and PROM compared"
              header={['Device', 'AND array', 'OR array', 'Product terms']}
              rows={[
                ['PLA', 'programmable', 'programmable', String(r.terms.length)],
                ['PAL', 'programmable', 'fixed', String(r.palTerms)],
                ['PROM', 'fixed decoder', 'programmable', String(r.promWords)],
              ]}
              testID="pla-devices"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A PLA of size n × k × m has n inputs, k product terms and m outputs. Both arrays are programmable, so a product term built once can feed any number of outputs.'}</T>
            <T variant="small">{'To save terms, look for products the outputs have in common. A term that is not minimal for one output (such as ABC′ instead of AB) can still win if another output needs it anyway.'}</T>
            <T variant="small">{'A PAL fixes the OR array, so each output gets its own terms. A PROM fixes the AND array as a full decoder: all 2ⁿ minterms, so it needs no minimisation but grows fast.'}</T>
            <T variant="caption" tone="faint">
              {'The PLA here uses true outputs only (no output inverters, no complemented functions) and no don’t-cares. It finds the fewest product terms, then the fewest literals, then the fewest OR connections.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pla" />
      </Stack>
    </Screen>
  );
}
