import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { npvAt, parseNpv, showNpvMoney, solveNpv, type NpvResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Late money or steady money', rate: '10', a: '-100000 10000 10000 10000 20000 100000', b: '-100000 30000 30000 30000 30000 30000' },
  { label: 'NPV against IRR', rate: '10', a: '-1000 1300', b: '-10000 12000' },
  { label: 'One project', rate: '12', a: '-50000 15000 20000 25000', b: '' },
  { label: 'Two IRRs', rate: '20', a: '-1000 2500 -1540', b: '' },
];

/** NPV against the discount rate: each curve crosses zero at that project's IRR. */
function NpvPicture({ r, width }: { r: NpvResult; width: number }) {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary];
  const height = 210;
  const left = 8;
  const top = 18;
  const plotW = width - left - 12;
  const plotH = height - top - 28;
  const irrs = r.projects.map((p) => p.irr ?? 0);
  const maxRate = Math.min(100, Math.max(20, Math.ceil((Math.max(r.input.rate, ...irrs) * 1.4) / 10) * 10));
  const curves = r.input.projects.map((p) => Array.from({ length: 81 }, (_, i) => ({ x: (maxRate * i) / 80, y: npvAt(p.flows, (maxRate * i) / 80) })));
  const ys = curves.flat().map((q) => q.y);
  const lo = Math.min(0, ...ys);
  const hi = Math.max(0, ...ys);
  const pad = (hi - lo || 1) * 0.08;
  const X = (x: number) => left + (x / maxRate) * plotW;
  const Y = (y: number) => top + plotH - ((y - lo + pad) / (hi - lo + 2 * pad)) * plotH;
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={Y(0)} x2={left + plotW} y2={Y(0)} stroke={c.text} strokeWidth={1} />
        <Line x1={X(r.input.rate)} y1={top} x2={X(r.input.rate)} y2={top + plotH} stroke={c.warning} strokeWidth={1.5} strokeDasharray="6 4" />
        {curves.map((pts, i) => (
          <Polyline key={i} points={pts.map((q) => `${X(q.x).toFixed(1)},${Y(q.y).toFixed(1)}`).join(' ')} fill="none" stroke={colors[i]} strokeWidth={2.2} strokeDasharray={i ? '7 4' : undefined} />
        ))}
        {r.projects.map((p, i) => (
          <G key={p.name}>
            <Circle cx={X(r.input.rate)} cy={Y(p.npv)} r={4.5} fill={colors[i]} stroke={c.card} strokeWidth={1.5} />
            {p.irr !== null && p.irr >= 0 && p.irr <= maxRate ? <Circle cx={X(p.irr)} cy={Y(0)} r={4.5} fill={c.card} stroke={colors[i]} strokeWidth={2.2} /> : null}
          </G>
        ))}
        <SvgText x={left + 4} y={12} fontSize={10} fill={c.text}>
          NPV
        </SvgText>
        <SvgText x={left} y={height - 8} fontSize={10} fill={c.text}>
          0%
        </SvgText>
        <SvgText x={left + plotW / 2} y={height - 8} fontSize={10} textAnchor="middle" fill={c.text}>
          discount rate
        </SvgText>
        <SvgText x={left + plotW} y={height - 8} fontSize={10} textAnchor="end" fill={c.text}>
          {`${maxRate}%`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function NpvLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [rate, setRate] = useState(e0.rate);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [width, setWidth] = useState(320);
  const parsed = parseNpv(rate, a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NpvResult>(() => solveNpv(parseNpv(e0.rate, e0.a, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNpv(parsed.values));
  const r = last;
  const colors = [c.accent, c.secondary];

  return (
    <Screen title="Project selection: NPV and IRR" subtitle="Which software project is worth funding? Compare payback, ROI, net present value and IRR." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={rate === x.rate && a === x.a && b === x.b}
                  onPress={() => {
                    setRate(x.rate);
                    setA(x.a);
                    setB(x.b);
                  }}
                  testID={`npv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Discount rate (% a year)" value={rate} onChangeText={setRate} keyboardType="numbers-and-punctuation" testID="npv-rate" />
            <Input label="Project A: cash flow each year, year 0 first" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="npv-a" />
            <Input label="Project B (leave empty for one project)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="npv-b" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="npv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="npv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.projects.map((p) => (
              <Stack key={p.name} gap={space.xs}>
                <T variant="smallStrong">{`Project ${p.name}`}</T>
                {p.lines.map((line, i) => (
                  <T key={i} variant="small" testID={`npv-line-${p.name}`}>
                    {line}
                  </T>
                ))}
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">NPV against the discount rate</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Curves of net present value against the discount rate, marked at ${r.input.rate} percent. ${r.projects.map((p) => `Project ${p.name} is worth ${showNpvMoney(p.npv)} there${p.irr === null ? '' : ` and crosses zero at ${p.irr.toFixed(2)} percent`}`).join('. ')}.`}
            >
              <NpvPicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {r.projects.map((p, i) => (
                <LegendItem key={p.name} color={colors[i]!} mark={i ? '┅' : '━'} label={`Project ${p.name}`} />
              ))}
              <LegendItem color={c.warning} mark="┅" label={`Your rate, ${r.input.rate}%`} />
              <LegendItem color={c.textMuted} mark="○" label="IRR: the curve crosses 0" />
            </Row>
          </Stack>
        </Card>

        {r.projects.map((p) => (
          <Card key={p.name}>
            <Stack gap={space.sm}>
              <T variant="h3">{`Project ${p.name}, year by year`}</T>
              <MonoTable
                label={`Project ${p.name} year by year`}
                header={['Year', 'Cash', 'Factor', 'Present', 'Total', 'PV total']}
                rows={p.years.map((y) => [String(y.year), showNpvMoney(y.flow), y.factor.toFixed(4), showNpvMoney(y.present), showNpvMoney(y.cumulative), showNpvMoney(y.cumulativePresent)])}
                testID={`npv-table-${p.name}`}
              />
            </Stack>
          </Card>
        ))}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'present value = cash/(1 + r)^year\nNPV = sum of all present values\nROI = average yearly profit/investment'}
            </T>
            <T variant="small">{'Payback ignores everything after the money is recovered, and ROI ignores when the money arrives. NPV counts both, so prefer the project with the larger positive NPV.'}</T>
            <T variant="small">{'IRR is handy for comparing with a bank rate, but it ignores size: a small project can have a high IRR and still add little.'}</T>
            <T variant="caption" tone="faint">
              {'For learning, not investment advice. Cash flows are taken at the end of each year, payback assumes money arrives evenly within a year, and tax, inflation and risk are ignored.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="npv" />
      </Stack>
    </Screen>
  );
}
