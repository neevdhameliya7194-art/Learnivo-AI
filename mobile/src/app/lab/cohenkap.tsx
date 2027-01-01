import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { COHENKAP_EXAMPLES, fmtCohenKap, parseCohenKap, solveCohenKap, type CohenKapFields, type CohenKapResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const LEFT = 34;
const TOP = 26;

/** The table of counts; agreement lies on the diagonal. Under each count is what luck would give. */
function Grid({ r }: { r: CohenKapResult }) {
  const { c } = useTheme();
  const { table } = r.input;
  const k = table.length;
  const cell = Math.min(74, (W - LEFT - 6) / k);
  const most = Math.max(...table.flat());
  return (
    <Svg width={LEFT + k * cell + 6} height={TOP + k * cell + 6}>
      <G>
        {table.map((row, i) => (
          <G key={i}>
            <SvgText x={LEFT + (i + 0.5) * cell} y={TOP - 8} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`B${i + 1}`}
            </SvgText>
            <SvgText x={LEFT - 8} y={TOP + (i + 0.5) * cell + 4} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
              {`A${i + 1}`}
            </SvgText>
            {row.map((v, j) => {
              const col = i === j ? c.accent : c.warning;
              return (
                <G key={j}>
                  <Rect x={LEFT + j * cell + 2} y={TOP + i * cell + 2} width={cell - 4} height={cell - 4} rx={6} fill={col} fillOpacity={0.06 + 0.3 * (v / most)} stroke={col} strokeWidth={i === j ? 2.2 : 1} />
                  <SvgText x={LEFT + (j + 0.5) * cell} y={TOP + (i + 0.5) * cell + 1} fontSize={16} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {String(v)}
                  </SvgText>
                  <SvgText x={LEFT + (j + 0.5) * cell} y={TOP + (i + 0.5) * cell + 17} fontSize={11} textAnchor="middle" fill={c.text}>
                    {`(${r.expected[i]![j]!.toFixed(1)})`}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** From 0 to 100%: what luck gives, what was seen, and the room above luck. */
function Bar({ r }: { r: CohenKapResult }) {
  const { c } = useTheme();
  const x = (v: number) => 8 + v * (W - 16);
  const [a, b] = [Math.min(r.pe, r.po), Math.max(r.pe, r.po)];
  return (
    <Svg width={W} height={62}>
      <G>
        <Rect x={x(0)} y={8} width={x(1) - x(0)} height={26} rx={5} fill={c.textMuted} fillOpacity={0.12} />
        <Rect x={x(0)} y={8} width={x(r.pe) - x(0)} height={26} rx={5} fill={c.secondary} fillOpacity={0.4} />
        <Rect x={x(a)} y={8} width={Math.max(1, x(b) - x(a))} height={26} fill={r.po >= r.pe ? c.accent : c.danger} fillOpacity={0.45} />
        <Line x1={x(r.po)} y1={3} x2={x(r.po)} y2={40} stroke={c.text} strokeWidth={2.5} />
        {[0, 0.5, 1].map((v) => (
          <SvgText key={v} x={x(v)} y={56} fontSize={11} textAnchor={v === 0 ? 'start' : v === 1 ? 'end' : 'middle'} fill={c.text}>
            {`${v * 100}%`}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

const START = COHENKAP_EXAMPLES[0]!.fields;

export default function CohenKapLab() {
  const { c } = useTheme();
  const [t, setT] = useState<CohenKapFields>(START);
  const parsed = parseCohenKap(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CohenKapResult>(() => solveCohenKap(parseCohenKap(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCohenKap(parsed.values));
  const r = last;
  const f = fmtCohenKap;

  return (
    <Screen title="Cohen’s kappa" subtitle="Two people judge the same things. How much of their agreement is more than luck?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {COHENKAP_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`kap-example-${i}`} />
              ))}
            </Row>
            <Input label="Counts: rows are judge A, columns judge B" value={t.table} onChangeText={(table) => setT({ ...t, table })} multiline numberOfLines={4} autoCorrect={false} testID="kap-table" />
            <Row wrap gap={space.xs}>
              <Chip label="No weights" selected={t.weight === 'none'} onPress={() => setT({ ...t, weight: 'none' })} testID="kap-none" />
              <Chip label="Linear weights" selected={t.weight === 'linear'} onPress={() => setT({ ...t, weight: 'linear' })} testID="kap-linear" />
              <Chip label="Squared weights" selected={t.weight === 'square'} onPress={() => setT({ ...t, weight: 'square' })} testID="kap-square" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="kap-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="kap-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the judges said</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Table of counts. ${r.input.table.map((row, i) => `Judge A category ${i + 1}: ${row.join(', ')}.`).join(' ')}`} style={{ alignItems: 'center' }}>
              <Grid r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="=" label="they agree" />
              <LegendItem color={c.warning} mark="≠" label="they differ" />
              <LegendItem color={c.textMuted} mark="( )" label="by luck alone" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Agreement above luck</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Luck gives ${f(100 * r.pe)} percent and the judges reach ${f(100 * r.po)} percent.`} style={{ alignItems: 'center' }}>
              <Bar r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="■" label="luck" />
              {r.po >= r.pe ? <LegendItem color={c.accent} mark="■" label="more than luck" /> : <LegendItem color={c.danger} mark="■" label="short of luck" />}
              <LegendItem color={c.text} mark="|" label="observed" />
            </Row>
            <T variant="small" testID="kap-work">{`Without weights: κ = (${f(r.po)} − ${f(r.pe)}) / (1 − ${f(r.pe)}) = ${f(r.plain)}, with a 95% interval from ${f(r.low)} to ${f(r.high)}.`}</T>
            {r.input.weight !== 'none' ? <T variant="small" testID="kap-weighted">{`With weights, a miss by two categories costs ${r.input.weight === 'linear' ? 'twice' : 'four times'} as much as a miss by one: κ = ${f(r.kappa)}. The bar and the interval are for the plain kappa.`}</T> : null}
            <T variant="small" testID="kap-most">{r.most > 1 - 1e-9 ? 'Both judges used each category equally often, so kappa could have reached 1.' : `The judges did not use the categories equally often, so with these totals kappa could not go above ${f(r.most)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"luck = Σ (row total · column total) / n²\nκ = (observed − luck) / (1 − luck)"}
            </T>
            <T variant="small">{"Two judges who guess still agree sometimes. Kappa asks what part of the room above luck they have filled: 1 is full agreement, 0 is no better than luck."}</T>
            <T variant="small">{"When nearly all items belong to one category, luck alone agrees often. Then kappa can be low although the judges agree on nine items out of ten. Always report both numbers."}</T>
            <T variant="small">{"Use weights only when the categories have an order, such as grades. With two categories they change nothing."}</T>
            <T variant="small">{"It is used to check labels before training a model, diagnoses, and marks given by two teachers."}</T>
            <T variant="caption" tone="faint">
              {"For exactly two judges who work on their own; for more, use Fleiss’ kappa. The words (slight, fair, moderate) are a custom from Landis and Koch, not a law. The interval is an approximation for large samples and is rough for small ones or for a kappa near 1."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cohenkap" />
      </Stack>
    </Screen>
  );
}
