import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { IMPINV_EXAMPLES, parseImpInv, showImpInv, solveImpInv, type ImpInvResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** g·hₐ(t) as a dashed curve and the digital samples h[n] as stems with dots. */
function Samples({ r, width }: { r: ImpInvResult; width: number }) {
  const { c } = useTheme();
  const h = 170;
  const values = [...r.impulse.map((p) => p.h), ...r.samples.map((s) => s.digital)].filter(Number.isFinite);
  const hi = Math.max(0, ...values);
  const lo = Math.min(0, ...values);
  const span = hi - lo || 1;
  const end = r.impulse[r.impulse.length - 1]!.t || 1;
  const X = (t: number) => 16 + (t / end) * (width - 32);
  const Y = (v: number) => 12 + ((hi - v) / span) * (h - 34);
  const t = r.input.t;
  return (
    <Svg width={width} height={h}>
      <Line x1={16} y1={Y(0)} x2={width - 16} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} />
      <Polyline points={r.impulse.map((p) => `${X(p.t).toFixed(1)},${Y(p.h).toFixed(1)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" />
      <G>
        {r.samples.map((s) => (
          <G key={s.n}>
            <Line x1={X(s.n * t)} y1={Y(0)} x2={X(s.n * t)} y2={Y(s.digital)} stroke={c.accent} strokeWidth={2} />
            <Circle cx={X(s.n * t)} cy={Y(s.digital)} r={3.5} fill={c.accent} />
          </G>
        ))}
      </G>
      <SvgText x={16} y={h - 4} fontSize={10} fill={c.text}>
        n = 0
      </SvgText>
      <SvgText x={width - 16} y={h - 4} fontSize={10} textAnchor="end" fill={c.text}>
        n = 15
      </SvgText>
    </Svg>
  );
}

/** |H| against ω from 0 to π: digital, and the analog (g/T)·|Hₐ(jω/T)| with no warping. */
function Response({ r, width }: { r: ImpInvResult; width: number }) {
  const { c } = useTheme();
  const h = 160;
  // Skip the first point: a pole at s = 0 makes |H| huge right at ω = 0.
  const rest = r.curve.slice(1);
  const top = Math.max(...rest.map((p) => Math.min(p.analog, 1e9)), ...rest.map((p) => Math.min(p.digital, 1e9))) * 1.1 || 1;
  const X = (w: number) => 14 + (w / Math.PI) * (width - 28);
  const Y = (v: number) => 12 + ((top - Math.min(v, top)) / top) * (h - 32);
  const line = (k: 'digital' | 'analog') => r.curve.map((p) => `${X(p.w).toFixed(1)},${Y(p[k]).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={14} y1={Y(0)} x2={width - 14} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} />
      <Polyline points={line('analog')} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" />
      <Polyline points={line('digital')} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      {r.w < Math.PI ? <Circle cx={X(r.w)} cy={Y(r.magD)} r={4.5} fill={c.text} /> : null}
      <SvgText x={14} y={h - 4} fontSize={10} fill={c.text}>
        0
      </SvgText>
      <SvgText x={width - 14} y={h - 4} fontSize={10} textAnchor="end" fill={c.text}>
        ω = π
      </SvgText>
    </Svg>
  );
}

export default function ImpInvLab() {
  const { c } = useTheme();
  const e0 = IMPINV_EXAMPLES[0]!;
  const [num, setNum] = useState(e0.num);
  const [den, setDen] = useState(e0.den);
  const [t, setT] = useState(e0.t);
  const [omega, setOmega] = useState(e0.omega);
  const [scale, setScale] = useState(e0.scale);
  const [width, setWidth] = useState(320);
  const parsed = parseImpInv(num, den, t, omega, scale);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ImpInvResult>(() => solveImpInv(parseImpInv(e0.num, e0.den, e0.t, e0.omega, e0.scale).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveImpInv(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );
  const scaled = r.input.scaleT;

  return (
    <Screen title="Impulse invariance" subtitle="Turn an analog H(s) of order 1 or 2 into a digital IIR filter by sampling its impulse response: partial fractions, the poles e^(pT), the samples and the aliasing it brings." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {IMPINV_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={num === e.num && den === e.den && t === e.t && omega === e.omega && scale === e.scale}
                  onPress={() => {
                    setNum(e.num);
                    setDen(e.den);
                    setT(e.t);
                    setOmega(e.omega);
                    setScale(e.scale);
                  }}
                  testID={`ii-example-${i}`}
                />
              ))}
            </Row>
            <T variant="caption" tone="muted">
              {'Coefficients of H(s), highest power of s first: 1 3 2 means s² + 3s + 2. The numerator must be of lower order than the denominator.'}
            </T>
            <Row wrap gap={space.sm}>
              {field('Numerator of H(s)', num, setNum, 'ii-num')}
              {field('Denominator of H(s)', den, setDen, 'ii-den')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Sampling period T (s)', t, setT, 'ii-t')}
              {field('Check Ω (rad/s)', omega, setOmega, 'ii-omega')}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="h[n] = T·hₐ(nT)" selected={scale === 'T'} onPress={() => setScale('T')} testID="ii-scale-t" />
              <Chip label="h[n] = hₐ(nT)" selected={scale === '1'} onPress={() => setScale('1')} testID="ii-scale-1" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ii-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ii-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ii-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Samples of the impulse response</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The analog impulse response ${scaled ? 'times T ' : ''}as a dashed curve and the digital samples h[0] to h[15] on it. h[0] = ${showImpInv(r.samples[0]!.digital)}, h[1] = ${showImpInv(r.samples[1]!.digital)}, h[2] = ${showImpInv(r.samples[2]!.digital)}.`}
            >
              <Samples r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="- -" label={scaled ? 'T·hₐ(t)' : 'hₐ(t)'} />
              <LegendItem color={c.accent} mark="●" label="h[n] from the difference equation" />
            </Row>
            <T variant="caption" tone="muted" testID="ii-samples">
              {`h[0…5] = ${r.samples
                .slice(0, 6)
                .map((s) => showImpInv(s.digital))
                .join(', ')}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Magnitude response</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Digital magnitude against ω from 0 to π, beside the analog magnitude ${scaled ? '' : 'divided by T '}read at Ω = ω/T. The gap between them is aliasing. At ω = ${showImpInv(r.w)} the digital gain is ${showImpInv(r.magD)}.`}>
              <Response r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Digital |H(e^jω)|" />
              <LegendItem color={c.secondary} mark="- -" label={scaled ? 'Analog |Hₐ(jΩ)| at Ω = ω/T' : 'Analog |Hₐ(jΩ)|/T at Ω = ω/T'} />
              <LegendItem color={c.text} mark="●" label="Your Ω" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Split H(s) into partial fractions; each A/(s − p) becomes T·A/(1 − e^(pT)z⁻¹). Poles map by z = e^(sT), so a stable analog filter stays stable.'}</T>
            <T variant="small">{'Frequencies map linearly (ω = ΩT, no warping), but the digital response is the sum of copies of Hₐ shifted by 2π/T, so it suits low-pass and band-pass filters only, with T small enough that Hₐ has died away by Ω = π/T.'}</T>
            <T variant="small">{'Books differ on the factor T: with it the passband gain matches the analog filter; without it the gain is about 1/T times larger.'}</T>
            <T variant="caption" tone="faint">
              {'Orders 1 and 2, strictly proper H(s) only (higher orders are cascades of these sections). The sample at t = 0 is taken as hₐ(0⁺); when that is not 0 the digital DC gain also gains half of h[0]. High-pass filters need the bilinear transform instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="impinv" />
      </Stack>
    </Screen>
  );
}
