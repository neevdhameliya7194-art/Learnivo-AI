import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { butterLoss, parseButterworth, showButter, solveButterworth, type ButterKind, type ButterResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  kind: ButterKind;
  fp: string;
  fs: string;
  ap: string;
  as: string;
}

const EXAMPLES: Example[] = [
  { label: 'Low-pass, 1 dB / 20 dB', kind: 'lowpass', fp: '1000', fs: '2000', ap: '1', as: '20' },
  { label: 'Audio anti-alias', kind: 'lowpass', fp: '20000', fs: '40000', ap: '0.5', as: '60' },
  { label: 'Gentle 3 dB / 40 dB', kind: 'lowpass', fp: '1000', fs: '5000', ap: '3', as: '40' },
  { label: 'High-pass', kind: 'highpass', fp: '2000', fs: '500', ap: '1', as: '30' },
];

/** Loss in dB against log frequency, with the forbidden regions of the specification shaded. */
function Response({ r, width }: { r: ButterResult; width: number }) {
  const { c } = useTheme();
  const { kind, fp, fs, ap, as } = r.input;
  const w = Math.max(260, Math.min(width, 520));
  const h = 200;
  const L = 40;
  const R = 12;
  const top = 10;
  const bottom = 30;
  const lo = Math.log10(Math.min(fp, fs) / 4);
  const hi = Math.log10(Math.max(fp, fs) * 4);
  const maxDb = Math.max(as * 1.4, 10);
  const X = (f: number) => L + ((Math.log10(f) - lo) / (hi - lo)) * (w - L - R);
  const Y = (db: number) => top + (Math.min(db, maxDb) / maxDb) * (h - top - bottom);
  const pts = Array.from({ length: 161 }, (_, i) => {
    const f = 10 ** (lo + ((hi - lo) * i) / 160);
    return `${X(f)},${Y(butterLoss(kind, r.n, r.fc, f))}`;
  }).join(' ');
  const passX0 = kind === 'lowpass' ? L : X(fp);
  const passX1 = kind === 'lowpass' ? X(fp) : w - R;
  const stopX0 = kind === 'lowpass' ? X(fs) : L;
  const stopX1 = kind === 'lowpass' ? w - R : X(fs);
  return (
    <Svg width={w} height={h}>
      <G>
        {/* Loss must stay below Ap in the passband and above As in the stopband. */}
        <Rect x={passX0} y={Y(ap)} width={passX1 - passX0} height={h - bottom - Y(ap)} fill={c.danger} fillOpacity={0.12} />
        <Rect x={stopX0} y={top} width={stopX1 - stopX0} height={Y(as) - top} fill={c.danger} fillOpacity={0.12} />
        <Line x1={passX0} y1={Y(ap)} x2={passX1} y2={Y(ap)} stroke={c.danger} strokeWidth={1.5} />
        <Line x1={stopX0} y1={Y(as)} x2={stopX1} y2={Y(as)} stroke={c.danger} strokeWidth={1.5} />
        <Line x1={L} y1={top} x2={L} y2={h - bottom} stroke={c.text} strokeWidth={1} />
        <Line x1={L} y1={h - bottom} x2={w - R} y2={h - bottom} stroke={c.text} strokeWidth={1} />
        <Line x1={X(r.fc)} y1={top} x2={X(r.fc)} y2={h - bottom} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 4" />
        <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={3} />
        <SvgText x={L - 4} y={top + 8} fontSize={11} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={L - 4} y={Y(as) + 4} fontSize={11} fill={c.text} textAnchor="end">
          {showButter(as)}
        </SvgText>
        {[fp, fs].map((f, i) => (
          <SvgText key={i} x={X(f)} y={h - bottom + 16} fontSize={11} fill={c.text} textAnchor="middle">
            {i === 0 ? 'fp' : 'fs'}
          </SvgText>
        ))}
        <SvgText x={X(r.fc) + 4} y={top + 10} fontSize={11} fill={c.text}>
          fc
        </SvgText>
        <SvgText x={w - R} y={h - 4} fontSize={10} fill={c.text} textAnchor="end">
          frequency (log scale) →
        </SvgText>
      </G>
    </Svg>
  );
}

