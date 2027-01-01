import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseResample, resampleShow, solveResample, type ResampleLine, type ResampleResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  fs: string;
  up: string;
  down: string;
  tones: string;
  filter: boolean;
}
const EXAMPLES: { label: string; form: Form }[] = [
  { label: 'Half the rate', form: { fs: '8000', up: '1', down: '2', tones: '500 3000', filter: true } },
  { label: 'Half, no filter', form: { fs: '8000', up: '1', down: '2', tones: '500 3000', filter: false } },
  { label: 'Three times the rate', form: { fs: '8000', up: '3', down: '1', tones: '1000 2500', filter: true } },
  { label: 'Rate × 2/3', form: { fs: '48000', up: '2', down: '3', tones: '4000 10000 20000', filter: true } },
];
const show = resampleShow;
const read = (f: Form) => parseResample(f.fs, f.up, f.down, f.tones, f.filter);

function Spectra({ r, width }: { r: ResampleResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const { fs, up, down, tones, filter } = r.input;
  const top = Math.max(r.midRate, fs) / 2;
  const sx = (f: number) => 8 + (f / top) * (w - 30);
  const lane = 92;
  const input: ResampleLine[] = tones.map((f) => ({ f, amp: 1, from: [f], original: true }));
  const lanes = [
    { name: `Input, ${show(fs)} Hz`, half: fs / 2, lines: input },
    { name: `After adding zeros, ${show(r.midRate)} Hz`, half: r.midRate / 2, lines: r.mid },
    { name: `Output, ${show(r.outRate)} Hz`, half: r.outRate / 2, lines: r.out },
  ].filter((_, k) => k !== 1 || up > 1);
  return (
    <Svg width={w} height={lanes.length * lane + 2}>
      <G>
        {lanes.map((l, k) => {
          const base = k * lane + 74;
          const isMid = up > 1 ? k === 1 : k === 0;
          return (
            <G key={l.name}>
              <SvgText x={8} y={k * lane + 13} fontSize={11} fontWeight="700" fill={c.text}>
                {l.name}
              </SvgText>
              {isMid && (up > 1 || down > 1) ? <Rect x={sx(0)} y={base - 50} width={sx(r.cutoff) - sx(0)} height={50} fill={c.secondary} fillOpacity={filter ? 0.16 : 0} stroke={c.secondary} strokeDasharray={filter ? undefined : '4,3'} /> : null}
              <Line x1={sx(0)} y1={base} x2={sx(l.half)} y2={base} stroke={c.textMuted} strokeWidth={1.4} />
              <SvgText x={sx(0)} y={base + 13} fontSize={10} fill={c.text}>
                0
              </SvgText>
              <SvgText x={Math.max(sx(l.half), 44)} y={base + 13} fontSize={10} textAnchor="end" fill={c.text}>
                {show(l.half)}
              </SvgText>
              {l.lines.map((x) => (
                <Line key={x.f} x1={sx(x.f)} y1={base} x2={sx(x.f)} y2={base - Math.max(6, Math.min(1, x.amp) * 44)} stroke={x.original ? c.accent : c.danger} strokeWidth={3} strokeDasharray={x.original ? undefined : '4,2'} />
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ResampleLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = read(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ResampleResult>(() => solveResample(read(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveResample(parsed.values));
  const r = last;

  return (
    <Screen title="Changing the sampling rate" subtitle="Add zeros, filter, throw samples away: how a rate changes by any fraction L/M." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={JSON.stringify(form) === JSON.stringify(ex.form)} onPress={() => setForm(ex.form)} testID={`rs-example-${i}`} />
              ))}
            </Row>
            <Input label="Sampling rate (Hz)" value={form.fs} onChangeText={(t) => setForm({ ...form, fs: t })} autoCorrect={false} testID="rs-fs" />
            <Input label="L: raise the rate by" value={form.up} onChangeText={(t) => setForm({ ...form, up: t })} autoCorrect={false} testID="rs-up" />
            <Input label="M: then lower it by" value={form.down} onChangeText={(t) => setForm({ ...form, down: t })} autoCorrect={false} testID="rs-down" />
            <Input label="Tones in the signal (Hz)" value={form.tones} onChangeText={(t) => setForm({ ...form, tones: t })} autoCorrect={false} testID="rs-tones" />
            <Row wrap gap={space.xs}>
              <Chip label="With the filter" selected={form.filter} onPress={() => setForm({ ...form, filter: true })} testID="rs-filter" />
              <Chip label="Without it" selected={!form.filter} onPress={() => setForm({ ...form, filter: false })} testID="rs-nofilter" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Spectra. Input tones at ${r.input.tones.join(', ')} hertz. ${r.input.up > 1 ? `After adding zeros, lines at ${r.mid.map((l) => show(l.f)).join(', ')} hertz. ` : ''}Output lines at ${r.out.map((l) => `${show(l.f)} hertz${l.original ? '' : ' (false)'}`).join(', ') || 'no frequency'}.`}
            >
              <Spectra r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Real tone" />
              <LegendItem color={c.danger} mark="- -" label="Image or alias" />
              <LegendItem color={c.secondary} mark="■" label={r.input.filter ? 'Passed by the filter' : 'Where a filter should be'} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <View testID="rs-steps">
              <Stack gap={space.xs}>
                {r.steps.map((x, i) => (
                  <T key={i} variant="small">{`${i + 1}. ${x}`}</T>
                ))}
              </Stack>
            </View>
            {r.out.length ? (
              <MonoTable label="Lines in the output" header={['Output (Hz)', 'Height', 'From the tone (Hz)', '']} rows={r.out.map((l) => [show(l.f), show(l.amp), l.from.map(show).join(', '), l.mixed ? 'real and false' : l.original ? 'real' : 'false'])} testID="rs-table" />
            ) : (
              <T variant="small" testID="rs-table">
                No line is left in the output.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'output rate = fs × L/M\nimages after adding zeros:  k·fs ± f\ncut-off = half the smaller rate, gain L\nwithout a filter, f folds about the new rate'}
            </T>
            <T variant="small">{"Lowering the rate can create aliases, so the filter comes before samples are thrown away. Raising it creates images, so the filter comes after the zeros go in."}</T>
            <T variant="small">{"For L/M, raise the rate first. Both filters then run at the same high rate, and one filter with the lower cut-off does both jobs."}</T>
            <T variant="small">{"The gain of L makes up for the zeros, which leave only 1/L of the average height."}</T>
            <T variant="caption" tone="faint">
              {"Cosine tones that all start at their peak, and a perfect filter that keeps everything below the cut-off and removes the rest, including a tone exactly at the cut-off. A real filter needs a gap between the two. L and M are divided by any common factor first."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="resample" />
      </Stack>
    </Screen>
  );
}
