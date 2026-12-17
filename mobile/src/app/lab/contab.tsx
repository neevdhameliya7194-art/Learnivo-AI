import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { CHI_ALPHAS, CONTAB_EXAMPLES, parseContab, showChi, solveContab, type ChiAlpha, type ContabResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The table as a grid: observed count large, expected count small; the tint shows the cell's share of χ² and its sign. */
function Grid({ r, width }: { r: ContabResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const left = 34;
  const top = 22;
  const totalW = 52;
  const cw = Math.min(84, (w - left - totalW - 4) / r.cols);
  const rh = 48;
  const maxPart = Math.max(...r.parts.flat(), 1e-9);
  const h = top + (r.rows + 1) * rh + 4;
  return (
    <Svg width={left + r.cols * cw + totalW + 4} height={h}>
      {r.colTotals.map((_, j) => (
        <SvgText key={j} x={left + j * cw + cw / 2} y={14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {`C${j + 1}`}
        </SvgText>
      ))}
      <SvgText x={left + r.cols * cw + totalW / 2} y={14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Total
      </SvgText>
      {r.input.table.map((row, i) => (
        <G key={i}>
          <SvgText x={4} y={top + i * rh + rh / 2 + 4} fontSize={11} fontWeight="bold" fill={c.text}>
            {`R${i + 1}`}
          </SvgText>
          {row.map((o, j) => {
            const e = r.expected[i]![j]!;
            const col = o >= e ? c.accent : c.warning;
            return (
              <G key={j}>
                <Rect x={left + j * cw + 1} y={top + i * rh + 1} width={cw - 2} height={rh - 2} rx={4} fill={col} fillOpacity={0.08 + 0.42 * (r.parts[i]![j]! / maxPart)} stroke={c.border} strokeWidth={1} />
                <SvgText x={left + j * cw + cw / 2} y={top + i * rh + 20} fontSize={14} fontWeight="bold" textAnchor="middle" fill={c.text}>
                  {String(o)}
                </SvgText>
                <SvgText x={left + j * cw + cw / 2} y={top + i * rh + 37} fontSize={10} textAnchor="middle" fill={c.text}>
                  {`E ${showChi(e)}`}
                </SvgText>
              </G>
            );
          })}
          <SvgText x={left + r.cols * cw + totalW / 2} y={top + i * rh + rh / 2 + 4} fontSize={12} textAnchor="middle" fill={c.text}>
            {String(r.rowTotals[i])}
          </SvgText>
        </G>
      ))}
      {r.colTotals.map((t, j) => (
        <SvgText key={j} x={left + j * cw + cw / 2} y={top + r.rows * rh + rh / 2 + 4} fontSize={12} textAnchor="middle" fill={c.text}>
          {String(t)}
        </SvgText>
      ))}
      <SvgText x={left + r.cols * cw + totalW / 2} y={top + r.rows * rh + rh / 2 + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`N ${r.total}`}
      </SvgText>
    </Svg>
  );
}

type Form = { table: string; alpha: ChiAlpha; yates: boolean };
const first: Form = { table: CONTAB_EXAMPLES[0].table, alpha: 0.05, yates: CONTAB_EXAMPLES[0].yates };
const solve = (f: Form) => {
  const p = parseContab(f.table, f.alpha, f.yates);
  return p.values ? { r: solveContab(p.values) } : { error: p.error };
};

export default function ContabLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ContabResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;

  return (
    <Screen title="Contingency tables: chi-square test of independence" subtitle="Are two ways of classifying the same people or things related? Compare each count with what independence would predict." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CONTAB_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={form.table === e.table && form.yates === e.yates} onPress={() => setForm((f) => ({ ...f, table: e.table, yates: e.yates }))} testID={`ct-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Counts, one row per line or separated by semicolons"
              value={form.table}
              onChangeText={(v) => setForm((f) => ({ ...f, table: v }))}
              multiline
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 80 }}
              testID="ct-table"
            />
            <T variant="caption" tone="muted">
              Significance level
            </T>
            <Row wrap gap={space.xs}>
              {CHI_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={form.alpha === a} onPress={() => setForm((f) => ({ ...f, alpha: a }))} testID={`ct-alpha-${a * 100}`} />
              ))}
              <Chip label="Yates' correction (2 × 2)" selected={form.yates} onPress={() => setForm((f) => ({ ...f, yates: !f.yates }))} testID="ct-yates" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ct-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ct-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Observed and expected</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Table of ${r.rows} rows and ${r.cols} columns. ${r.input.table.map((row, i) => `Row ${i + 1}: ${row.map((o, j) => `${o} observed, ${showChi(r.expected[i]![j]!)} expected`).join('; ')}`).join('. ')}.`}
            >
              <Grid r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="more than expected" />
              <LegendItem color={c.warning} mark="■" label="fewer than expected" />
              <LegendItem color={c.text} mark="◐" label="darker = bigger share of χ²" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`ct-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'E = row total × column total ÷ N. χ² = Σ(O − E)² ÷ E with (r − 1)(c − 1) degrees of freedom. Reject independence when χ² is above the critical value.'}</T>
            <T variant="small">{'For 2 × 2: χ² = N(ad − bc)² ÷ (R₁R₂C₁C₂). Yates’ correction subtracts 0.5 from each |O − E| and makes the test more cautious when counts are small.'}</T>
            <T variant="small">{'A significant χ² shows association, not cause. Cramér’s V tells how strong it is, whatever the sample size; χ² alone grows with N.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 5 × 5 tables with at most 11 degrees of freedom (the size of the printed critical value table). The approximation needs expected counts of about 5 or more; Fisher’s exact test is not computed here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="contab" />
      </Stack>
    </Screen>
  );
}
