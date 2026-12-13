import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { laplaceAt, parseLaplace, solveLaplace, type LaplaceResult, type LaplaceTerm } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three real poles', num: '1 3', poles: '0, -1, -2' },
  { label: 'Repeated pole', num: '1', poles: '-1, -1, -2' },
  { label: 'Complex pair', num: '1 3', poles: '0, -1±2j' },
  { label: 'Unstable', num: '1', poles: '1, -2' },
];

const fmt = (v: number) => String(Number(v.toPrecision(3))).replace('-', '−');

/** The poles in the s-plane, with the pole of the current term highlighted. */
function SPlane({ r, term }: { r: LaplaceResult; term: LaplaceTerm }) {
  const { c } = useTheme();
  const size = 180;
  const mid = size / 2;
  const reach = Math.max(1, ...r.input.poles.map((p) => Math.max(Math.abs(p.re), p.im))) * 1.25;
  const px = (re: number) => mid + (re / reach) * (mid - 14);
  const py = (im: number) => mid - (im / reach) * (mid - 14);
  const marks = r.input.poles.flatMap((p) => (p.im > 0 ? [p, { re: p.re, im: -p.im }] : [p]));
  return (
    <Svg width={size} height={size}>
      <G>
        <Path d={`M ${mid} 6 L ${size - 6} 6 L ${size - 6} ${size - 6} L ${mid} ${size - 6} Z`} fill={c.danger} fillOpacity={0.08} />
        <Line x1={6} y1={mid} x2={size - 6} y2={mid} stroke={c.text} strokeOpacity={0.45} />
        <Line x1={mid} y1={6} x2={mid} y2={size - 6} stroke={c.text} strokeOpacity={0.45} />
        <SvgText x={size - 8} y={mid - 5} fontSize={10} textAnchor="end" fill={c.text}>
          σ
        </SvgText>
        <SvgText x={mid + 5} y={16} fontSize={10} fill={c.text}>
          jω
        </SvgText>
      </G>
      {marks.map((p, i) => {
        const hot = p.re === term.pole.re && Math.abs(p.im) === term.pole.im;
        const k = hot ? 6 : 5;
        const color = hot ? c.accent : c.textMuted;
        return (
          <G key={i}>
            <Line x1={px(p.re) - k} y1={py(p.im) - k} x2={px(p.re) + k} y2={py(p.im) + k} stroke={color} strokeWidth={hot ? 3 : 2} />
            <Line x1={px(p.re) - k} y1={py(p.im) + k} x2={px(p.re) + k} y2={py(p.im) - k} stroke={color} strokeWidth={hot ? 3 : 2} />
          </G>
        );
      })}
    </Svg>
  );
}

/** f(t) for 0 ≤ t ≤ tMax, with the current term's own part dashed. */
function Plot({ r, term, width }: { r: LaplaceResult; term: LaplaceTerm; width: number }) {
  const { c } = useTheme();
  const h = 200;
  const left = 40;
  const right = 10;
  const top = 12;
  const bottom = 26;
  const n = 160;
  const ts = Array.from({ length: n + 1 }, (_, i) => (r.tMax * i) / n);
  const total = ts.map((t) => laplaceAt(r.terms, t));
  const part = ts.map((t) => laplaceAt([term], t));
  const all = [...total, ...part, 0];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1e-9) {
    hi += 1;
    lo -= 1;
  }
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const X = (t: number) => left + ((width - left - right) * t) / r.tMax;
  const Y = (v: number) => top + ((hi - v) / (hi - lo)) * (h - top - bottom);
  const path = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'} ${X(ts[i]!).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={left} y1={Y(0)} x2={width - right} y2={Y(0)} stroke={c.text} strokeOpacity={0.45} />
      <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.text} strokeOpacity={0.45} />
      {[lo + pad, hi - pad].map((v, i) => (
        <SvgText key={i} x={left - 4} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {fmt(v)}
        </SvgText>
      ))}
      {[0, r.tMax / 2, r.tMax].map((t, i) => (
        <SvgText key={i} x={X(t)} y={h - 8} fontSize={10} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={c.text}>
          {`${fmt(t)} s`}
        </SvgText>
      ))}
      <Path d={path(part)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" fill="none" />
      <Path d={path(total)} stroke={c.accent} strokeWidth={2.5} fill="none" />
    </Svg>
  );
}

