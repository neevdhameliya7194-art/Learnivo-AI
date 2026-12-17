import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { gammaOf, parseBetaGamma, showBetaGamma, solveBetaGamma, type BetaGammaKind, type BetaGammaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: BetaGammaKind; a: string; b: string }[] = [
  { label: 'Γ(4.5)', kind: 'gamma', a: '4.5', b: '' },
  { label: 'Γ(−1.5)', kind: 'gamma', a: '-1.5', b: '' },
  { label: 'B(3, 4)', kind: 'beta', a: '3', b: '4' },
  { label: 'B(½, ½)', kind: 'beta', a: '1/2', b: '1/2' },
  { label: 'sin⁴θ cos²θ', kind: 'wallis', a: '4', b: '2' },
  { label: 'sin³θ cos²θ', kind: 'wallis', a: '3', b: '2' },
];

const START = EXAMPLES[0]!;
const H = 220;
const PAD = 30;

/** Gamma: the curve with the point marked. Beta and Wallis: the integrand with the shaded area equal to the answer. */
function Plot({ r, width }: { r: BetaGammaResult; width: number }) {
  const { c } = useTheme();
  const { kind, a, b } = r.input;
  const W = width;
  const sx = (x: number, lo: number, hi: number) => PAD + ((x - lo) / (hi - lo)) * (W - PAD - 10);
  if (kind === 'gamma') {
    const lo = Math.min(-4.5, Math.floor(a) - 0.5);
    const hi = Math.max(5, Math.ceil(a) + 0.5);
    const yMax = 10;
    const sy = (y: number) => H / 2 - (Math.max(-yMax, Math.min(yMax, y)) / yMax) * (H / 2 - 16);
    // Draw each branch between poles separately.
    const pieces: string[] = [];
    let d = '';
    const n = 600;
    for (let i = 0; i <= n; i++) {
      const x = lo + ((hi - lo) * i) / n;
      const nearPole = x <= 0 && Math.abs(x - Math.round(x)) < 0.01;
      if (nearPole) {
        if (d) pieces.push(d);
        d = '';
        continue;
      }
      const y = gammaOf(x);
      d += `${d ? 'L' : 'M'}${sx(x, lo, hi).toFixed(1)},${sy(y).toFixed(1)}`;
    }
    if (d) pieces.push(d);
    const onScreen = Math.abs(r.value) <= yMax;
    return (
      <Svg width={W} height={H + 16}>
        <Line x1={PAD} y1={sy(0)} x2={W - 10} y2={sy(0)} stroke={c.text} strokeWidth={1} />
        <Line x1={sx(0, lo, hi)} y1={8} x2={sx(0, lo, hi)} y2={H - 8} stroke={c.text} strokeWidth={1} />
        {[-4, -2, 2, 4].filter((x) => x > lo && x < hi).map((x) => (
          <SvgText key={x} x={sx(x, lo, hi)} y={sy(0) + 14} fontSize={10} textAnchor="middle" fill={c.text}>{String(x).replace('-', '−')}</SvgText>
        ))}
        <SvgText x={sx(0, lo, hi) + 4} y={18} fontSize={10} fill={c.text}>Γ(x)</SvgText>
        {pieces.map((p, i) => (
          <Path key={i} d={p} fill="none" stroke={c.secondary} strokeWidth={2} />
        ))}
        {onScreen ? (
          <G>
            <Line x1={sx(a, lo, hi)} y1={sy(0)} x2={sx(a, lo, hi)} y2={sy(r.value)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" />
            <Circle cx={sx(a, lo, hi)} cy={sy(r.value)} r={5} fill={c.warning} />
          </G>
        ) : null}
        <SvgText x={W / 2} y={H + 10} fontSize={11} textAnchor="middle" fill={c.text}>
          {onScreen ? `Γ(${showBetaGamma(a)}) = ${showBetaGamma(r.value)}` : `Γ(${showBetaGamma(a)}) = ${showBetaGamma(r.value)} is off the top of the plot`}
        </SvgText>
      </Svg>
    );
  }
  const lo = 0;
  const hi = kind === 'beta' ? 1 : Math.PI / 2;
  const f = (t: number) => (kind === 'beta' ? t ** (a - 1) * (1 - t) ** (b - 1) : Math.sin(t) ** a * Math.cos(t) ** b);
  const n = 300;
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = lo + ((hi - lo) * (i === 0 ? 0.002 : i === n ? n - 0.002 : i)) / n;
    ys.push(f(t));
  }
  const finite = ys.filter((y) => Number.isFinite(y));
  const yTop = Math.min(5, Math.max(1e-9, ...finite)) * 1.1;
  const sy = (y: number) => H - 20 - (Math.min(y, yTop) / yTop) * (H - 40);
  let curve = '';
  ys.forEach((y, i) => {
    const x = sx(lo + ((hi - lo) * i) / n, lo, hi);
    curve += `${i ? 'L' : 'M'}${x.toFixed(1)},${sy(Number.isFinite(y) ? y : yTop).toFixed(1)}`;
  });
  const area = `${curve}L${sx(hi, lo, hi).toFixed(1)},${sy(0)}L${sx(lo, lo, hi).toFixed(1)},${sy(0)}Z`;
  return (
    <Svg width={W} height={H + 16}>
      <Path d={area} fill={c.accent} fillOpacity={0.25} />
      <Path d={curve} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Line x1={PAD} y1={sy(0)} x2={W - 10} y2={sy(0)} stroke={c.text} strokeWidth={1} />
      <Line x1={PAD} y1={14} x2={PAD} y2={sy(0)} stroke={c.text} strokeWidth={1} />
      <SvgText x={PAD} y={sy(0) + 14} fontSize={10} textAnchor="middle" fill={c.text}>0</SvgText>
      <SvgText x={sx(hi, lo, hi)} y={sy(0) + 14} fontSize={10} textAnchor="end" fill={c.text}>{kind === 'beta' ? '1' : 'π/2'}</SvgText>
      <SvgText x={PAD + 6} y={22} fontSize={10} fill={c.text}>
        {kind === 'beta' ? `tᵐ⁻¹(1 − t)ⁿ⁻¹, m = ${showBetaGamma(a)}, n = ${showBetaGamma(b)}` : `sin^${a}θ cos^${b}θ`}
      </SvgText>
      <SvgText x={W / 2} y={H + 10} fontSize={11} textAnchor="middle" fill={c.text}>
        {`Shaded area = ${showBetaGamma(r.value)}${r.exact ? ` = ${r.exact}` : ''}`}
      </SvgText>
    </Svg>
  );
}

