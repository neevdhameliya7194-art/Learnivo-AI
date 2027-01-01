import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parsePlayout, playoutShow, solvePlayout, type PlayoutResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two talkspurts', interval: '20', delays: '40 45 60 42 90 50 48 | 55 68 52 58 75 60', u: '0.1', k: '4', fixed: '60' },
  { label: 'Steady network', interval: '20', delays: '30 32 31 33 30 | 31 32 30 31', u: '0.1', k: '4', fixed: '40' },
  { label: 'Congestion builds', interval: '20', delays: '40 50 70 90 110 100 | 120 115 130 125 140 | 135 150 145 160', u: '0.2', k: '4', fixed: '100' },
];

const show = playoutShow;

function Chart({ r, width, at }: { r: PlayoutResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 540));
  const left = 34;
  const pw = w - left - 10;
  const h = 170;
  const base = 140;
  const rows = r.rows;
  const top = Math.max(...rows.map((x) => Math.max(x.delay, x.play - x.sent)), r.input.fixed) * 1.1 || 1;
  const sx = (i: number) => left + ((i + 0.5) / rows.length) * pw;
  const sy = (v: number) => base - (v / top) * 125;
  const adaptive: string[] = [];
  rows.forEach((x, i) => {
    const y = sy(x.play - x.sent).toFixed(1);
    const half = (0.5 / rows.length) * pw;
    adaptive.push(`${(sx(i) - half).toFixed(1)},${y}`, `${(sx(i) + half).toFixed(1)},${y}`);
  });
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={left + pw} y2={base} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={base} x2={left} y2={sy(top)} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={sy(r.input.fixed)} x2={left + pw} y2={sy(r.input.fixed)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5,4" />
        <Polyline points={adaptive.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
        {rows.map((x, i) =>
          i > 0 && x.first ? <Line key={`s${i}`} x1={sx(i) - (0.5 / rows.length) * pw} y1={base} x2={sx(i) - (0.5 / rows.length) * pw} y2={sy(top)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="2,3" /> : null,
        )}
        {rows.map((x, i) => (
          <Circle key={`p${i}`} cx={sx(i)} cy={sy(x.delay)} r={i === at ? 6 : 4} fill={x.late ? c.danger : c.text} fillOpacity={x.late ? 0.85 : 0.6} stroke={i === at ? c.accent : 'none'} strokeWidth={2} />
        ))}
        <SvgText x={left - 4} y={sy(top) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {show(Math.round(top))}
        </SvgText>
        <SvgText x={left - 4} y={base + 4} fontSize={10} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left} y={h - 6} fontSize={10} fill={c.text}>
          packet 1
        </SvgText>
        <SvgText x={left + pw} y={h - 6} fontSize={10} textAnchor="end" fill={c.text}>
          {`packet ${rows.length}`}
        </SvgText>
        <SvgText x={left + 4} y={12} fontSize={10} fill={c.text}>
          delay, ms
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PlayoutLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [interval, setGap] = useState(e0.interval);
  const [delays, setDelays] = useState(e0.delays);
  const [u, setU] = useState(e0.u);
  const [k, setK] = useState(e0.k);
  const [fixed, setFixed] = useState(e0.fixed);
  const [width, setWidth] = useState(320);
  const parsed = parsePlayout(interval, delays, u, k, fixed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlayoutResult>(() => solvePlayout(parsePlayout(e0.interval, e0.delays, e0.u, e0.k, e0.fixed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePlayout(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="VoIP playout delay" subtitle="Packets of a voice call arrive with jitter. Hold them in a buffer and play them on a schedule: a fixed delay, or one that adapts at every talkspurt." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={interval === ex.interval && delays === ex.delays && u === ex.u && k === ex.k && fixed === ex.fixed}
                  onPress={() => {
                    setGap(ex.interval);
                    setDelays(ex.delays);
                    setU(ex.u);
                    setK(ex.k);
                    setFixed(ex.fixed);
                  }}
                  testID={`po-example-${i}`}
                />
              ))}
            </Row>
            <Input label='Network delay of each packet, ms ("|" = a silence between talkspurts)' value={delays} onChangeText={setDelays} autoCorrect={false} testID="po-delays" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Packet every (ms)" value={interval} onChangeText={setGap} keyboardType="decimal-pad" testID="po-interval" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Fixed delay q (ms)" value={fixed} onChangeText={setFixed} keyboardType="decimal-pad" testID="po-fixed" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Weight u" value={u} onChangeText={setU} keyboardType="decimal-pad" testID="po-u" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Safety factor K" value={k} onChangeText={setK} keyboardType="decimal-pad" testID="po-k" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="po-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="po-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="po-spurts">
              {`Adaptive playout delay per talkspurt: ${r.spurtDelay.map((d, i) => `${i + 1}: ${show(d)} ms`).join(', ')}.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network delay of each of ${r.rows.length} packets against the playout delay. ${r.lateAdaptive} packets miss the adaptive schedule and ${r.lateFixed} miss the fixed ${show(r.input.fixed)} ms.`}
            >
              <Chart r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.text} mark="●" label="Packet delay, on time" />
              <LegendItem color={c.danger} mark="●" label="Late for the adaptive schedule" />
              <LegendItem color={c.accent} mark="—" label="Adaptive playout delay" />
              <LegendItem color={c.secondary} mark="- -" label="Fixed delay q" />
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every packet</T>
            <MonoTable
              label="Arrival, estimates and playout time of each packet"
              header={['#', 'Sent', 'Arrives', 'd̂', 'v̂', 'Play', 'Adaptive', `Fixed ${show(r.input.fixed)}`]}
              rows={r.rows.map((x) => [String(x.seq), show(x.sent), show(x.arrive), show(x.dHat), show(x.vHat), show(x.play), x.late ? 'late' : 'ok', x.fixedLate ? 'late' : 'ok'])}
              testID="po-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'d̂ ← (1 − u)·d̂ + u·(r − t)\nv̂ ← (1 − u)·v̂ + u·|r − t − d̂|\nfirst packet of a talkspurt: play at t + d̂ + K·v̂\nlater packets: keep the sender’s spacing\npacket late ⇔ it arrives after its playout time'}
            </T>
            <T variant="small">{'A longer playout delay loses fewer packets but makes the conversation lag; above about 150 ms people notice, and above 400 ms talking becomes hard. Changing the delay only in the silences between talkspurts hides the change from the listener.'}</T>
            <T variant="caption" tone="faint">
              {'Packets are handled in sequence order, the first talkspurt uses the fixed delay because there is no history yet, and a "|" stands for a silence of 5 packet times. Clocks are assumed to be in step, and loss, reordering and concealment of lost packets are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="playout" />
      </Stack>
    </Screen>
  );
}
