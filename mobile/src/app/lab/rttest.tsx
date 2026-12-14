import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseRtt, sig4, solveRtt, type RttOrder, type RttResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; samples: string; order: RttOrder; est: string; dev: string }[] = [
  { label: 'Textbook: start 100 and 5 ms', samples: '106 120 140 90 115', order: 'textbook', est: '100', dev: '5' },
  { label: 'RFC 6298 from the first sample', samples: '100 120 95 130 110 105', order: 'rfc', est: '', dev: '' },
  { label: 'Timeouts and backoff', samples: '100 120 x x 110 115', order: 'rfc', est: '', dev: '' },
  { label: 'A sudden jump', samples: '50 52 49 51 150 148 152', order: 'rfc', est: '', dev: '' },
];

/** Samples as dots, EstimatedRTT and the timeout as lines, timeouts as dashed markers. */
function Chart({ r, width }: { r: RttResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const h = 200;
  const left = 46;
  const right = w - 12;
  const top = 12;
  const bottom = h - 30;
  const rows = r.rows;
  const vals = rows.flatMap((x) => [x.sample, x.est, x.timeout]).filter((v): v is number => v !== null);
  if (r.input.start) vals.push(r.input.start.est + r.input.k * r.input.start.dev);
  const max = Math.max(...vals) * 1.05;
  const X = (i: number) => left + ((right - left) * (i + 0.5)) / rows.length;
  const Y = (v: number) => bottom - ((bottom - top) * v) / max;
  const line = (f: (x: (typeof rows)[number]) => number | null) =>
    rows
      .map((x, i) => [i, f(x)] as const)
      .filter(([, v]) => v !== null)
      .map(([i, v]) => `${X(i)},${Y(v!)}`)
      .join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        {rows.map((x, i) =>
          x.sample === null ? (
            <G key={`t${i}`}>
              <Line x1={X(i)} y1={top} x2={X(i)} y2={bottom} stroke={c.danger} strokeWidth={1.5} strokeDasharray="4 3" />
              <SvgText x={X(i)} y={bottom + 13} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
                x
              </SvgText>
            </G>
          ) : (
            <SvgText key={`n${i}`} x={X(i)} y={bottom + 13} fontSize={9} fill={c.text} textAnchor="middle">
              {String(i + 1)}
            </SvgText>
          ),
        )}
        <Polyline points={line((x) => x.timeout)} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Polyline points={line((x) => x.est)} fill="none" stroke={c.accent} strokeWidth={2.5} />
        {rows.map((x, i) => (x.sample === null ? null : <Circle key={`s${i}`} cx={X(i)} cy={Y(x.sample)} r={4} fill={c.warning} stroke={c.text} strokeWidth={1} />))}
        <SvgText x={left - 4} y={top + 4} fontSize={9} fill={c.text} textAnchor="end">
          {`${sig4(max)}`}
        </SvgText>
        <SvgText x={left - 4} y={bottom + 4} fontSize={9} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={(left + right) / 2} y={h - 3} fontSize={9} fill={c.text} textAnchor="middle">
          {'Entry (ms upwards)'}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RttLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [samples, setSamples] = useState(e0.samples);
  const [order, setOrder] = useState<RttOrder>(e0.order);
  const [est, setEst] = useState(e0.est);
  const [dev, setDev] = useState(e0.dev);
  const [alpha, setAlpha] = useState('0.125');
  const [beta, setBeta] = useState('0.25');
  const [k, setK] = useState('4');
  const [width, setWidth] = useState(320);
  const parsed = parseRtt(samples, alpha, beta, k, order, est, dev);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RttResult>(() => solveRtt(parseRtt(e0.samples, '0.125', '0.25', '4', e0.order, e0.est, e0.dev).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRtt(parsed.values));
  const r = last;
  const f = (v: number | null) => (v === null ? '–' : sig4(v));

  return (
    <Screen title="Round-trip time and TCP timeout" subtitle="EstimatedRTT, DevRTT and the retransmission timeout after every SampleRTT (Jacobson/Karels), with Karn's rule and exponential backoff on a timeout." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={samples === e.samples && order === e.order && est === e.est && dev === e.dev}
                  onPress={() => {
                    setSamples(e.samples);
                    setOrder(e.order);
                    setEst(e.est);
                    setDev(e.dev);
                    setAlpha('0.125');
                    setBeta('0.25');
                    setK('4');
                  }}
                  testID={`rtt-example-${i}`}
                />
              ))}
            </Row>
            <Input label="SampleRTT values in ms, in order (x = a timeout)" value={samples} onChangeText={setSamples} autoCapitalize="none" autoCorrect={false} testID="rtt-samples" />
            <Row wrap gap={space.xs}>
              <Chip label="RFC 6298: DevRTT first" selected={order === 'rfc'} onPress={() => setOrder('rfc')} testID="rtt-order-rfc" />
              <Chip label="Textbook: estimate first" selected={order === 'textbook'} onPress={() => setOrder('textbook')} testID="rtt-order-textbook" />
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Start EstimatedRTT (ms)" value={est} onChangeText={setEst} keyboardType="decimal-pad" placeholder="first sample" testID="rtt-est" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Start DevRTT (ms)" value={dev} onChangeText={setDev} keyboardType="decimal-pad" placeholder="half of it" testID="rtt-dev" />
              </View>
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 80 }}>
                <Input label="α" value={alpha} onChangeText={setAlpha} keyboardType="decimal-pad" testID="rtt-alpha" />
              </View>
              <View style={{ flex: 1, minWidth: 80 }}>
                <Input label="β" value={beta} onChangeText={setBeta} keyboardType="decimal-pad" testID="rtt-beta" />
              </View>
              <View style={{ flex: 1, minWidth: 80 }}>
                <Input label="K" value={k} onChangeText={setK} keyboardType="decimal-pad" testID="rtt-k" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rtt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Leave both starting values empty to start from the first sample (EstimatedRTT = R, DevRTT = R/2).'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rtt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chart of ${r.rows.length} entries. ${r.rows.map((x) => (x.sample === null ? `Entry ${x.index}: timeout, timeout ${f(x.timeout)} ms` : `Entry ${x.index}: sample ${f(x.sample)}, estimate ${f(x.est)}, timeout ${f(x.timeout)} ms`)).join('. ')}.`}
            >
              <Chart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="●" label="SampleRTT" />
              <LegendItem color={c.accent} mark="━" label="EstimatedRTT" />
              <LegendItem color={c.secondary} mark="━" label="Timeout" />
              <LegendItem color={c.danger} mark="┆" label="Timeout fired (x)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Entry by entry</T>
            <MonoTable
              label="RTT estimates"
              header={['#', 'Sample', 'EstimatedRTT', 'DevRTT', 'Timeout']}
              rows={r.rows.map((x) => [String(x.index), x.sample === null ? 'x' : f(x.sample), f(x.est), f(x.dev), f(x.timeout)])}
              testID="rtt-table"
            />
            {r.rows.map((x) => (
              <T variant="small" key={x.index} testID={`rtt-note-${x.index}`}>
                {`${x.index}. ${x.note}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'EstimatedRTT is an exponentially weighted moving average: α = 1/8 gives each new sample 12.5 % weight and older ones less and less.'}</T>
            <T variant="small">{'DevRTT tracks how much the samples vary; the timeout sits 4 DevRTT above the estimate, so a jumpy path gets a wider safety margin.'}</T>
            <T variant="small">{'Karn: never take a sample from a retransmitted segment (its ACK is ambiguous). On a timeout the timeout doubles until a fresh sample arrives.'}</T>
            <T variant="caption" tone="faint">
              {'RFC 6298 also sets a minimum timeout of 1 s, a clock granularity G and an upper bound; they are left out here so the arithmetic matches textbook problems.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rtt" />
      </Stack>
    </Screen>
  );
}