export default function BetaGammaLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState<BetaGammaKind>(START.kind);
  const [a, setA] = useState(START.a);
  const [b, setB] = useState(START.b);
  const [width, setWidth] = useState(320);
  const parsed = parseBetaGamma(kind, a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BetaGammaResult>(() => solveBetaGamma(parseBetaGamma(START.kind, START.a, START.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBetaGamma(parsed.values));
  const r = last;
  const choose = (k: BetaGammaKind) => {
    setKind(k);
    const e = EXAMPLES.find((x) => x.kind === k)!;
    setA(e.a);
    setB(e.b);
  };

  return (
    <Screen title="Beta and gamma functions" subtitle="Γ(x) by its recurrence, B(m, n) from gamma values, and Wallis' formula for ∫ sinᵖθ cosᵠθ dθ, with exact forms in √π and π." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && a === e.a && b === e.b}
                  onPress={() => {
                    setKind(e.kind);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`bg-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Gamma Γ(x)" selected={kind === 'gamma'} onPress={() => choose('gamma')} testID="bg-kind-gamma" />
              <Chip label="Beta B(m, n)" selected={kind === 'beta'} onPress={() => choose('beta')} testID="bg-kind-beta" />
              <Chip label="Wallis' formula" selected={kind === 'wallis'} onPress={() => choose('wallis')} testID="bg-kind-wallis" />
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input
                  label={kind === 'gamma' ? 'x (such as 4.5 or 9/2)' : kind === 'beta' ? 'm' : 'Power of sin θ, p'}
                  value={a}
                  onChangeText={setA}
                  keyboardType="numbers-and-punctuation"
                  testID="bg-a"
                />
              </View>
              {kind !== 'gamma' ? (
                <View style={{ flex: 1, minWidth: 120 }}>
                  <Input label={kind === 'beta' ? 'n' : 'Power of cos θ, q'} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="bg-b" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bg-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.kind === 'gamma' ? 'The gamma curve' : 'The integral as an area'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                r.input.kind === 'gamma'
                  ? `Graph of the gamma function from about minus 4.5 to 5, with poles at 0 and the negative whole numbers. The point x = ${showBetaGamma(r.input.a)} is marked at ${showBetaGamma(r.value)}.`
                  : `Graph of the integrand with the area under it shaded. The shaded area is ${showBetaGamma(r.value)}.`
              }
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label={r.input.kind === 'gamma' ? 'Γ(x)' : 'Integrand'} />
              {r.input.kind === 'gamma' ? <LegendItem color={c.warning} mark="●" label="Your x" /> : <LegendItem color={c.accent} mark="▮" label="Area = answer" />}
            </Row>
            <T variant="caption" tone="faint">
              {r.input.kind === 'gamma' ? 'Values beyond ±10 are cut off at the edge of the plot.' : 'Where the integrand grows without bound at an end, the curve is cut off at the top.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Γ(x + 1) = x Γ(x), Γ(1) = 1, Γ(½) = √π, and Γ(n) = (n − 1)! for a whole n. Γ has poles at 0, −1, −2, …, and changes sign between them.'}</T>
            <T variant="small">{'B(m, n) = Γ(m) Γ(n) ÷ Γ(m + n) = B(n, m). ∫₀^{π/2} sinᵖθ cosᵠθ dθ = ½ B((p + 1)/2, (q + 1)/2), which is Wallis\' formula; π/2 appears only when p and q are both even.'}</T>
            <T variant="caption" tone="faint">
              {'Real arguments only: x from −10 to 20, m and n from 0.01 to 20, whole powers 0 to 20. Exact forms are given for whole and half-whole arguments; other values come from the Lanczos series, accurate to about 10 digits.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="betagamma" />
      </Stack>
    </Screen>
  );
}
