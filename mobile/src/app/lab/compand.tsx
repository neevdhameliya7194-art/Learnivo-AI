import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { compandCompress, compandExpand, parseCompand, showCompand, solveCompand, type CompandLaw, type CompandResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; law: CompandLaw; k: string; bits: string; peak: string; sample: string }[] = [
  { label: 'Quiet sample, μ-law', law: 'mu', k: '255', bits: '8', peak: '5', sample: '0.05' },
  { label: 'Quiet sample, A-law', law: 'a', k: '87.6', bits: '8', peak: '5', sample: '0.05' },
  { label: 'Loud sample', law: 'mu', k: '255', bits: '8', peak: '5', sample: '4.5' },
  { label: 'Only 4 bits', law: 'mu', k: '255', bits: '4', peak: '1', sample: '-0.6' },
];

/** The compression curve; equal steps up the side become unequal steps along the bottom. */
function Curve({ r, width }: { r: CompandResult; width: number }) {
  const { c } = useTheme();
  const { law, k, peak, sample } = r.input;
  const left = 30;
  const right = width - 10;
  const top = 12;
  const h = 200;
  const X = (x: number) => left + x * (right - left);
  const Y = (y: number) => top + h - y * h;
  const curve = Array.from({ length: 121 }, (_, i) => (i / 120) ** 2).map((x) => `${X(x).toFixed(1)},${Y(compandCompress(law, k, x)).toFixed(1)}`);
  const x = Math.abs(sample / peak);
  const y = Math.abs(r.y);
  const marks = Array.from({ length: 8 }, (_, i) => (i + 1) / 8);
  return (
    <Svg width={width} height={top + h + 32}>
      {marks.map((m) => {
        const at = compandExpand(law, k, m);
        return (
          <G key={m}>
            <Line x1={left} y1={Y(m)} x2={X(at)} y2={Y(m)} stroke={c.text} strokeOpacity={0.22} strokeWidth={1} />
            <Line x1={X(at)} y1={Y(m)} x2={X(at)} y2={Y(0)} stroke={c.text} strokeOpacity={0.22} strokeWidth={1} />
          </G>
        );
      })}
      <Line x1={left} y1={Y(0)} x2={right} y2={Y(0)} stroke={c.text} strokeWidth={1} />
      <Line x1={left} y1={Y(0)} x2={left} y2={Y(1)} stroke={c.text} strokeWidth={1} />
      <Line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke={c.secondary} strokeWidth={1.6} strokeDasharray="6 4" />
      <Polyline points={curve.join(' ')} fill="none" stroke={c.accent} strokeWidth={2.6} />
      <Circle cx={X(x)} cy={Y(y)} r={5.5} fill={c.warning} stroke={c.card} strokeWidth={1.5} />
      <SvgText x={left - 6} y={Y(1) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        1
      </SvgText>
      <SvgText x={left - 6} y={Y(0) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <SvgText x={left} y={top + h + 16} fontSize={10} fill={c.text}>
        0
      </SvgText>
      <SvgText x={(left + right) / 2} y={top + h + 26} fontSize={10} textAnchor="middle" fill={c.text}>
        size of the sample, |x|
      </SvgText>
      <SvgText x={right} y={top + h + 16} fontSize={10} textAnchor="end" fill={c.text}>
        {`${showCompand(peak)} V`}
      </SvgText>
    </Svg>
  );
}

/** Signal-to-noise ratio against signal level, with and without companding. */
function Snr({ r, width }: { r: CompandResult; width: number }) {
  const { c } = useTheme();
  const left = 30;
  const right = width - 10;
  const top = 12;
  const h = 150;
  const hi = Math.ceil(Math.max(...r.snr.flatMap((q) => [q.companded, q.uniform])) / 10) * 10;
  const X = (level: number) => left + ((level + 60) / 60) * (right - left);
  const Y = (v: number) => top + h - (Math.max(0, v) / hi) * h;
  const ticks = Array.from({ length: Math.floor(hi / 20) + 1 }, (_, i) => i * 20);
  const line = (key: 'companded' | 'uniform') => r.snr.filter((q) => q[key] >= 0).map((q) => `${X(q.level)},${Y(q[key])}`).join(' ');
  return (
    <Svg width={width} height={top + h + 32}>
      {ticks.map((v) => (
        <G key={v}>
          <Line x1={left} y1={Y(v)} x2={right} y2={Y(v)} stroke={c.text} strokeOpacity={v ? 0.2 : 1} strokeWidth={1} />
          <SvgText x={left - 6} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {String(v)}
          </SvgText>
        </G>
      ))}
      <Polyline points={line('uniform')} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
      <Polyline points={line('companded')} fill="none" stroke={c.accent} strokeWidth={2.6} />
      {[-60, -40, -20, 0].map((v) => (
        <SvgText key={v} x={X(v)} y={top + h + 16} fontSize={10} textAnchor={v === -60 ? 'start' : v ? 'middle' : 'end'} fill={c.text}>
          {v ? `−${-v} dB` : 'full load'}
        </SvgText>
      ))}
      <SvgText x={(left + right) / 2} y={top + h + 28} fontSize={10} textAnchor="middle" fill={c.text}>
        level of a sine wave
      </SvgText>
    </Svg>
  );
}

export default function CompandLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCompand(f.law, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CompandResult>(() => solveCompand(parseCompand(e0.law, e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCompand(parsed.values));
  const r = last;
  const at40 = r.snr.find((q) => q.level === -40)!;
  const law = (id: CompandLaw) => setF({ ...f, law: id, k: id === 'mu' ? '255' : '87.6' });

  return (
    <Screen title="Companding: μ-law and A-law" subtitle="Why telephone PCM gives quiet sounds finer steps than loud ones." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={(['law', 'k', 'bits', 'peak', 'sample'] as const).every((q) => f[q] === x[q])} onPress={() => setF(x)} testID={`cmp-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Law</T>
            <Row wrap gap={space.xs}>
              <Chip label="μ-law (North America, Japan)" selected={f.law === 'mu'} onPress={() => law('mu')} testID="cmp-law-mu" />
              <Chip label="A-law (India, Europe)" selected={f.law === 'a'} onPress={() => law('a')} testID="cmp-law-a" />
            </Row>
            <Input label={f.law === 'mu' ? 'μ' : 'A'} value={f.k} onChangeText={(k) => setF({ ...f, k })} keyboardType="decimal-pad" testID="cmp-k" />
            <Input label="Bits per sample" value={f.bits} onChangeText={(bits) => setF({ ...f, bits })} keyboardType="number-pad" testID="cmp-bits" />
            <Input label="Peak voltage (V)" value={f.peak} onChangeText={(peak) => setF({ ...f, peak })} keyboardType="decimal-pad" testID="cmp-peak" />
            <Input label="Sample (V)" value={f.sample} onChangeText={(sample) => setF({ ...f, sample })} keyboardType="numbers-and-punctuation" testID="cmp-sample" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cmp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="cmp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cmp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The compression curve</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Compressed value against sample size. The curve rises steeply from 0 and flattens towards the peak. The sample of ${showCompand(r.input.sample)} volts is compressed to ${showCompand(r.y)}. Eight equal steps in height become steps that widen as the sample grows.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Compressed value y" />
              <LegendItem color={c.secondary} mark="┅" label="No companding" />
              <LegendItem color={c.warning} mark="●" label="Your sample (its size)" />
            </Row>
            <T variant="small">Equal steps up the side become narrow steps for small samples and wide ones for large samples.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Signal-to-noise ratio in dB</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Signal-to-quantising-noise ratio against level from 60 dB below full load up to full load. At 40 dB below it is ${at40.companded.toFixed(1)} dB with companding and ${at40.uniform.toFixed(1)} dB without. The companded curve stays nearly flat; the other falls 1 dB for each dB.`}
            >
              <Snr r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="With companding" />
              <LegendItem color={c.secondary} mark="┅" label="Without" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'μ-law: y = ln(1 + μ|x|)/ln(1 + μ)\nA-law: y = A|x|/(1 + ln A)         |x| < 1/A\n       y = (1 + ln A|x|)/(1 + ln A)  above'}
            </T>
            <T variant="small">{'Speech is quiet most of the time. Companding gives up some quality on loud samples to keep the noise in step with the signal, so the ratio stays nearly constant.'}</T>
            <T variant="caption" tone="faint">
              {'The smooth curves are used here. Real telephone codecs (ITU-T G.711) approximate them with straight segments and order the bits differently, so their code words are not the level numbers shown. Noise is measured on a sine wave with no other noise present.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="compand" />
      </Stack>
    </Screen>
  );
}
