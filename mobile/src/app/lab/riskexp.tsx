import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRisk, showRisk, showRiskPct, solveRisk, type RiskResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  risks: string;
  cutoff: string;
}

const EXAMPLES: Example[] = [
  {
    label: 'Five project risks',
    risks: 'Reuse shortfall, 80, 25200\nStaff turnover, 30, 40000\nLate hardware, 10, 15000\nUnclear requirements, 50, 18000, 20, 4000\nServer outage, 5, 30000',
    cutoff: '80',
  },
  { label: 'Mitigation worth it?', risks: 'Data loss, 40, 1000, 30, 200\nVendor delay, 20, 2000, 10, 200', cutoff: '50' },
  { label: 'One reuse risk', risks: 'Reuse shortfall, 80, 25200', cutoff: '80' },
  { label: 'Many small risks', risks: 'Scope creep, 60, 9000\nTool licence, 20, 4000\nTester leaves, 15, 12000\nSlow reviews, 70, 2000\nSecurity bug, 5, 50000\nBad estimate, 40, 6000', cutoff: '70' },
];

/** One bar per risk (largest exposure first) with the running share of the total as a step line. */
function Bars({ r, width }: { r: RiskResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 560));
  const rowH = 26;
  const top = 8;
  const L = 8;
  const R = 54;
  const h = top + r.rows.length * rowH + 22;
  const max = r.rows[0]!.exposure;
  const X = (v: number) => L + (v / max) * (w - L - R);
  const cutY = top + r.managedCount * rowH;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.rows.map((row, i) => {
          const y = top + i * rowH;
          const color = row.managed ? c.accent : c.textFaint;
          return (
            <G key={row.name}>
              <Rect x={L} y={y + 3} width={Math.max(2, X(row.exposure) - L)} height={rowH - 6} rx={4} fill={color} fillOpacity={row.managed ? 0.35 : 0.2} stroke={color} strokeWidth={1.5} />
              <SvgText x={L + 6} y={y + rowH / 2 + 4} fontSize={11} fill={c.text}>
                {`${row.rank}. ${row.name.length > 26 ? `${row.name.slice(0, 25)}…` : row.name}  ${showRisk(row.exposure)}`}
              </SvgText>
              <SvgText x={w - 4} y={y + rowH / 2 + 4} fontSize={11} fill={c.text} textAnchor="end">
                {showRiskPct(row.cumShare)}
              </SvgText>
            </G>
          );
        })}
        {r.managedCount < r.rows.length ? <Line x1={L} y1={cutY} x2={w - 4} y2={cutY} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" /> : null}
        <SvgText x={w - 4} y={h - 6} fontSize={10} fill={c.text} textAnchor="end">
          running share
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RiskExposureLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [risks, setRisks] = useState(e0.risks);
  const [cutoff, setCutoff] = useState(e0.cutoff);
  const [width, setWidth] = useState(320);
  const parsed = parseRisk(risks, cutoff);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RiskResult>(() => solveRisk(parseRisk(e0.risks, e0.cutoff).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRisk(parsed.values));
  const r = last;
  const hasRrl = r.rows.some((x) => x.rrl !== undefined);

  return (
    <Screen title="Risk exposure and leverage" subtitle="Rank project risks by probability × cost, find the few to manage first, and check whether a mitigation step pays for itself." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={risks === e.risks && cutoff === e.cutoff}
                  onPress={() => {
                    setRisks(e.risks);
                    setCutoff(e.cutoff);
                  }}
                  testID={`rx-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Risks, one per line: name, probability %, cost (optional: probability % after mitigation, mitigation cost)"
              value={risks}
              onChangeText={setRisks}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              style={{ minHeight: 120 }}
              testID="rx-risks"
            />
            <View style={{ maxWidth: 220 }}>
              <Input label="Cutoff: share of the total to cover (%)" value={cutoff} onChangeText={setCutoff} keyboardType="numbers-and-punctuation" testID="rx-cutoff" />
            </View>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="rx-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Risk table</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Risks by exposure: ${r.rows.map((x) => `${x.name} ${showRisk(x.exposure)}`).join(', ')}. The first ${r.managedCount} are above the cutoff line.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Manage first (above the cutoff)" />
              <LegendItem color={c.textFaint} mark="■" label="Monitor" />
              {r.managedCount < r.rows.length ? <LegendItem color={c.danger} mark="┅" label="Cutoff line" /> : null}
            </Row>
            <MonoTable
              label="Sorted by exposure"
              header={hasRrl ? ['#', 'Risk', 'P %', 'Cost', 'RE', 'Share', 'RRL'] : ['#', 'Risk', 'P %', 'Cost', 'RE', 'Share']}
              rows={r.rows.map((x) => {
                const base = [String(x.rank), x.name, showRisk(x.prob), showRisk(x.cost), showRisk(x.exposure), showRiskPct(x.share)];
                return hasRrl ? [...base, x.rrl === undefined ? '' : showRisk(x.rrl)] : base;
              })}
              testID="rx-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Risk exposure RE = P × C: the probability that the risk happens times what it costs if it does. The sum over all risks is the expected loss of the project.'}</T>
            <T variant="small">{'Sort the risk table by exposure and draw a cutoff line: a few risks usually carry most of the exposure. Those get a mitigation, monitoring and management (RMMM) plan; the rest are only watched.'}</T>
            <T variant="small">{'Risk reduction leverage = (RE before − RE after) ÷ cost of the step. Above 1 the step saves more expected loss than it costs.'}</T>
            <T variant="caption" tone="faint">
              {'Probabilities and costs are estimates, so the ranking is only as good as they are. Risks are treated as independent, impact is a single cost (no schedule or quality scales) and mitigation changes only the probability.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="risk" />
      </Stack>
    </Screen>
  );
}