/** The normalised poles on the unit circle in the s-plane. */
function Poles({ r }: { r: ButterResult }) {
  const { c } = useTheme();
  const size = 200;
  const mid = size / 2;
  const rad = 70;
  return (
    <Svg width={size} height={size}>
      <G>
        <Line x1={10} y1={mid} x2={size - 10} y2={mid} stroke={c.text} strokeWidth={1} />
        <Line x1={mid} y1={10} x2={mid} y2={size - 10} stroke={c.text} strokeWidth={1} />
        <Circle cx={mid} cy={mid} r={rad} fill="none" stroke={c.textFaint} strokeWidth={1} strokeDasharray="4 4" />
        {r.poles.map(([re, im], i) => (
          <G key={i}>
            <Line x1={mid + re * rad - 6} y1={mid - im * rad - 6} x2={mid + re * rad + 6} y2={mid - im * rad + 6} stroke={c.danger} strokeWidth={2.5} />
            <Line x1={mid + re * rad - 6} y1={mid - im * rad + 6} x2={mid + re * rad + 6} y2={mid - im * rad - 6} stroke={c.danger} strokeWidth={2.5} />
          </G>
        ))}
        <SvgText x={size - 12} y={mid - 6} fontSize={11} fill={c.text} textAnchor="end">
          σ
        </SvgText>
        <SvgText x={mid + 6} y={18} fontSize={11} fill={c.text}>
          jω
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ButterworthLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<ButterKind>(e0.kind);
  const [fp, setFp] = useState(e0.fp);
  const [fs, setFs] = useState(e0.fs);
  const [ap, setAp] = useState(e0.ap);
  const [as, setAs] = useState(e0.as);
  const [width, setWidth] = useState(320);
  const parsed = parseButterworth(kind, fp, fs, ap, as);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ButterResult>(() => solveButterworth(parseButterworth(e0.kind, e0.fp, e0.fs, e0.ap, e0.as).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveButterworth(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Butterworth filter design" subtitle="From a passband and stopband specification to the least order, the cutoff frequency, the poles and the factored prototype." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && fp === e.fp && fs === e.fs && ap === e.ap && as === e.as}
                  onPress={() => {
                    setKind(e.kind);
                    setFp(e.fp);
                    setFs(e.fs);
                    setAp(e.ap);
                    setAs(e.as);
                  }}
                  testID={`bw-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Low-pass" selected={kind === 'lowpass'} onPress={() => setKind('lowpass')} testID="bw-lowpass" />
              <Chip label="High-pass" selected={kind === 'highpass'} onPress={() => setKind('highpass')} testID="bw-highpass" />
            </Row>
            <Row wrap gap={space.sm}>
              {field('Passband edge fp (Hz)', fp, setFp, 'bw-fp')}
              {field('Stopband edge fs (Hz)', fs, setFs, 'bw-fs')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Most loss in passband Ap (dB)', ap, setAp, 'bw-ap')}
              {field('Least loss in stopband As (dB)', as, setAs, 'bw-as')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bw-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Loss against frequency</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Loss curve of the order ${r.n} filter: ${showButter(r.lossAtFp)} dB at fp and ${showButter(r.lossAtFs)} dB at fs, staying out of the shaded regions.`}
            >
              <Response r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Filter loss (dB, down is more loss)" />
              <LegendItem color={c.danger} mark="■" label="Not allowed by the specification" />
              <LegendItem color={c.secondary} mark="┆" label="Cutoff fc (3 dB)" />
            </Row>
            <T variant="h3">Poles of the normalised filter</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`${r.n} poles equally spaced on the left half of the unit circle.`}>
              <Poles r={r} />
            </View>
            <T variant="caption" tone="faint" testID="bw-factors">
              {`${r.n} poles, ${showButter(180 / r.n)}° apart on the left half of the unit circle: ${r.factors}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'|H(jω)|² = 1 ÷ (1 + (ω/ωc)^2n): maximally flat at zero frequency, 3 dB down at ωc, and falling at 20n dB per decade beyond it.'}</T>
            <T variant="small">{'Order: n ≥ log10((10^(As/10) − 1) ÷ (10^(Ap/10) − 1)) ÷ (2 log10(ωs/ωp)), rounded up. A narrower transition band or tighter Ap and As need a higher order.'}</T>
            <T variant="small">{'After rounding n up there is slack: choose fc to meet the passband exactly (as here) or the stopband exactly; anything between works.'}</T>
            <T variant="caption" tone="faint">
              {'Analog prototype only: no bilinear transform or impulse invariance to a digital filter, no band-pass or band-stop, and no Chebyshev or elliptic designs (which reach the same specification with a lower order).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="butter" />
      </Stack>
    </Screen>
  );
}
