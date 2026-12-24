import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseForecast, solveForecast, type ForecastMethod, type ForecastResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const DEMAND = '120, 132, 128, 140, 136, 150, 145, 158';
const EXAMPLES: { label: string; data: string; method: ForecastMethod; param: string }[] = [
  { label: 'Rising demand, α = 0.3', data: DEMAND, method: 'ses', param: '0.3' },
  { label: 'Same, 3-month average', data: DEMAND, method: 'ma', param: '3' },
  { label: 'Quick to react, α = 0.8', data: DEMAND, method: 'ses', param: '0.8' },
  { label: 'Steady with noise, α = 0.2', data: '50, 52, 49, 51, 50, 48, 52, 50', method: 'ses', param: '0.2' },
  { label: 'A month with no sales', data: '12, 9, 0, 15, 9, 11', method: 'ma', param: '2' },
];

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');

/** Actual values as a solid line, forecasts as a dashed line that runs one period further. */
function ForecastChart({ r, width }: { r: ForecastResult; width: number }) {
  const { c } = useTheme();
  const height = 220;
  const left = 44;
  const right = 14;
  const top = 14;
  const bottom = 30;
  const n = r.rows.length;
  const forecasts = [...r.rows.map((x) => x.forecast), r.next];
  const all = [...r.rows.map((x) => x.actual), ...forecasts.filter((v): v is number => v !== undefined)];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const x = (period: number) => left + ((period - 1) * (width - left - right)) / n;
  const y = (v: number) => top + ((hi - v) * (height - top - bottom)) / (hi - lo);
  const every = n + 1 > 13 ? 2 : 1;
  const points = forecasts.map((v, i) => (v === undefined ? undefined : { p: i + 1, v })).filter((q): q is { p: number; v: number } => q !== undefined);
  return (
    <Svg width={width} height={height}>
      <Rect x={x(n) + (x(n + 1) - x(n)) / 2} y={top} width={(x(n + 1) - x(n)) / 2 + right - 2} height={height - top - bottom} fill={c.accent} fillOpacity={0.1} />
      <Line x1={left} y1={top} x2={left} y2={height - bottom} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} stroke={c.border} strokeWidth={1} />
      {[hi - pad, (hi + lo) / 2, lo + pad].map((v, i) => (
        <G key={i}>
          <Line x1={left} y1={y(v)} x2={width - right} y2={y(v)} stroke={c.border} strokeWidth={1} strokeDasharray="2 4" />
          <SvgText x={left - 6} y={y(v) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
            {show(Number(v.toPrecision(3)))}
          </SvgText>
        </G>
      ))}
      {Array.from({ length: n + 1 }, (_, i) => i + 1)
        .filter((p) => (p - 1) % every === 0 || p === n + 1)
        .map((p) => (
          <SvgText key={p} x={x(p)} y={height - bottom + 16} fontSize={11} fontWeight={p === n + 1 ? '700' : '400'} textAnchor="middle" fill={p === n + 1 ? c.accent : c.textMuted}>
            {p}
          </SvgText>
        ))}
      <Polyline points={r.rows.map((q) => `${x(q.period)},${y(q.actual)}`).join(' ')} fill="none" stroke={c.text} strokeWidth={2} />
      <Polyline points={points.map((q) => `${x(q.p)},${y(q.v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2} strokeDasharray="6 4" />
      {r.rows.map((q) => (
        <Circle key={`a${q.period}`} cx={x(q.period)} cy={y(q.actual)} r={3.5} fill={c.text} />
      ))}
      {points.map((q) => (
        <Circle key={`f${q.p}`} cx={x(q.p)} cy={y(q.v)} r={q.p === n + 1 ? 6 : 3.5} fill={c.card} stroke={c.accent} strokeWidth={2} />
      ))}
    </Svg>
  );
}

export default function ForecastLab() {
  const { c } = useTheme();
  const [data, setData] = useState(EXAMPLES[0]!.data);
  const [method, setMethod] = useState<ForecastMethod>(EXAMPLES[0]!.method);
  const [param, setParam] = useState(EXAMPLES[0]!.param);
  const [width, setWidth] = useState(320);
  const parsed = parseForecast(data, method, param);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ForecastResult>(() => solveForecast(parseForecast(DEMAND, 'ses', '0.3').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveForecast(parsed.values));
  const r = last;
  const ses = r.input.method === 'ses';
  const n = r.rows.length;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setData(e.data);
    setMethod(e.method);
    setParam(e.param);
  };
  const choose = (m: ForecastMethod) => {
    if (m === method) return;
    setMethod(m);
    setParam(m === 'ses' ? '0.3' : '3');
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => data === e.data && method === e.method && param === e.param;

  return (
    <Screen title="Forecasting" subtitle="What will next period be? Moving average and exponential smoothing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`fc-example-${i}`} />
              ))}
            </Row>
            <Input label="Actual values, oldest first (3 to 24)" value={data} onChangeText={setData} testID="fc-data" />
            <Row wrap gap={space.xs}>
              <Chip label="Exponential smoothing" selected={method === 'ses'} onPress={() => choose('ses')} testID="fc-method-ses" />
              <Chip label="Moving average" selected={method === 'ma'} onPress={() => choose('ma')} testID="fc-method-ma" />
            </Row>
            <Input
              label={method === 'ses' ? 'Smoothing constant α (above 0, at most 1)' : 'Window k (periods averaged)'}
              value={param}
              onChangeText={setParam}
              keyboardType={method === 'ses' ? 'decimal-pad' : 'number-pad'}
              testID="fc-param"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Actual against forecast</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Line chart of ${n} actual values and the forecasts made for them. The forecast for period ${n + 1} is ${show(r.next)}.`}
            >
              <ForecastChart r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="—" label="Actual" />
              <LegendItem color={c.accent} mark="┄" label="Forecast (dashed)" />
              <LegendItem color={c.accent} mark="○" label={`Period ${n + 1}: ${show(r.next)}`} />
            </Row>
            <T variant="caption" tone="muted">
              {ses ? 'A small α gives a smooth line that reacts slowly; a large α follows the latest value closely, noise and all.' : 'A long window gives a smooth line that lags behind a trend; a short window reacts faster but passes on more noise.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`fc-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable
              label="Each period: actual value, forecast and error (actual − forecast)"
              header={['Period', 'Actual', 'Forecast', 'Error']}
              rows={[...r.rows.map((q) => [String(q.period), show(q.actual), q.forecast === undefined ? '' : show(q.forecast), q.error === undefined ? '' : show(q.error)]), [String(n + 1), '', show(r.next), '']]}
              testID="fc-table"
            />
            <T variant="caption" tone="muted">
              {ses ? 'Period 1 is not scored: its forecast is set equal to the actual value.' : `The first ${r.input.param} periods have no forecast: the window is not full yet.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{ses ? 'Other values of α on this data' : 'Other windows on this data'}</T>
            <MonoTable
              label={ses ? 'Error measures for other smoothing constants' : 'Error measures for other windows'}
              header={[ses ? 'α' : 'k', 'MAD', 'MSE', '']}
              rows={r.options.map((o) => [show(o.param), show(o.mad), show(o.mse), o.param === r.bestParam ? 'lowest MSE' : o.param === r.input.param ? 'yours' : ''])}
              testID="fc-options"
            />
            {ses ? null : (
              <T variant="caption" tone="muted">
                A longer window is scored on fewer periods, so compare windows with care.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'moving average:  F(t+1) = (A(t) + … + A(t−k+1)) / k\nsmoothing:       F(t+1) = α·A(t) + (1 − α)·F(t)\n                        = F(t) + α·(A(t) − F(t))\nerror e = A − F\nMAD = mean |e|   MSE = mean e²   MAPE = mean |e|/A × 100'}
            </T>
            <T variant="small">{'Exponential smoothing is a weighted average of every past value, with weights α, α(1 − α), α(1 − α)², … that fall with age. It needs only the last forecast and the last actual value.'}</T>
            <T variant="small">{'A bias far from 0 means the forecasts are on one side all the time, which is what happens when either method chases a steady trend.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: both methods assume a level with no trend and no season, and forecast only one period ahead. The first forecast is set to the first actual value (some books use an average of early values instead). MSE punishes large errors more than MAD does; MAPE cannot be used when an actual value is 0. Trend needs Holt’s method and seasons need Winters’ method, which are not shown here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="forecast" />
      </Stack>
    </Screen>
  );
}
