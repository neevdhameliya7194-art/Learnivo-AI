import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseDispatch, showDispatch, showDispatchFine, solveDispatch, type DispatchResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three units', units: '561 7.92 0.001562 150 600\n310 7.85 0.00194 100 400\n78 7.97 0.00482 50 200', demand: '850' },
  { label: 'Cheap coal, limit reached', units: '459 6.48 0.00128 150 600\n310 7.85 0.00194 100 400\n78 7.97 0.00482 50 200', demand: '850' },
  { label: 'Two units', units: '400 6 0.004 50 300\n300 7 0.003 50 400', demand: '400' },
];

/** Incremental cost of every unit against its output, between its limits, with the λ they share. */
function Curves({ r, width }: { r: DispatchResult; width: number }) {
  const { c } = useTheme();
  const { units } = r.input;
  const [left, right, top, base] = [42, width - 26, 14, 216];
  const most = Math.max(...units.map((u) => u.max));
  const ends = units.flatMap((u) => [u.b + 2 * u.c * u.min, u.b + 2 * u.c * u.max]);
  const pad = 0.08 * (Math.max(...ends) - Math.min(...ends));
  const [lo, hi] = [Math.min(...ends) - pad, Math.max(...ends) + pad];
  const X = (p: number) => left + (p / most) * (right - left);
  const Y = (v: number) => base - ((v - lo) / (hi - lo)) * (base - top);
  return (
    <Svg width={width} height={252}>
      <Line x1={left} y1={top} x2={left} y2={base} stroke={c.text} strokeWidth={1.2} />
      <Line x1={left} y1={base} x2={right} y2={base} stroke={c.text} strokeWidth={1.2} />
      {[lo + pad, hi - pad].map((v) => (
        <SvgText key={v} x={left - 5} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {showDispatch(Number(v.toPrecision(3)))}
        </SvgText>
      ))}
      {[0, most / 2, most].map((p) => (
        <SvgText key={p} x={X(p)} y={base + 15} fontSize={11} textAnchor="middle" fill={c.text}>
          {showDispatchFine(p)}
        </SvgText>
      ))}
      <SvgText x={(left + right) / 2} y={base + 30} fontSize={11} textAnchor="middle" fill={c.text}>
        output of the unit, MW
      </SvgText>
      {r.lambda === null ? null : (
        <G>
          <Line x1={left} y1={Y(r.lambda)} x2={right} y2={Y(r.lambda)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
          <SvgText x={right} y={Y(r.lambda) - 6} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
            {`λ = ${showDispatch(r.lambda)}`}
          </SvgText>
        </G>
      )}
      {units.map((u, i) => {
        const x = r.shares[i]!;
        return (
          <G key={i}>
            <Line x1={X(u.min)} y1={Y(u.b + 2 * u.c * u.min)} x2={X(u.max)} y2={Y(u.b + 2 * u.c * u.max)} stroke={c.secondary} strokeWidth={2.4} />
            <SvgText x={X(u.max) + 10} y={Y(u.b + 2 * u.c * u.max) + 4} fontSize={12} fontWeight="700" fill={c.text}>
              {String(i + 1)}
            </SvgText>
            <Line x1={X(x.p)} y1={Y(x.incremental)} x2={X(x.p)} y2={base} stroke={x.at ? c.danger : c.accent} strokeWidth={1.4} strokeDasharray="3 3" />
            <Circle cx={X(x.p)} cy={Y(x.incremental)} r={6} fill={x.at ? c.danger : c.accent} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function DispatchLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [units, setUnits] = useState(e0.units);
  const [demand, setDemand] = useState(e0.demand);
  const [width, setWidth] = useState(320);
  const parsed = parseDispatch(units, demand);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DispatchResult>(() => solveDispatch(parseDispatch(e0.units, e0.demand).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDispatch(parsed.values));
  const r = last;
  const F = showDispatchFine;

  return (
    <Screen title="Economic load dispatch" subtitle="Several power stations, one demand. Who should generate how much, to burn the least fuel?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={units === x.units && demand === x.demand}
                  onPress={() => {
                    setUnits(x.units);
                    setDemand(x.demand);
                  }}
                  testID={`ed-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Units, one on each line: a, b, c, least MW, most MW" value={units} onChangeText={setUnits} multiline numberOfLines={4} autoCorrect={false} testID="ed-units" />
            <Input label="Demand (MW)" value={demand} onChangeText={setDemand} keyboardType="decimal-pad" testID="ed-demand" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ed-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Each unit burns fuel worth a + b·P + c·P² an hour at P MW. The amounts are examples; any currency works the same way.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ed-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">Cost of one more MWh, in ₹</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Incremental cost against output. ${r.shares.map((x, i) => `Unit ${i + 1} gives ${F(x.p)} MW at ${showDispatch(x.incremental)}${x.at ? `, held at its ${x.at === 'max' ? 'most' : 'least'}` : ''}`).join('; ')}.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="∕" label="Incremental cost of a unit" />
              <LegendItem color={c.accent} mark="●" label="Running at λ" />
              <LegendItem color={c.danger} mark="●" label="Held at a limit" />
              <LegendItem color={c.warning} mark="┄" label="λ" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Output and cost of every unit"
              header={['unit', 'MW', '₹/MWh', '₹/h', 'limit']}
              rows={r.shares.map((x, i) => [String(i + 1), F(x.p), showDispatch(x.incremental), F(x.cost), x.at === 'max' ? 'most' : x.at === 'min' ? 'least' : '—'])}
              testID="ed-table"
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ed-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'dF₁/dP₁ = dF₂/dP₂ = … = λ\nPᵢ = (λ − bᵢ) / 2cᵢ     ΣPᵢ = D'}
            </T>
            <T variant="small">If one unit makes the next MWh more cheaply than another, shift some load to it and save. The saving stops when all their incremental costs are equal. The constant a is paid anyway, so it does not affect the shares.</T>
            <T variant="small">A unit held at its most has an incremental cost at or below λ: it would be worth running harder, but it cannot. A unit held at its least has one at or above λ.</T>
            <T variant="caption" tone="faint">
              Every unit is taken to be switched on already; choosing which to run is unit commitment. Line losses are left out. With them, each incremental cost is multiplied by a penalty factor.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dispatch" />
      </Stack>
    </Screen>
  );
}
