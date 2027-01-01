import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseNagle, solveNagle, type NagleFields, type NagleResult, type NagleRun } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: ({ label: string } & NagleFields)[] = [
  { label: 'Typing letters', writes: '0:1, 30:1, 60:1, 90:1, 120:1, 150:1, 180:1, 210:1', mss: '1460', rtt: '100', timer: '0' },
  { label: 'Two short writes', writes: '0:100, 0:200', mss: '1460', rtt: '10', timer: '40' },
  { label: 'End of a file', writes: '0:2000', mss: '1460', rtt: '20', timer: '40' },
  { label: 'Fast local network', writes: '0:1, 30:1, 60:1, 90:1', mss: '1460', rtt: '2', timer: '0' },
];

const n4 = (v: number) => String(Number(v.toPrecision(4)));

/** Time runs down. Segments go to the right, acknowledgements come back. */
function Ladder({ r, run, width }: { r: NagleResult; run: NagleRun; width: number }) {
  const { c } = useTheme();
  const end = Math.max(...run.segments.map((s) => s.arrives), ...run.acks.map((a) => a.arrives));
  const height = Math.min(460, Math.max(230, 90 + run.segments.length * 44));
  const [top, bottom] = [30, height - 12];
  const [left, right] = [92, width - 64];
  const y = (t: number) => top + (t / end) * (bottom - top);
  // Leave out a label that would lie on the one above it.
  const spread = <X extends { at: number }>(items: X[]) => {
    let lastY = -99;
    return items.filter((x) => {
      const ok = y(x.at) - lastY >= 14;
      if (ok) lastY = y(x.at);
      return ok;
    });
  };
  const sent = new Map<number, number[]>();
  run.segments.forEach((s) => sent.set(s.sent, [...(sent.get(s.sent) ?? []), s.bytes]));
  const labels = spread([...sent.entries()].map(([at, bytes]) => ({ at, text: `${n4(at)} ms: ${bytes.length > 2 ? `${bytes.length} segments` : `${bytes.join(' + ')} B`}` })));
  const got = spread(run.segments.map((s) => ({ at: s.arrives, text: `${n4(s.arrives)} ms` })));
  const head = (x: number, yy: number, dir: 1 | -1) => `${x},${yy} ${x - dir * 9},${yy - 5} ${x - dir * 9},${yy + 3}`;
  return (
    <Svg width={width} height={height}>
      <SvgText x={left} y={16} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        sender
      </SvgText>
      <SvgText x={right} y={16} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        receiver
      </SvgText>
      <Line x1={left} y1={top - 6} x2={left} y2={bottom + 6} stroke={c.textMuted} strokeWidth={2} />
      <Line x1={right} y1={top - 6} x2={right} y2={bottom + 6} stroke={c.textMuted} strokeWidth={2} />
      {run.acks.map((a, i) => (
        <G key={`a${i}`}>
          <Line x1={right} y1={y(a.sent)} x2={left + 6} y2={y(a.arrives)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5,4" />
          <Polygon points={head(left + 1, y(a.arrives), -1)} fill={c.secondary} />
        </G>
      ))}
      {run.segments.map((s, i) => {
        const color = s.bytes === r.input.mss ? c.accent : c.warning;
        return (
          <G key={`s${i}`}>
            <Line x1={left} y1={y(s.sent)} x2={right - 6} y2={y(s.arrives)} stroke={color} strokeWidth={3} />
            <Polygon points={head(right - 1, y(s.arrives), 1)} fill={color} />
          </G>
        );
      })}
      {r.input.writes.map((w, i) => (
        <Circle key={i} cx={left} cy={y(w.t)} r={4.5} fill={c.text} />
      ))}
      {labels.map((l, i) => (
        <SvgText key={i} x={left - 9} y={y(l.at) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {l.text}
        </SvgText>
      ))}
      {got.map((l, i) => (
        <SvgText key={i} x={right + 7} y={y(l.at) + 4} fontSize={11} fill={c.text}>
          {l.text}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function NagleLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<NagleFields>(e0);
  const [nagle, setNagle] = useState(true);
  const [width, setWidth] = useState(320);
  const parsed = parseNagle(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NagleResult>(() => solveNagle(parseNagle(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNagle(parsed.values));
  const r = last;
  const run = nagle ? r.on : r.off;
  const field = (key: 'mss' | 'rtt' | 'timer', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`ng-${key}`} />
    </View>
  );

  return (
    <Screen title="Nagle’s algorithm" subtitle="Why TCP collects small pieces, and when that makes a program slow." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ng-example-${i}`} />
              ))}
            </Row>
            <Input label="Writes of the program, time in ms : bytes" value={f.writes} onChangeText={(v) => setF({ ...f, writes: v })} autoCorrect={false} testID="ng-writes" />
            <Row gap={space.sm}>
              {field('mss', 'MSS (bytes)')}
              {field('rtt', 'Round trip (ms)')}
              {field('timer', 'ACK timer (ms)')}
            </Row>
            <T variant="caption" tone="faint">
              MSS is the most data that fits into one segment. With an ACK timer of 0 every segment is acknowledged at once.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ng-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ng-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="With Nagle" selected={nagle} onPress={() => setNagle(true)} testID="ng-on" />
              <Chip label="Without (TCP_NODELAY)" selected={!nagle} onPress={() => setNagle(false)} testID="ng-off" />
            </Row>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${run.segments.length} segments go from the sender to the receiver and ${run.acks.length} acknowledgements come back. The last byte arrives at ${n4(run.done)} ms.`}>
              <Ladder r={r} run={run} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="→" label="small segment" />
              <LegendItem color={c.accent} mark="→" label="full segment" />
              <LegendItem color={c.secondary} mark="⇠" label="ACK" />
              <LegendItem color={c.text} mark="●" label="the program writes" />
            </Row>
            {r.notes.map((n, i) => (
              <T key={i} variant="small" testID="ng-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{nagle ? 'Segments with Nagle' : 'Segments without Nagle'}</T>
            <MonoTable label="Every segment with the time it is sent, its data and the time it arrives" testID="ng-table" header={['#', 'sent', 'bytes', 'arrives']} rows={run.segments.map((s, i) => [String(i + 1), n4(s.sent), String(s.bytes), n4(s.arrives)])} />
            {run.segments.map((s, i) => (
              <T key={i} variant="small" testID="ng-why">
                {`Segment ${i + 1} at ${n4(s.sent)} ms: ${s.why}.`}
              </T>
            ))}
            <T variant="smallStrong">Acknowledgements</T>
            {run.acks.map((a, i) => (
              <T key={i} variant="small" testID="ng-ack">
                {`${n4(a.sent)} ms: bytes up to ${a.upTo}, ${a.why}.`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The rule: send at once if there is a full segment, or if nothing is on the way. Otherwise collect until the ACK comes.</T>
            <T variant="small">So at most one small segment is on the way at any time. A slow network collects more, a fast one hardly notices the rule.</T>
            <T variant="small">Together with delayed ACKs it can cost up to one timer for each request. The best cure is to write a whole message in one call. Games and remote screens often switch Nagle off with TCP_NODELAY.</T>
            <T variant="caption" tone="faint">
              No losses, no window limits, and the time to put the bits on the line is left out. The receiver sends an ACK at once for every second segment of any size; real systems differ a little here. Headers are 20 bytes of IP and 20 bytes of TCP without options.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nagle" />
      </Stack>
    </Screen>
  );
}
