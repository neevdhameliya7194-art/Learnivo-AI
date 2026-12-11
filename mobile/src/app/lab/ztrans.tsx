import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseZtrans, sig4, solveZtrans, type ZtransResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; b: string; a: string; n: string }[] = [
  { label: 'Two real poles', b: '1 1', a: '1 −0.75 0.125', n: '10' },
  { label: 'Complex poles', b: '1', a: '1 −1 0.5', n: '12' },
  { label: 'Moving average (FIR)', b: '1 1 1', a: '1', n: '6' },
  { label: 'Unstable', b: '1', a: '1 −1.2', n: '10' },
];

/** The z-plane: unit circle, poles as crosses and zeros as rings. */
function ZPlane({ r, size }: { r: ZtransResult; size: number }) {
  const { c } = useTheme();
  const reach = Math.max(1.25, ...[...r.poles, ...r.zeros].map((p) => Math.hypot(p.re, p.im) * 1.15));
  const mid = size / 2;
  const scale = (size / 2 - 14) / reach;
  const px = (v: number) => mid + v * scale;
  const py = (v: number) => mid - v * scale;
  const k = 6;
  return (
    <Svg width={size} height={size}>
      <G>
        <Line x1={8} y1={mid} x2={size - 8} y2={mid} stroke={c.text} strokeOpacity={0.4} />
        <Line x1={mid} y1={8} x2={mid} y2={size - 8} stroke={c.text} strokeOpacity={0.4} />
        <Circle cx={mid} cy={mid} r={scale} fill={c.accent} fillOpacity={0.08} stroke={c.accent} strokeWidth={1.5} strokeDasharray="5 4" />
        <SvgText x={size - 10} y={mid - 6} fontSize={10} fill={c.text} textAnchor="end">
          Re
        </SvgText>
        <SvgText x={mid + 6} y={16} fontSize={10} fill={c.text}>
          Im
        </SvgText>
        <SvgText x={px(1) + 3} y={mid + 13} fontSize={10} fill={c.text}>
          1
        </SvgText>
        {r.zeros.map((z, i) => (
          <Circle key={`z${i}`} cx={px(z.re)} cy={py(z.im)} r={k} fill="none" stroke={c.secondary} strokeWidth={2.5} />
        ))}
        {r.poles.map((p, i) => (
          <G key={`p${i}`}>
            <Line x1={px(p.re) - k} y1={py(p.im) - k} x2={px(p.re) + k} y2={py(p.im) + k} stroke={r.stable ? c.warning : c.danger} strokeWidth={2.5} />
            <Line x1={px(p.re) - k} y1={py(p.im) + k} x2={px(p.re) + k} y2={py(p.im) - k} stroke={r.stable ? c.warning : c.danger} strokeWidth={2.5} />
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** h[n] as a stem plot. */
function Stems({ h, width }: { h: number[]; width: number }) {
  const { c } = useTheme();
  const height = 150;
  const top = 10;
  const bottom = 22;
  const left = 8;
  const peak = Math.max(1e-9, ...h.map(Math.abs));
  const plotH = height - top - bottom;
  const hasNeg = h.some((v) => v < 0);
  const zeroY = hasNeg ? top + plotH / 2 : top + plotH;
  const unit = hasNeg ? plotH / 2 / peak : plotH / peak;
  const step = (width - left * 2) / Math.max(1, h.length);
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={left} y1={zeroY} x2={width - left} y2={zeroY} stroke={c.text} strokeOpacity={0.5} />
        {h.map((v, n) => {
          const x = left + step * (n + 0.5);
          const y = zeroY - v * unit;
          return (
            <G key={n}>
              <Line x1={x} y1={zeroY} x2={x} y2={y} stroke={c.accent} strokeWidth={2} />
              <Circle cx={x} cy={y} r={3.5} fill={c.accent} />
              <SvgText x={x} y={height - 6} fontSize={9} fill={c.text} textAnchor="middle">
                {String(n)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ZtransLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [b, setB] = useState(e0.b);
  const [a, setA] = useState(e0.a);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseZtrans(b, a, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZtransResult>(() => solveZtrans(parseZtrans(e0.b, e0.a, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveZtrans(parsed.values));
  const r = last;
  const planeSize = Math.min(width, 300);

  return (
    <Screen title="Z-transform: poles, zeros and impulse response" subtitle="A causal discrete-time system from its H(z): poles and zeros on the z-plane, stability, the difference equation and h[n]." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={b === e.b && a === e.a && n === e.n}
                  onPress={() => {
                    setB(e.b);
                    setA(e.a);
                    setN(e.n);
                  }}
                  testID={`zx-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Numerator b0 b1 b2 … (coefficients of 1, z⁻¹, z⁻² …)" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="zx-num" />
            <Input label="Denominator a0 a1 a2 … (coefficients of 1, z⁻¹, z⁻² …)" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="zx-den" />
            <Input label="Samples of h[n] to show (1 to 30)" value={n} onChangeText={setN} keyboardType="number-pad" testID="zx-samples" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="zx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="zx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="zx-equation">
              {r.equation}
            </T>
            <T variant="small" testID="zx-impulse">
              {`h[n] = ${r.impulse.map((v) => sig4(v)).join(', ')}${r.impulse.length < 30 ? ', …' : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The z-plane</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Unit circle with poles at ${r.polesText.join(', ') || 'none'} and zeros at ${r.zerosText.join(', ') || 'none'}. ${r.stable ? 'All poles are inside the circle.' : 'A pole is on or outside the circle.'}`}
            >
              <ZPlane r={r} size={planeSize} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={r.stable ? c.warning : c.danger} mark="✕" label="Pole" />
              <LegendItem color={c.secondary} mark="○" label="Zero" />
              <LegendItem color={c.accent} mark="┄" label="Unit circle |z| = 1" />
            </Row>
            <T variant="h3">Impulse response h[n]</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Impulse response samples: ${r.impulse.map((v) => sig4(v)).join(', ')}`}>
              <Stems h={r.impulse} width={width} />
            </View>
            {r.nyquistGain !== null ? (
              <T variant="small" testID="zx-gains">{`Gain at ω = 0: ${r.dcGain === null ? 'unbounded' : sig4(r.dcGain)}; at ω = π: ${sig4(r.nyquistGain)}.`}</T>
            ) : (
              <T variant="small" testID="zx-gains">{`Gain at ω = 0: ${r.dcGain === null ? 'unbounded' : sig4(r.dcGain)}; at ω = π: unbounded (a pole at z = −1).`}</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Poles are the roots of the denominator and zeros the roots of the numerator, both written in powers of z. Multiplying through by the highest power of z can add poles or zeros at the origin.'}</T>
            <T variant="small">{'A causal system is stable when every pole is strictly inside the unit circle: its region of convergence |z| > max|p| then contains the circle. A pole near the circle rings for a long time; one outside grows without limit.'}</T>
            <T variant="small">{'H(z) = Y(z)/X(z) gives the difference equation directly, and running it with x[n] = δ[n] gives h[n], the same numbers as long division. Put z = e^{jω} for the frequency response: z = 1 is DC, z = −1 is the highest frequency.'}</T>
            <T variant="caption" tone="faint">
              {'Causal systems only, up to z⁻⁴, real coefficients. A pole and zero at the same place are shown, not cancelled. Roots are found numerically and shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ztrans" />
      </Stack>
    </Screen>
  );
}
