import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseControlChart, sig4, solveControlChart, type SpcResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SHAFTS = '10.2 9.9 10.1 10.0\n9.8 10.1 10.0 10.2\n10.1 10.0 9.9 10.0\n10.0 10.3 10.1 9.9\n9.9 10.0 10.2 10.1\n10.1 9.8 10.0 10.0\n10.0 10.1 9.9 10.2\n10.2 10.0 10.1 9.9';

const EXAMPLES = [
  { label: 'Shaft diameters (mm)', data: SHAFTS, lsl: '9.5', usl: '10.5' },
  { label: 'One shifted subgroup', data: SHAFTS.replace('10.0 10.3 10.1 9.9', '10.6 10.5 10.7 10.4'), lsl: '', usl: '' },
  { label: 'Process shift: a run', data: '50 49 51 50 48\n49 50 50 48 49\n48 50 49 49 50\n49 48 50 49 50\n50 48 49 49 49\n49 49 48 50 50\n48 49 50 49 49\n51 52 50 51 52\n52 51 53 51 50\n51 52 51 53 52', lsl: '45', usl: '55' },
];

/** One Shewhart chart: points joined in order, the centre line and both limits; signals in red. */
function ControlPlot({ title, values, cl, ucl, lcl, flagged, run, width }: { title: string; values: number[]; cl: number; ucl: number; lcl: number; flagged: boolean[]; run: boolean[]; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const h = 170;
  const left = 50;
  const right = w - 52;
  const top = 18;
  const bottom = h - 22;
  const lo = Math.min(lcl, ...values);
  const hi = Math.max(ucl, ...values);
  const pad = (hi - lo || 1) * 0.12;
  const Y = (v: number) => bottom - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (bottom - top);
  const X = (i: number) => (values.length === 1 ? (left + right) / 2 : left + (i * (right - left)) / (values.length - 1));
  const lines = [
    { v: ucl, label: `UCL ${sig4(ucl)}`, color: c.danger, dash: '6 4' },
    { v: cl, label: `CL ${sig4(cl)}`, color: c.accent, dash: undefined },
    { v: lcl, label: `LCL ${sig4(lcl)}`, color: c.danger, dash: '6 4' },
  ];
  return (
    <Svg width={w} height={h}>
      <G>
        <SvgText x={left} y={11} fontSize={11} fontWeight="bold" fill={c.text}>
          {title}
        </SvgText>
        {lines.map((l) => (
          <G key={l.label}>
            <Line x1={left} y1={Y(l.v)} x2={right} y2={Y(l.v)} stroke={l.color} strokeWidth={1.5} strokeDasharray={l.dash} />
            <SvgText x={right + 4} y={Y(l.v) + 3} fontSize={9} fill={c.text}>
              {l.label}
            </SvgText>
          </G>
        ))}
        <Polyline points={values.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} stroke={c.secondary} strokeWidth={1.5} fill="none" />
        {values.map((v, i) => (
          <G key={i}>
            <Circle cx={X(i)} cy={Y(v)} r={flagged[i] ? 5.5 : 4} fill={flagged[i] ? c.danger : run[i] ? c.warning : c.secondary} stroke={c.text} strokeWidth={flagged[i] ? 1.5 : 0} />
            <SvgText x={X(i)} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
              {String(i + 1)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function ControlChartLab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const ex = EXAMPLES[0]!;
  const [data, setData] = useState(ex.data);
  const [lsl, setLsl] = useState(ex.lsl);
  const [usl, setUsl] = useState(ex.usl);
  const parsed = parseControlChart(data, lsl, usl);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SpcResult>(() => solveControlChart(parseControlChart(ex.data, ex.lsl, ex.usl).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveControlChart(parsed.values));
  const r = last;
  const plotWidth = Math.min(width, 900) - 80;
  const run = r.groups.map((g) => g.inRun);

  return (
    <Screen title="Control charts: X̄ and R" subtitle="Statistical process control: centre lines and limits from subgroups of measurements, points out of control, runs, and process capability." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={data === e.data && lsl === e.lsl && usl === e.usl}
                  onPress={() => {
                    setData(e.data);
                    setLsl(e.lsl);
                    setUsl(e.usl);
                  }}
                  testID={`spc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Subgroups: one per line, 2 to 10 measurements each" value={data} onChangeText={setData} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 150, fontFamily: 'monospace' }} testID="spc-data" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Lower spec limit (optional)" value={lsl} onChangeText={setLsl} keyboardType="numbers-and-punctuation" testID="spc-lsl" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Upper spec limit (optional)" value={usl} onChangeText={setUsl} keyboardType="numbers-and-punctuation" testID="spc-usl" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="spc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="spc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.input.spec ? (
              <T variant="bodyStrong" testID="spc-cap">
                {r.cp === null ? 'Cp and Cpk: no variation, so they cannot be computed.' : `Cp = ${sig4(r.cp)}, Cpk = ${sig4(r.cpk!)}: ${r.cpk! >= 1.33 ? 'capable (Cpk ≥ 1.33)' : r.cpk! >= 1 ? 'just capable (1 ≤ Cpk < 1.33)' : 'not capable (Cpk < 1): some parts fall outside the specification'}.${r.inControl ? '' : ' Capability only means something once the process is in control.'}`}
              </T>
            ) : null}
            <View accessible accessibilityRole="image" accessibilityLabel={`X-bar chart: centre ${sig4(r.xbarbar)}, limits ${sig4(r.xLcl)} to ${sig4(r.xUcl)}; subgroup means ${r.groups.map((g) => sig4(g.mean)).join(', ')}.`} style={{ alignItems: 'center' }}>
              <ControlPlot title="X̄ chart (subgroup means)" values={r.groups.map((g) => g.mean)} cl={r.xbarbar} ucl={r.xUcl} lcl={r.xLcl} flagged={r.groups.map((g) => g.meanOut !== null)} run={run} width={plotWidth} />
            </View>
            <View accessible accessibilityRole="image" accessibilityLabel={`R chart: centre ${sig4(r.rbar)}, limits ${sig4(r.rLcl)} to ${sig4(r.rUcl)}; ranges ${r.groups.map((g) => sig4(g.range)).join(', ')}.`} style={{ alignItems: 'center' }}>
              <ControlPlot title="R chart (subgroup ranges)" values={r.groups.map((g) => g.range)} cl={r.rbar} ucl={r.rUcl} lcl={r.rLcl} flagged={r.groups.map((g) => g.rangeOut !== null)} run={r.groups.map(() => false)} width={plotWidth} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="In control" />
              <LegendItem color={c.danger} mark="●" label="Outside a limit" />
              <LegendItem color={c.warning} mark="●" label="Part of a run of 7+" />
              <LegendItem color={c.accent} mark="━" label="Centre line" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`spc-step-${i + 1}`}>
                {`${i + 1}. ${s}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every subgroup</T>
            <MonoTable
              label="Mean and range of each subgroup"
              header={['#', 'Mean', 'Range', 'Signal']}
              rows={r.groups.map((g) => [String(g.index), sig4(g.mean), sig4(g.range), [g.meanOut ? `X̄ ${g.meanOut}` : '', g.rangeOut ? `R ${g.rangeOut}` : '', g.inRun ? 'run' : ''].filter(Boolean).join(', ') || '—'])}
              testID="spc-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'X̄ chart: X̿ ± A2·R̄. R chart: D3·R̄ to D4·R̄. A2, D3, D4 and d2 come from the table for the subgroup size n.'}</T>
            <T variant="small">{'Look at the R chart first: if the spread is out of control, the X̄ limits (which use R̄) cannot be trusted.'}</T>
            <T variant="small">{'Control limits come from the process; specification limits come from the design. A process can be in control and still not capable: Cp = (USL − LSL)/6σ, Cpk also penalises an off-centre mean.'}</T>
            <T variant="caption" tone="faint">
              {'These are trial limits from the same data. In practice, subgroups with an assignable cause are removed and the limits recomputed. Only the run-of-7 rule is checked here, not every Western Electric rule.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="spc" />
      </Stack>
    </Screen>
  );
}