export default function LaplaceLab() {
  const { c } = useTheme();
  const [num, setNum] = useState(EXAMPLES[0]!.num);
  const [poles, setPoles] = useState(EXAMPLES[0]!.poles);
  const [width, setWidth] = useState(320);
  const parsed = parseLaplace(num, poles);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LaplaceResult>(() => solveLaplace(parseLaplace(EXAMPLES[0]!.num, EXAMPLES[0]!.poles).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLaplace(parsed.values));
  const r = last;
  const s = useStepper(r.terms.length, JSON.stringify(r.input));
  const term = r.terms[s.index]!;
  const poleText = term.kind === 'pair' ? `s = ${fmt(term.pole.re)} ± ${fmt(term.pole.im)}j` : `s = ${fmt(term.pole.re)}${term.power > 1 ? ` (power ${term.power})` : ''}`;
  const note = `Term ${s.index + 1}: ${term.fraction} → ${term.time}, from the pole at ${poleText}.`;
  const stableText = r.stable === 'stable' ? 'Every pole is in the left half-plane, so f(t) dies away.' : r.stable === 'marginal' ? 'Simple poles on the imaginary axis: f(t) settles to a constant or keeps oscillating, without growing.' : 'A pole in the right half-plane (or a repeated one on the axis) makes f(t) grow.';

  return (
    <Screen title="Inverse Laplace transform" subtitle="Split F(s) into partial fractions, invert each from the table, and see f(t) build up term by term." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={num === e.num && poles === e.poles}
                  onPress={() => {
                    setNum(e.num);
                    setPoles(e.poles);
                  }}
                  testID={`la-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Numerator N(s): coefficients from the highest power, such as 1 3 for s + 3" value={num} onChangeText={setNum} autoCorrect={false} testID="la-num" />
            <Input label="Poles (roots of the denominator), such as 0, −1, −1, −1±2j" value={poles} onChangeText={setPoles} autoCorrect={false} testID="la-poles" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="la-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="small" testID="la-f">
              {r.fText}
            </T>
            <T variant="h3" testID="la-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="la-initial">
              {`Initial value f(0⁺) = lim sF(s) as s → ∞ = ${fmt(r.initial)}.`}
            </T>
            <T variant="small" testID="la-final">
              {r.finalNote}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Term by term</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of f(t) from 0 to ${fmt(r.tMax)} seconds, with term ${s.index + 1}, ${term.time}, dashed.`}
            >
              <Plot r={r} term={term} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="f(t), all terms" />
              <LegendItem color={c.secondary} mark="- -" label="This term alone" />
            </Row>
            <StepControls s={s} note={note} />
            <Row gap={space.md} style={{ alignItems: 'center' }}>
              <View accessible accessibilityRole="image" accessibilityLabel={`Poles in the s-plane. ${stableText}`}>
                <SPlane r={r} term={term} />
              </View>
              <Stack gap={space.xs} style={{ flex: 1 }}>
                <LegendItem color={c.accent} mark="×" label="This term's pole" />
                <LegendItem color={c.textMuted} mark="×" label="Other poles" />
                <T variant="small" testID="la-stable">
                  {stableText}
                </T>
                <T variant="caption" tone="faint">
                  {'The tinted half is the right half-plane.'}
                </T>
              </Stack>
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Partial fractions</T>
            <MonoTable label="Each partial fraction and its inverse" header={['Fraction', 'f(t) part']} rows={r.terms.map((t) => [t.fraction, t.time])} testID="la-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'A/(s − p)        → A·e^(pt)\nA/(s − p)²       → A·t·e^(pt)\nb/((s − a)² + b²) → e^(at)·sin bt\n(s − a)/((s − a)² + b²) → e^(at)·cos bt'}
            </T>
            <T variant="small">{'For a simple pole, the cover-up rule gives the coefficient at once: put s = p into F(s) with the factor (s − p) covered. Repeated poles need derivatives, or matching coefficients as done here.'}</T>
            <T variant="small">{'The final value theorem only holds when every pole of sF(s) is in the left half-plane; check that before using lim sF(s) as s → 0.'}</T>
            <T variant="caption" tone="faint">
              {'Proper fractions only (divide first if the numerator degree is not lower), up to 6 poles, real poles repeated up to 3 times, and complex pairs that do not repeat. The graph is plotted from the formula for t ≥ 0.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="laplace" />
      </Stack>
    </Screen>
  );
}
