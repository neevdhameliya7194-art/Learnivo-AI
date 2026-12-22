import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseString, showString, solveString, type StringInput, type StringResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Pulled in the middle', length: '1', speed: '200', pull: '0.5', height: '10', terms: '3' },
  { label: 'Guitar, near the bridge', length: '0.65', speed: '143', pull: '0.13', height: '3', terms: '6' },
  { label: 'One harmonic only', length: '2', speed: '40', pull: '0.5', height: '20', terms: '1' },
];
/** Moments shown in one period. */
const MOMENTS = 16;

/** The string at one moment: true shape, sum of harmonics, and the starting shape. */
function StringPlot({ r, width }: { r: StringResult; width: number }) {
  const { c } = useTheme();
  const H = 190;
  const mid = H / 2;
  const { length: L, height: h, pull } = r.input;
  const X = (x: number) => 10 + (x / L) * (width - 20);
  const Y = (u: number) => mid - (u / h) * (mid - 22);
  const pts = (ys: number[]) => ys.map((u, i) => `${X(r.x[i]!).toFixed(1)},${Y(u).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={H}>
      <Line x1={10} y1={mid} x2={width - 10} y2={mid} stroke={c.border} strokeWidth={1} />
      <Polyline points={pts(r.start)} fill="none" stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 4" />
      <Polyline points={pts(r.exact)} fill="none" stroke={c.accent} strokeWidth={4} strokeOpacity={0.6} />
      <Polyline points={pts(r.partial)} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Circle cx={10} cy={mid} r={5} fill={c.text} />
      <Circle cx={width - 10} cy={mid} r={5} fill={c.text} />
      <SvgText x={X(pull)} y={13} fontSize={12} fill={c.text} textAnchor={pull < L * 0.2 ? 'start' : pull > L * 0.8 ? 'end' : 'middle'}>
        {`pulled ${showString(h)} mm here`}
      </SvgText>
      <SvgText x={width - 10} y={H - 4} fontSize={12} fill={c.text} textAnchor="end">
        {`x = ${showString(L)} m`}
      </SvgText>
    </Svg>
  );
}

/** Size of each harmonic against the first; the ones kept are filled. */
function Spectrum({ r, all, width }: { r: StringResult; all: StringResult; width: number }) {
  const { c } = useTheme();
  const show = all.modes.slice(0, 12);
  const most = Math.max(...show.map((m) => Math.abs(m.amplitude)));
  const w = width / show.length;
  return (
    <Svg width={width} height={122}>
      {show.map((m, i) => {
        const h = (Math.abs(m.amplitude) / most) * 88;
        const kept = m.n <= r.input.terms;
        return (
          <G key={m.n}>
            <Rect x={i * w + 3} y={96 - h} width={w - 6} height={h} rx={2} fill={c.secondary} fillOpacity={kept ? 0.7 : 0.12} stroke={kept ? c.secondary : c.textMuted} strokeWidth={h ? 1 : 0} />
            <SvgText x={i * w + w / 2} y={114} fontSize={12} fontWeight={kept ? '700' : '400'} fill={c.text} textAnchor="middle">
              {String(m.n)}
            </SvgText>
          </G>
        );
      })}
      <Line x1={0} y1={96} x2={width} y2={96} stroke={c.textMuted} strokeWidth={1} />
    </Svg>
  );
}

export default function WaveStringLab() {
  const { c } = useTheme();
  const { label: _first, ...start } = EXAMPLES[0]!;
  const [f, setF] = useState(start);
  const [width, setWidth] = useState(320);
  const parsed = parseString({ ...f, phase: '0' });
  // The last valid input stays in use while a mistake is being corrected.
  const [input, setInput] = useState<StringInput>(() => parseString({ ...start, phase: '0' }).values!);
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(input)) setInput(parsed.values);
  const s = useStepper(MOMENTS + 1, JSON.stringify(input));
  const r = solveString({ ...input, phase: s.index / MOMENTS });
  const all = solveString({ ...input, terms: 12 });

  return (
    <Screen title="Wave equation: plucked string" subtitle="Pull a string aside, let go, and split its motion into harmonics." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(f) === JSON.stringify(x)} onPress={() => setF(x)} testID={`ws-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Length L, m" value={f.length} onChangeText={(v) => setF({ ...f, length: v })} keyboardType="decimal-pad" testID="ws-length" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Wave speed c, m/s" value={f.speed} onChangeText={(v) => setF({ ...f, speed: v })} keyboardType="decimal-pad" testID="ws-speed" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Pulled at p, m" value={f.pull} onChangeText={(v) => setF({ ...f, pull: v })} keyboardType="decimal-pad" testID="ws-pull" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Pulled by h, mm" value={f.height} onChangeText={(v) => setF({ ...f, height: v })} keyboardType="decimal-pad" testID="ws-height" />
              </View>
            </Row>
            <Input label="Harmonics to add up" value={f.terms} onChangeText={(v) => setF({ ...f, terms: v })} keyboardType="number-pad" testID="ws-terms" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ws-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ws-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Shape of the string. ${r.moment}`}>
              <StringPlot r={r} width={width} />
            </View>
            <StepControls s={s} note={r.moment} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="━" label="true shape" />
              <LegendItem color={c.secondary} mark="─" label={`sum of ${input.terms === 1 ? '1 harmonic' : `${input.terms} harmonics`}`} />
              <LegendItem color={c.textMuted} mark="┄" label="at the start" />
            </Row>
            <T variant="caption" tone="muted">
              The height is drawn far larger than the length.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Harmonics</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Size of harmonics 1 to 12: ${all.modes.map((m) => `${m.n}, ${showString(Math.abs(m.amplitude))} mm`).join('; ')}.`}>
              <Spectrum r={r} all={all} width={width} />
            </View>
            <T variant="caption" tone="muted">
              Bars show the size of each harmonic. The filled ones are in the sum.
            </T>
            <MonoTable label="Harmonics in the sum" header={['n', 'bₙ, mm', 'f, Hz']} rows={r.modes.slice(0, 12).map((m) => [String(m.n), showString(m.amplitude), showString(m.frequency)])} testID="ws-table" />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ws-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'∂²u/∂t² = c² ∂²u/∂x²,  c = √(T/μ)\nu(0, t) = u(L, t) = 0\nfₙ = nc/(2L)'}
            </T>
            <T variant="small">Separate the variables: u = X(x)·T(t). The fixed ends allow only sin(nπx/L), and Fourier’s sine series of the starting shape gives each bₙ.</T>
            <T variant="small">D’Alembert’s answer says the same thing without a sum: half the starting shape travels left, half travels right, and each half turns upside down at a fixed end.</T>
            <T variant="small">Pull near an end and the higher harmonics are stronger, so the tone is brighter. Pull at 1/m of the length and harmonics m, 2m, 3m and so on are missing.</T>
            <T variant="caption" tone="faint">
              Limits: a thin flexible string, small slopes, released from rest, with no friction. A real string loses its high harmonics first and falls silent.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="wavestring" />
      </Stack>
    </Screen>
  );
}
