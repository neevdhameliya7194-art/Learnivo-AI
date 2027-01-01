import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { METASTAB_LIMITS, YEAR_SECONDS, parseMetastab, showTimeFromLog, solveMetastab, type MetastabResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '100 MHz clock', f: { clock: '100', data: '10', tau: '200', window: '100', setup: '1000', stages: '2', target: '100' } },
  { label: 'Fast 1 GHz clock', f: { clock: '1000', data: '100', tau: '30', window: '50', setup: '50', stages: '2', target: '1000' } },
  { label: 'No synchroniser', f: { clock: '100', data: '10', tau: '200', window: '100', setup: '1000', stages: '1', target: '100' } },
];
type Fields = (typeof EXAMPLES)[number]['f'];
const FIELDS: { id: Exclude<keyof Fields, 'stages'>; label: string }[] = [
  { id: 'clock', label: 'Clock (MHz)' },
  { id: 'data', label: 'Input changes (MHz)' },
  { id: 'tau', label: 'τ (ps)' },
  { id: 'window', label: 'T₀ (ps)' },
  { id: 'setup', label: 'Setup time (ps)' },
  { id: 'target', label: 'Wanted MTBF (years)' },
];

/** MTBF with 1 to 6 flip-flops on a logarithmic scale, against the target. */
function Bars({ r, width }: { r: MetastabResult; width: number }) {
  const { c } = useTheme();
  const goal = Math.log10(r.input.target * YEAR_SECONDS);
  // Bars past this height are cut short; their label still gives the value.
  const top = Math.max(goal + 6, Math.min(Math.max(...r.logs), goal + 14));
  const low = Math.min(-1, Math.floor(Math.min(...r.logs)));
  const [left, right] = [18, width - 6];
  const X = (l: number) => left + ((Math.min(l, top) - low) / (top - low)) * (right - left);
  const marks: [string, number][] = [['1 s', 0], ['1 hour', Math.log10(3600)], ['1 year', Math.log10(YEAR_SECONDS)]];
  const base = 30 + r.logs.length * 38;
  return (
    <Svg width={width} height={base + 22}>
      {marks.map(([name, l]) => (
        <G key={name}>
          <Line x1={X(l)} y1={24} x2={X(l)} y2={base} stroke={c.border} strokeWidth={1} />
          <SvgText x={X(l)} y={base + 14} fontSize={11} textAnchor="middle" fill={c.text}>
            {name}
          </SvgText>
        </G>
      ))}
      {r.logs.map((l, i) => {
        const y = 30 + i * 38;
        const colour = l >= goal ? c.success : c.danger;
        const mine = i + 1 === r.input.stages;
        return (
          <G key={i}>
            <SvgText x={2} y={y + 25} fontSize={12} fontWeight={mine ? '700' : '400'} fill={c.text}>
              {String(i + 1)}
            </SvgText>
            <Rect x={left} y={y + 14} width={Math.max(2, X(l) - left)} height={14} rx={3} fill={colour} fillOpacity={mine ? 0.55 : 0.2} stroke={colour} strokeWidth={mine ? 2 : 1} />
            <SvgText x={left + 4} y={y + 10} fontSize={11} fontWeight={mine ? '700' : '400'} fill={c.text}>
              {`${showTimeFromLog(l)}${l > top ? ' →' : ''}`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={X(goal)} y1={18} x2={X(goal)} y2={base} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
      <SvgText x={X(goal)} y={13} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        wanted
      </SvgText>
    </Svg>
  );
}

export default function MetastabLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.f);
  const [width, setWidth] = useState(320);
  const parsed = parseMetastab(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MetastabResult>(() => solveMetastab(parseMetastab(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMetastab(parsed.values));
  const r = last;

  return (
    <Screen title="Synchronisers and metastability" subtitle="A button press ignores your clock. How many flip-flops make it safe to use?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify(f) === JSON.stringify(x.f)} onPress={() => setF(x.f)} testID={`ms-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map((x) => (
                <View key={x.id} style={{ flexGrow: 1, flexBasis: 140 }}>
                  <Input label={x.label} value={f[x.id]} onChangeText={(v) => setF({ ...f, [x.id]: v })} keyboardType="decimal-pad" testID={`ms-${x.id}`} />
                </View>
              ))}
            </Row>
            <T variant="smallStrong">Flip-flops in the chain</T>
            <Row wrap gap={space.xs}>
              {Array.from({ length: METASTAB_LIMITS.maxStages }, (_, i) => String(i + 1)).map((n) => (
                <Chip key={n} label={n} selected={f.stages === n} onPress={() => setF({ ...f, stages: n })} testID={`ms-stages-${n}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ms-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              τ and T₀ come from the flip-flop’s data sheet. The numbers here are examples, not a real part.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ms-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">Mean time between failures, by number of flip-flops</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Mean time between failures on a logarithmic scale. ${r.logs.map((l, i) => `${i + 1} flip-flop${i ? 's' : ''}: ${showTimeFromLog(l)}`).join('; ')}.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.success} mark="▬" label="Meets the target" />
              <LegendItem color={c.danger} mark="▬" label="Misses it" />
              <LegendItem color={c.warning} mark="┄" label="Wanted" />
            </Row>
            <T variant="caption" tone="faint">
              Each step to the right multiplies the time. An arrow means the bar goes on past the edge.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ms-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'MTBF = e^(t/τ) / (T₀ · f_clk · f_data)\nt = (N − 1)(T_clk − t_su)'}
            </T>
            <T variant="small">If an input changes too close to the clock edge, the flip-flop can hang between 0 and 1. It settles by itself, but nobody can say when. Waiting longer makes a failure rarer by a factor of e for every τ, and never impossible.</T>
            <T variant="small">So let one flip-flop catch the input and let the next one sample it a full period later. Never feed an asynchronous input to two flip-flops directly: they may read it differently.</T>
            <T variant="caption" tone="faint">
              Wire and logic delay between the flip-flops is taken as 0; any delay there uses up settling time. Books differ on whether to subtract the setup time, so set it to 0 if yours does not. One synchroniser is for one bit: a bus needs a handshake, a FIFO or Gray code.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="metastab" />
      </Stack>
    </Screen>
  );
}
