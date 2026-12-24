import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseQuantiser, solveQuantiser, type QuantiserResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SAMPLES = '1.3, 3.6, 2.3, 0.7, -0.7, -2.4, -3.4';
const EXAMPLES = [
  { label: 'Textbook: ±4 V, 3 bits', peak: '4', bits: '3', samples: SAMPLES },
  { label: 'One more bit', peak: '4', bits: '4', samples: SAMPLES },
  { label: 'Coarse: 2 bits', peak: '5', bits: '2', samples: '4.9, 0.1, -0.1, -5' },
  { label: 'Fine: ±1 V, 8 bits', peak: '1', bits: '8', samples: '0.5, 0.9, -0.25, 0' },
];

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');

/** Steps as horizontal bands with their codes; each sample is a dot joined to the middle of its step. */
function QuantiserChart({ r, width }: { r: QuantiserResult; width: number }) {
  const { c } = useTheme();
  const { peak, bits } = r.input;
  const height = 260;
  const top = 12;
  const bottom = 26;
  const left = 40;
  const labelled = r.levels <= 16;
  const right = labelled ? 14 + bits * 8 : 12;
  const m = r.rows.length;
  const y = (v: number) => top + ((peak - v) * (height - top - bottom)) / (2 * peak);
  const x = (i: number) => left + ((i + 0.5) * (width - left - right)) / m;
  const lines = r.levels <= 32;
  return (
    <Svg width={width} height={height}>
      {lines
        ? Array.from({ length: r.levels }, (_, k) => (
            <G key={k}>
              {k % 2 === 1 ? <Rect x={left} y={y(-peak + (k + 1) * r.step)} width={width - left - right} height={y(0) - y(r.step)} fill={c.text} fillOpacity={0.05} /> : null}
              {labelled ? (
                <SvgText x={width - right + 5} y={y(-peak + (k + 0.5) * r.step) + 4} fontSize={r.levels > 8 ? 10 : 12} fontFamily="monospace" fill={c.textMuted}>
                  {k.toString(2).padStart(bits, '0')}
                </SvgText>
              ) : null}
            </G>
          ))
        : null}
      <Line x1={left} y1={top} x2={left} y2={height - bottom} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 4" />
      {[peak, 0, -peak].map((v) => (
        <SvgText key={v} x={left - 6} y={y(v) + (v === peak ? 9 : v === 0 ? 4 : 0)} fontSize={11} textAnchor="end" fill={c.textMuted}>
          {v > 0 ? `+${show(v)}` : show(v)}
        </SvgText>
      ))}
      {r.rows.map((row, i) => (
        <G key={i}>
          <Line x1={x(i)} y1={y(row.sample)} x2={x(i)} y2={y(row.rebuilt)} stroke={c.danger} strokeWidth={2} />
          <Line x1={x(i) - 9} y1={y(row.rebuilt)} x2={x(i) + 9} y2={y(row.rebuilt)} stroke={c.accent} strokeWidth={3} />
          <Circle cx={x(i)} cy={y(row.sample)} r={4} fill={c.text} />
          <SvgText x={x(i)} y={height - bottom + 16} fontSize={11} textAnchor="middle" fill={c.textMuted}>
            {i + 1}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function QuantiserLab() {
  const { c } = useTheme();
  const [peak, setPeak] = useState(EXAMPLES[0]!.peak);
  const [bits, setBits] = useState(EXAMPLES[0]!.bits);
  const [samples, setSamples] = useState(EXAMPLES[0]!.samples);
  const [width, setWidth] = useState(320);
  const parsed = parseQuantiser(peak, bits, samples);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QuantiserResult>(() => solveQuantiser(parseQuantiser('4', '3', SAMPLES).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQuantiser(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setPeak(e.peak);
    setBits(e.bits);
    setSamples(e.samples);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => peak === e.peak && bits === e.bits && samples === e.samples;

  return (
    <Screen title="PCM quantiser" subtitle="How does a voltage become a few bits, and what is lost?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`pq-example-${i}`} />
              ))}
            </Row>
            <Input label="Peak voltage Vmax (the range is −Vmax to +Vmax)" value={peak} onChangeText={setPeak} keyboardType="decimal-pad" testID="pq-peak" />
            <Input label="Bits per sample n (1 to 8)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="pq-bits" />
            <Input label="Sample voltages (1 to 12)" value={samples} onChangeText={setSamples} testID="pq-samples" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pq-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Each sample and the step it lands in</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chart of ${r.rows.length} samples between −${show(r.input.peak)} and +${show(r.input.peak)} volts, cut into ${r.levels} equal steps. ${r.rows.map((row, i) => `Sample ${i + 1}, ${show(row.sample)} volts, is rebuilt as ${show(row.rebuilt)} volts.`).join(' ')}`}
            >
              <QuantiserChart r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="●" label="Sample" />
              <LegendItem color={c.accent} mark="—" label="Rebuilt value (middle of the step)" />
              <LegendItem color={c.danger} mark="|" label="Error" />
            </Row>
            <T variant="caption" tone="muted">
              {r.levels <= 16 ? 'The code of every step is written on the right; the bands are the steps.' : r.levels <= 32 ? 'The bands are the steps; there are too many to label.' : `The ${r.levels} steps are too fine to draw, so the rebuilt values sit almost on the samples.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`pq-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable
              label="Every sample: voltage, level, code, rebuilt voltage and error (rebuilt − sample)"
              header={['#', 'Sample', 'Level', 'Code', 'Rebuilt', 'Error']}
              rows={r.rows.map((row, i) => [String(i + 1), show(row.sample), String(row.level), row.code, show(row.rebuilt), show(row.error)])}
              testID="pq-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'L = 2^n levels      Δ = (Vmax − Vmin) / L\n|error| ≤ Δ/2       noise power = Δ²/12\nSQNR (full-scale sine) ≈ 6.02n + 1.76 dB\nbit rate = n × sampling rate'}
            </T>
            <T variant="small">{'Sampling keeps the signal exactly (if it is fast enough); quantising does not. The error can never be undone, only made smaller: every extra bit halves Δ and adds about 6 dB.'}</T>
            <T variant="small">{'Quiet signals use only a few of the steps, so their SQNR is far below the rule. That is why telephone speech is companded before it is quantised.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: this is a mid-rise quantiser with natural binary codes, level 0 at the bottom; real systems often use sign-magnitude or folded codes, and a mid-tread quantiser has a level at 0 V. A sample exactly on a boundary is put in the step above. Δ²/12 assumes the error is spread evenly over a step, which holds for busy signals and many levels, not for a handful of samples: the SQNR worked out from your samples is only an illustration. Samples outside the range are refused here; a real quantiser would clip them.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="quantiser" />
      </Stack>
    </Screen>
  );
}
