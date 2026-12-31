import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { DEBOUNCE_EXAMPLES, fmtDebounce, parseDebounce, solveDebounce, type DebounceFields, type DebounceResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const LEFT = 8;
const WIDE = 284;

/** The contact, the samples and the clean output on one time line. */
function Waves({ r, from, to }: { r: DebounceResult; from: number; to: number }) {
  const { c } = useTheme();
  const X = (v: number) => LEFT + ((Math.min(Math.max(v, from), to) - from) / (to - from)) * WIDE;
  const wave = (flips: number[], low: number) => {
    let level = flips.filter((v) => v <= from).length % 2;
    const pts = [`${X(from)},${low - level * 34}`];
    for (const v of flips.filter((x) => x > from && x <= to)) {
      pts.push(`${X(v)},${low - level * 34}`);
      level = 1 - level;
      pts.push(`${X(v)},${low - level * 34}`);
    }
    pts.push(`${X(to)},${low - level * 34}`);
    return pts.join(' ');
  };
  const seen = r.samples.filter((s) => s.time >= from && s.time <= to);
  return (
    <Svg width={300} height={212}>
      <G>
        <SvgText x={LEFT} y={14} fontSize={12} fill={c.text}>
          contact
        </SvgText>
        <Polyline points={wave(r.input.changes, 58)} fill="none" stroke={c.warning} strokeWidth={2} />
        <SvgText x={LEFT} y={80} fontSize={12} fill={c.text}>
          samples
        </SvgText>
        {seen.length <= 130 ? seen.map((s) => <Circle key={s.time} cx={X(s.time)} cy={s.raw ? 90 : 116} r={seen.length > 60 ? 1.8 : 3} fill={s.raw ? c.accent : c.secondary} />) : <SvgText x={150} y={106} fontSize={12} textAnchor="middle" fill={c.text}>{`${seen.length} samples`}</SvgText>}
        <SvgText x={LEFT} y={138} fontSize={12} fill={c.text}>
          clean output
        </SvgText>
        {r.clean.filter((v) => v >= from && v <= to).map((v) => (
          <Line key={v} x1={X(v)} x2={X(v)} y1={86} y2={182} stroke={c.success} strokeWidth={1.2} strokeDasharray="3 3" />
        ))}
        <Polyline points={wave(r.clean, 180)} fill="none" stroke={c.success} strokeWidth={2.6} />
        <Rect x={LEFT} y={188} width={WIDE} height={1.2} fill={c.text} />
        <SvgText x={LEFT} y={204} fontSize={11} fill={c.text}>
          {`${fmtDebounce(from)} ms`}
        </SvgText>
        <SvgText x={LEFT + WIDE} y={204} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtDebounce(to)} ms`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = DEBOUNCE_EXAMPLES[0]!.fields;

export default function DebounceLab() {
  const { c } = useTheme();
  const [t, setT] = useState<DebounceFields>(START);
  const [close, setClose] = useState(false);
  const parsed = parseDebounce(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DebounceResult>(() => solveDebounce(parseDebounce(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDebounce(parsed.values));
  const r = last;
  const { period, need, changes } = r.input;
  const f = fmtDebounce;
  // The close view shows the first contact up to the first clean press.
  const first = Math.floor(changes[0]! / period) * period;
  const until = Math.min(r.end, (r.clean[0] ?? first + (need + 3) * period) + period);
  const start = r.samples.findIndex((s) => s.time >= changes[0]!);
  const rows = r.samples.slice(start, start + 16);

  return (
    <Screen title="Switch debouncing" subtitle="One press of a button is not one clean step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {DEBOUNCE_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`dbn-example-${k}`} />
              ))}
            </Row>
            <Input label="The contact closes, opens, closes… at (ms)" value={t.changes} onChangeText={(v) => setT({ ...t, changes: v })} multiline autoCorrect={false} testID="dbn-changes" />
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Time between samples (ms)" value={t.period} onChangeText={(v) => setT({ ...t, period: v })} keyboardType="decimal-pad" testID="dbn-period" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Equal samples needed" value={t.need} onChangeText={(v) => setT({ ...t, need: v })} keyboardType="number-pad" testID="dbn-need" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dbn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="dbn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="dbn-plain">{`A counter fed with the samples alone would count ${r.samplePresses}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Signals</T>
            <Row wrap gap={space.xs}>
              <Chip label="Whole time" selected={!close} onPress={() => setClose(false)} testID="dbn-whole" />
              <Chip label="First press close up" selected={close} onPress={() => setClose(true)} testID="dbn-close" />
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`The contact changes ${changes.length} times. The clean output changes ${r.clean.length ? `at ${r.clean.map(f).join(', ')} milliseconds` : 'never'}.`} style={{ alignItems: 'center' }}>
              <Waves r={r} from={close ? first : 0} to={close ? until : r.end} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="⎍" label="contact, up = closed" />
              <LegendItem color={c.accent} mark="●" label="sample 1" />
              <LegendItem color={c.secondary} mark="●" label="sample 0" />
              <LegendItem color={c.success} mark="⎍" label="clean output" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the filter promises</T>
            <T variant="small" testID="dbn-ignored">
              {need === 1 ? 'With one sample there is no filter: any bounce that meets a sample gets through.' : `A pulse shorter than (${need} − 1) × ${f(period)} = ${f(r.ignored)} ms can never pass.`}
            </T>
            <T variant="small" testID="dbn-sure">{`A steady level of ${need} × ${f(period)} = ${f(r.sure)} ms or longer is always seen.`}</T>
            <T variant="small">{`The first samples after ${f(changes[0]!)} ms, and how many in a row differ from the output:`}</T>
            <MonoTable label="Samples after the first contact" header={['ms', 'Sample', 'In a row', 'Output']} rows={rows.map((s) => [f(s.time), String(s.raw), r.clean.includes(s.time) ? `${need} ✓` : String(s.run), String(s.out)])} testID="dbn-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The metal parts of a button hit and spring apart for some milliseconds. Fast logic sees every one of these as a new press.'}</T>
            <T variant="small">{'A counter that starts again at every equal sample, or a shift register whose bits must all agree, waits until the level is steady.'}</T>
            <T variant="small">{'Choose the waiting time longer than the longest bounce and shorter than the quickest press. More waiting is safer but feels slower.'}</T>
            <T variant="caption" tone="faint">
              {'The bounce times in the examples are made up; look at the data sheet or an oscilloscope for a real switch. The signal must also pass a synchroniser first. A resistor and capacitor, or an SR latch with a two-way switch, are other cures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="debounce" />
      </Stack>
    </Screen>
  );
}
