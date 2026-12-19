import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { BILINEAR_EXAMPLES, parseBilinear, showBilinear, solveBilinear, type BilinearResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The z-plane: unit circle, digital poles (×) and zeros (○). */
function ZPlane({ r, size }: { r: BilinearResult; size: number }) {
  const { c } = useTheme();
  const reach = Math.max(1.25, ...r.zPoles.map((p) => Math.hypot(p.re, p.im) * 1.15), ...r.zZeros.map((p) => Math.hypot(p.re, p.im) * 1.15));
  const mid = size / 2;
  const sc = (size / 2 - 12) / reach;
  const X = (x: number) => mid + x * sc;
  const Y = (y: number) => mid - y * sc;
  return (
    <Svg width={size} height={size}>
      <Line x1={6} y1={mid} x2={size - 6} y2={mid} stroke={c.textFaint} strokeWidth={1} />
      <Line x1={mid} y1={6} x2={mid} y2={size - 6} stroke={c.textFaint} strokeWidth={1} />
      <Circle cx={mid} cy={mid} r={sc} fill="none" stroke={c.textFaint} strokeWidth={1.5} strokeDasharray="4 3" />
      <SvgText x={X(1) + 3} y={mid - 4} fontSize={10} fill={c.text}>
        1
      </SvgText>
      <G>
        {r.zZeros.map((z, i) => (
          <Circle key={`z${i}`} cx={X(z.re)} cy={Y(z.im)} r={6 + i * 2} fill="none" stroke={c.secondary} strokeWidth={2} />
        ))}
      </G>
      <G>
        {r.zPoles.map((p, i) => (
          <G key={`p${i}`}>
            <Line x1={X(p.re) - 6} y1={Y(p.im) - 6} x2={X(p.re) + 6} y2={Y(p.im) + 6} stroke={c.accent} strokeWidth={2.5} />
            <Line x1={X(p.re) - 6} y1={Y(p.im) + 6} x2={X(p.re) + 6} y2={Y(p.im) - 6} stroke={c.accent} strokeWidth={2.5} />
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** |H| against ω: the digital filter, and the analog filter read at Ω = ω/T (no warping). */
function Response({ r, width }: { r: BilinearResult; width: number }) {
  const { c } = useTheme();
  const h = 160;
  const top = Math.max(...r.curve.map((p) => Math.min(p.digital, 4)), ...r.curve.map((p) => Math.min(p.analogNaive, 4))) * 1.1 || 1;
  const X = (w: number) => 14 + (w / Math.PI) * (width - 28);
  const Y = (v: number) => 12 + ((top - Math.min(v, top)) / top) * (h - 32);
  const line = (k: 'digital' | 'analogNaive') => r.curve.map((p) => `${X(p.w).toFixed(1)},${Y(p[k]).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={14} y1={Y(0)} x2={width - 14} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} />
      <Polyline points={line('analogNaive')} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" />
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

export default function BilinearLab() {
  const { c } = useTheme();
  const e0 = BILINEAR_EXAMPLES[0]!;
  const [num, setNum] = useState(e0.num);
  const [den, setDen] = useState(e0.den);
  const [t, setT] = useState(e0.t);
  const [omega, setOmega] = useState(e0.omega);
  const [width, setWidth] = useState(320);
  const parsed = parseBilinear(num, den, t, omega);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BilinearResult>(() => solveBilinear(parseBilinear(e0.num, e0.den, e0.t, e0.omega).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBilinear(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );
  const plane = Math.min(width, 260);

  return (
    <Screen title="Bilinear transform" subtitle="Turn an analog H(s) of order 1 or 2 into a digital IIR filter H(z): the substitution, the difference equation, where the poles go and how frequencies warp." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BILINEAR_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={num === e.num && den === e.den && t === e.t && omega === e.omega}
                  onPress={() => {
                    setNum(e.num);
                    setDen(e.den);
                    setT(e.t);
                    setOmega(e.omega);
                  }}
                  testID={`bl-example-${i}`}
                />
              ))}
            </Row>
            <T variant="caption" tone="muted">
              {'Coefficients of H(s), highest power of s first: 1 3 2 means s² + 3s + 2.'}
            </T>
            <Row wrap gap={space.sm}>
              {field('Numerator of H(s)', num, setNum, 'bl-num')}
              {field('Denominator of H(s)', den, setDen, 'bl-den')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Sampling period T (s)', t, setT, 'bl-t')}
              {field('Check Ω (rad/s)', omega, setOmega, 'bl-omega')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bl-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Poles and zeros in the z-plane</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`z-plane with the unit circle. Poles at ${r.zPoles.map((p) => `${showBilinear(p.re)}${p.im ? ` ${p.im < 0 ? 'minus' : 'plus'} ${showBilinear(Math.abs(p.im))}j` : ''}`).join(', ')}; ${r.stable ? 'all inside the circle' : 'not all inside the circle'}.`}>
              <ZPlane r={r} size={plane} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="×" label="Pole" />
              <LegendItem color={c.secondary} mark="○" label="Zero (bigger ring for a repeat)" />
              <LegendItem color={c.textFaint} mark="- -" label="Unit circle" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Magnitude response</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Digital magnitude against ω from 0 to π, beside the analog magnitude read at Ω = ω/T. The digital curve is squeezed toward π by frequency warping. At ω = ${showBilinear(r.w)} the gain is ${showBilinear(r.magD)}.`}>
              <Response r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Digital |H(e^jω)|" />
              <LegendItem color={c.secondary} mark="- -" label="Analog |H(jΩ)| at Ω = ω/T" />
              <LegendItem color={c.text} mark="●" label="Your Ω after warping" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'s = (2/T)·(1 − z⁻¹)/(1 + z⁻¹) maps the whole left half of the s-plane inside the unit circle, so a stable analog filter always gives a stable digital one, and there is no aliasing.'}</T>
            <T variant="small">{'The price is warping: ω = 2·arctan(ΩT/2). Prewarp each critical frequency with Ω = (2/T)·tan(ω/2) before designing the analog prototype.'}</T>
            <T variant="caption" tone="faint">
              {'Orders 1 and 2 only (higher orders are cascades of these sections). No pole may sit at s = 2/T. Impulse invariance, the other classical method, is not covered here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bilinear" />
      </Stack>
    </Screen>
  );
}
