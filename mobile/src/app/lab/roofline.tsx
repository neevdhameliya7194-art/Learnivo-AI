import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseRoofline, showRoofline, solveRoofline, type RooflineResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Laptop core', peak: '64', bandwidth: '16', scalar: '8', kernels: 'DAXPY 2/24, Stencil 8/16, MatMul 32/2' },
  { label: 'With measurements', peak: '64', bandwidth: '16', scalar: '', kernels: 'DAXPY 2/24 @ 1.2, FFT 5/4 @ 6, MatMul 32/2 @ 50' },
  { label: 'More bandwidth', peak: '64', bandwidth: '64', scalar: '', kernels: 'DAXPY 2/24, Stencil 8/16, MatMul 32/2' },
  { label: 'At the ridge', peak: '100', bandwidth: '50', scalar: '', kernels: 'Left 1/1, Ridge 2/1, Right 4/1' },
];

/** The roof on two logarithmic axes, with one dot for every loop. */
function Roof({ r, index, width }: { r: RooflineResult; index: number; width: number }) {
  const { c } = useTheme();
  const { peak, bandwidth, scalar } = r.input;
  const [left, right, top, bottom] = [40, width - 12, 26, 222];
  const lg = Math.log10;
  const x0 = Math.floor(lg(Math.min(r.ridge, ...r.rows.map((k) => k.intensity))) - 0.15);
  const x1 = Math.ceil(lg(Math.max(r.ridge, ...r.rows.map((k) => k.intensity))) + 0.15);
  const low = Math.min(peak, bandwidth * 10 ** x0, ...r.rows.map((k) => k.measured ?? k.roof));
  const y0 = Math.floor(lg(low));
  const y1 = Math.ceil(lg(peak) + 0.05);
  const X = (v: number) => left + ((lg(v) - x0) / (x1 - x0)) * (right - left);
  const Y = (v: number) => bottom - ((lg(v) - y0) / (y1 - y0)) * (bottom - top);
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const power = (e: number) => (e >= -3 && e <= 3 ? String(Number((10 ** e).toPrecision(1))) : `1e${e}`);
  const every = (n: number) => Math.max(1, Math.ceil(n / 6));
  const now = r.rows[index]!;
  // On the slope the free space is below and to the right; near the right edge it is above and to the left.
  const after = now.bound === 'memory' && X(now.intensity) < (left + right) / 2;
  return (
    <Svg width={width} height={262}>
      {range(x0, x1).map((e) => (
        <G key={`x${e}`}>
          <Line x1={X(10 ** e)} y1={top} x2={X(10 ** e)} y2={bottom} stroke={c.border} strokeWidth={1} />
          {(e - x0) % every(x1 - x0) ? null : (
            <SvgText x={X(10 ** e)} y={bottom + 16} fontSize={11} fill={c.text} textAnchor={e === x1 ? 'end' : 'middle'}>
              {power(e)}
            </SvgText>
          )}
        </G>
      ))}
      {range(y0, y1).map((e) => (
        <G key={`y${e}`}>
          <Line x1={left} y1={Y(10 ** e)} x2={right} y2={Y(10 ** e)} stroke={c.border} strokeWidth={1} />
          {(e - y0) % every(y1 - y0) ? null : (
            <SvgText x={left - 5} y={Y(10 ** e) + 4} fontSize={11} fill={c.text} textAnchor="end">
              {power(e)}
            </SvgText>
          )}
        </G>
      ))}
      <SvgText x={2} y={13} fontSize={12} fill={c.text}>
        GFLOP/s
      </SvgText>
      <SvgText x={right} y={bottom + 34} fontSize={12} fill={c.text} textAnchor="end">
        flops per byte
      </SvgText>
      {scalar === null ? null : <Line x1={X(scalar / bandwidth)} y1={Y(scalar)} x2={right} y2={Y(scalar)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />}
      <Polyline points={`${X(10 ** x0)},${Y(bandwidth * 10 ** x0)} ${X(r.ridge)},${Y(peak)} ${right},${Y(peak)}`} fill="none" stroke={c.accent} strokeWidth={3} />
      <Line x1={X(now.intensity)} y1={bottom} x2={X(now.intensity)} y2={Y(now.roof)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 4" />
      {r.rows.map((k, i) => (
        <G key={k.name}>
          <Circle cx={X(k.intensity)} cy={Y(k.roof)} r={i === index ? 7 : 4.5} fill={i === index ? c.warning : c.card} stroke={c.warning} strokeWidth={2} />
          {k.measured === null ? null : <Circle cx={X(k.intensity)} cy={Y(k.measured)} r={4} fill={c.danger} />}
        </G>
      ))}
      <SvgText x={X(now.intensity) + (after ? 11 : now.bound === 'memory' ? -9 : 0)} y={Y(now.roof) + (after ? 17 : -12)} fontSize={12} fontWeight="700" fill={c.text} textAnchor={after ? 'start' : X(now.intensity) > left + 90 ? 'end' : 'start'}>
        {`${now.name}: ${showRoofline(now.roof)}`}
      </SvgText>
    </Svg>
  );
}

export default function RooflineLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRoofline(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RooflineResult>(() => solveRoofline(parseRoofline(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRoofline(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const now = r.rows[s.index]!;

  return (
    <Screen title="Roofline model" subtitle="Is a loop held back by the processor or by memory? One chart shows it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`rf-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Peak (GFLOP/s)" value={f.peak} onChangeText={(peak) => setF({ ...f, peak })} keyboardType="decimal-pad" testID="rf-peak" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Memory (GB/s)" value={f.bandwidth} onChangeText={(bandwidth) => setF({ ...f, bandwidth })} keyboardType="decimal-pad" testID="rf-bandwidth" />
              </View>
            </Row>
            <Input label="Peak without SIMD (GFLOP/s, may be empty)" value={f.scalar} onChangeText={(scalar) => setF({ ...f, scalar })} keyboardType="decimal-pad" testID="rf-scalar" />
            <Input label="Loops: name flops/bytes, and @ measured GFLOP/s if known" value={f.kernels} onChangeText={(kernels) => setF({ ...f, kernels })} autoCorrect={false} testID="rf-kernels" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Roofline chart. The roof rises with ${showRoofline(r.input.bandwidth)} GB/s and turns flat at ${showRoofline(r.input.peak)} GFLOP/s from ${showRoofline(r.ridge)} flops per byte. ${r.rows.map((k) => `${k.name} at ${showRoofline(k.intensity)} flops per byte can reach ${showRoofline(k.roof)}`).join('; ')}.`}
            >
              <Roof r={r} index={s.index} width={width} />
            </View>
            <StepControls s={s} note={now.note} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="∕" label="the roof" />
              <LegendItem color={c.warning} mark="●" label="most a loop can reach" />
              {r.input.scalar === null ? null : <LegendItem color={c.secondary} mark="┅" label="ceiling without SIMD" />}
              {r.rows.some((k) => k.measured !== null) ? <LegendItem color={c.danger} mark="●" label="measured" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All loops</T>
            <MonoTable
              label="Every loop with its intensity, its roof and what limits it"
              header={['Loop', 'flops/byte', 'GFLOP/s', 'Limit']}
              rows={r.rows.map((k) => [k.name, showRoofline(k.intensity), showRoofline(k.roof), k.bound === 'compute' ? 'processor' : k.bound === 'memory' ? 'memory' : 'both'])}
              testID="rf-table"
            />
            <T variant="small" testID="rf-ridge">
              {r.lines[0]}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'speed = min(peak, bandwidth × I)\nI = flops ÷ bytes moved\nridge: I = peak ÷ bandwidth'}
            </T>
            <T variant="small">Left of the ridge, cut the bytes: use cache blocking, smaller number types or fewer passes over the data. Right of it, use SIMD, more cores and better instruction order.</T>
            <T variant="small">DAXPY, y = a·x + y, does 2 flops for 24 bytes: it reads x and y and writes y, 8 bytes each. No processor can make up for so few flops per byte.</T>
            <T variant="caption" tone="faint">
              Bytes are those that travel between memory and the last cache, so a loop whose data fits in cache is not described by this roof. The roof is an upper limit, not a forecast. Extra bytes from write-allocate are not added for you.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="roofline" />
      </Stack>
    </Screen>
  );
}
