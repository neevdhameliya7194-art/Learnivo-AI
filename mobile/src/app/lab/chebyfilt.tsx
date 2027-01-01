import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { CHEB_EXAMPLES, chebLoss, fmtCheb, parseChebFilt, solveChebFilt, type ChebFiltResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { ap: string; as: string; fp: string; fs: string };

/** Gain in dB against frequency for both filters of the same order, with the forbidden areas tinted. */
function Response({ r, width, zoom }: { r: ChebFiltResult; width: number; zoom: boolean }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const [L, top, H, R] = [42, 24, 190, 10];
  const { ap, as, fp, fs } = r.input;
  const xMax = zoom ? 1.1 : (fs / fp) * 1.25;
  const deep = zoom ? ap * 2 : Math.max(as, r.lossAtStop) * 1.2;
  const X = (u: number) => L + (u / xMax) * (w - L - R);
  const Y = (loss: number) => top + (Math.min(loss, deep) / deep) * H;
  const line = (kind: 'cheb' | 'butter') =>
    Array.from({ length: 301 }, (_, i) => (i / 300) * xMax)
      .map((u) => `${X(u).toFixed(1)},${Y(chebLoss(r.order, r.epsilon, u, kind)).toFixed(1)}`)
      .join(' ');
  const yLabel = (v: number) => (
    <SvgText key={v} x={L - 5} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
      {fmtCheb(-v)}
    </SvgText>
  );
  return (
    <Svg width={w} height={top + H + 34}>
      <G>
        <Rect x={X(0)} y={Y(ap)} width={X(1) - X(0)} height={top + H - Y(ap)} fill={c.danger} fillOpacity={0.12} />
        {zoom ? null : <Rect x={X(fs / fp)} y={top} width={w - R - X(fs / fp)} height={Y(as) - top} fill={c.danger} fillOpacity={0.12} />}
        <Line x1={L} x2={w - R} y1={top + H} y2={top + H} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={L} y1={top} y2={top + H} stroke={c.textMuted} strokeWidth={1.2} />
        <Polyline points={line('butter')} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={line('cheb')} fill="none" stroke={c.accent} strokeWidth={2.4} />
        {(zoom ? [0, ap, 2 * ap] : [0, as]).map(yLabel)}
        <SvgText x={X(1)} y={top + H + 14} fontSize={11} textAnchor="middle" fill={c.textMuted}>
          {fmtCheb(fp)}
        </SvgText>
        {zoom || X(fs / fp) - X(1) < 30 ? null : (
          <SvgText x={X(fs / fp)} y={top + H + 14} fontSize={11} textAnchor="middle" fill={c.textMuted}>
            {fmtCheb(fs)}
          </SvgText>
        )}
        <SvgText x={(L + w) / 2} y={top + H + 29} fontSize={12} textAnchor="middle" fill={c.text}>
          frequency, kHz
        </SvgText>
        <SvgText x={L + 5} y={11} fontSize={12} fill={c.text}>
          gain, dB
        </SvgText>
      </G>
    </Svg>
  );
}

/** Poles on their ellipse, with the passband edge scaled to 1. */
function Poles({ r, width }: { r: ChebFiltResult; width: number }) {
  const { c } = useTheme();
  const v = Math.asinh(1 / r.epsilon) / r.order;
  const [ax, ay] = [Math.sinh(v), Math.cosh(v)];
  const w = Math.min(Math.max(width, 240), 300);
  const H = 190;
  const k = Math.min((H / 2 - 14) / ay, (w / 2 - 14) / ax);
  const [cx, cy] = [w / 2, H / 2];
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={4} x2={w - 4} y1={cy} y2={cy} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={cx} x2={cx} y1={4} y2={H - 4} stroke={c.textMuted} strokeWidth={1.2} />
        <Ellipse cx={cx} cy={cy} rx={ax * k} ry={ay * k} fill="none" stroke={c.secondary} strokeWidth={1.6} strokeDasharray="4 4" />
        {r.poles.map((p, i) => {
          const [x, y] = [cx + p.re * k, cy - p.im * k];
          return <Path key={i} d={`M${x - 5},${y - 5} l10,10 m0,-10 l-10,10`} stroke={c.accent} strokeWidth={2.4} />;
        })}
        <Circle cx={cx} cy={cy} r={2} fill={c.textMuted} />
        <SvgText x={w - 6} y={cy - 6} fontSize={11} textAnchor="end" fill={c.textMuted}>
          real
        </SvgText>
        <SvgText x={cx + 6} y={13} fontSize={11} fill={c.textMuted}>
          imaginary
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ ap: e.ap, as: e.as, fp: e.fp, fs: e.fs });
const START = pickFields(CHEB_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseChebFilt(f.ap, f.as, f.fp, f.fs);
  return v.values ? { r: solveChebFilt(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'ap', label: 'Passband ripple Ap, dB' },
  { key: 'fp', label: 'Passband edge, kHz' },
  { key: 'as', label: 'Stopband loss As, dB' },
  { key: 'fs', label: 'Stopband edge, kHz' },
];

export default function ChebLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [zoom, setZoom] = useState(false);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChebFiltResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtCheb;
  const { ap, as, fp, fs } = r.input;
  const ratio = Math.sqrt((10 ** (as / 10) - 1) / (10 ** (ap / 10) - 1));

  return (
    <Screen title="Equiripple filter: Chebyshev design" subtitle="Allow a little ripple in the passband and get a much steeper edge than a Butterworth filter of the same order." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CHEB_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`cf-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" testID={`cf-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="cf-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cf-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              <Chip label="Whole response" selected={!zoom} onPress={() => setZoom(false)} testID="cf-whole" />
              <Chip label="Zoom on the ripple" selected={zoom} onPress={() => setZoom(true)} testID="cf-zoom" />
            </Row>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Gain against frequency. The Chebyshev filter ripples between 0 and −${fm(ap)} dB up to ${fm(fp)} kHz and then falls faster than the Butterworth filter of order ${r.order}.`}
              style={{ alignItems: 'center' }}
            >
              <Response r={r} width={width} zoom={zoom} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label={`Chebyshev, order ${r.order}`} />
              <LegendItem color={c.secondary} mark="- -" label={`Butterworth, order ${r.order}`} />
              <LegendItem color={c.danger} mark="■" label="not allowed by the specification" />
            </Row>
            <T variant="small" testID="cf-compare">{`At ${fm(fs)} kHz the Chebyshev filter loses ${fm(r.lossAtStop)} dB and a Butterworth filter of the same order ${fm(r.butterLossAtStop)} dB.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="cf-w1">{`1. Ripple factor ε = √(10^(${fm(ap)}/10) − 1) = ${fm(r.epsilon)}.`}</T>
            <T variant="small" testID="cf-w2">{`2. M = √((10^(${fm(as)}/10) − 1) ÷ (10^(${fm(ap)}/10) − 1)) = ${fm(ratio)}, and fs ÷ fp = ${fm(fs)} ÷ ${fm(fp)} = ${fm(fs / fp)}.`}</T>
            <T variant="small" testID="cf-w3">{`3. Chebyshev: n ≥ acosh M ÷ acosh ${fm(fs / fp)} = ${fm(r.exactOrder)}, so n = ${r.order}.`}</T>
            <T variant="small" testID="cf-w4">{`4. Butterworth: n ≥ log M ÷ log ${fm(fs / fp)} = ${fm(r.butterExact)}, so n = ${r.butterOrder}.`}</T>
            <T variant="small" testID="cf-w5">{`5. The Chebyshev filter has lost 3 dB at ${fm(r.f3)} kHz.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Poles</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.order} poles in the left half-plane, on an ellipse.`} style={{ alignItems: 'center' }}>
              <Poles r={r} width={width} />
            </View>
            <T variant="small" testID="cf-poles">{`With the passband edge scaled to 1 rad/s: ${r.poles.filter((p) => p.im > -1e-9).map((p) => (Math.abs(p.im) < 1e-9 ? fm(p.re) : `${fm(p.re)} ± ${fm(p.im)}j`)).join(', ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'|H|² = 1 ÷ (1 + ε²·Tn²(f/fp))\nTn(x) = cos(n·acos x), cosh(n·acosh x) for x > 1'}
            </T>
            <T variant="small">{'Tn swings between −1 and 1 in the passband, which makes equal ripples, and grows faster than any other polynomial of its degree outside it, which makes the steep edge.'}</T>
            <T variant="small">{'The price is a less even delay near the edge, so pulses ring more than with a Butterworth filter.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: analogue low-pass, type I (ripple in the passband), order up to 12, gain counted from 0 dB at the tops of the ripple. Both filters are drawn with the same loss at the passband edge.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chebyfilt" />
      </Stack>
    </Screen>
  );
}
