import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { parseSnap, solveSnap, type SnapResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two accounts', f: { start: 'P 100, Q 50', transfers: 'P > Q 20 at 1 takes 5\nQ > P 10 at 2 takes 6', first: 'P', at: '3', marker: '2' } },
  { label: 'Three accounts', f: { start: 'P 100, Q 100, R 100', transfers: 'R > Q 15 at 1 takes 9\nP > Q 30 at 2 takes 3\nQ > R 25 at 4 takes 4\nR > P 40 at 6 takes 5\nP > R 10 at 7 takes 3', first: 'P', at: '4', marker: '3' } },
  { label: 'Nothing on its way', f: { start: 'P 80, Q 40', transfers: 'P > Q 20 at 1 takes 2\nQ > P 5 at 9 takes 2', first: 'Q', at: '5', marker: '2' } },
];

/** Time runs to the right, one line for each process. Slanted arrows are messages. */
function TimeLines({ r, now, width }: { r: SnapResult; now: number; width: number }) {
  const { c } = useTheme();
  const [left, right, top, gap] = [34, width - 14, 34, 68];
  const n = r.input.names.length;
  const x = (t: number) => left + ((right - left) * t) / (r.end + 0.5);
  const y = (p: number) => top + p * gap;
  const height = y(n - 1) + 48;
  const every = Math.max(1, Math.ceil(r.end / 12));
  const colors = { before: c.secondary, channel: c.accent, after: c.textMuted, marker: c.warning } as const;
  // Each label has its own place along the arrow, so that labels of crossing arrows stay apart.
  return (
    <Svg width={width} height={height}>
      {r.input.names.map((name, p) => (
        <G key={name}>
          <Line x1={left} y1={y(p)} x2={right} y2={y(p)} stroke={c.textMuted} strokeWidth={1.5} />
          <SvgText x={4} y={y(p) + 5} fontSize={14} fontWeight="700" fill={c.text}>
            {name}
          </SvgText>
        </G>
      ))}
      <Line x1={x(now)} y1={12} x2={x(now)} y2={y(n - 1) + 14} stroke={c.text} strokeOpacity={0.35} strokeWidth={5} />
      {r.messages.map((m, i) => {
        const [x1, y1, x2, y2] = [x(m.sent), y(m.from), x(m.arrives), y(m.to)];
        const d = Math.hypot(x2 - x1, y2 - y1);
        const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
        const color = colors[m.side];
        const at = m.to > m.from ? 0.36 : 0.62;
        return (
          <G key={i}>
            <Line x1={x1} y1={y1} x2={x2 - ux * 8} y2={y2 - uy * 8} stroke={color} strokeWidth={m.side === 'channel' ? 3 : 1.8} strokeDasharray={m.kind === 'marker' ? '4 4' : undefined} />
            <Polygon points={`${x2},${y2} ${x2 - ux * 10 - uy * 4.5},${y2 - uy * 10 + ux * 4.5} ${x2 - ux * 10 + uy * 4.5},${y2 - uy * 10 - ux * 4.5}`} fill={color} />
            {m.kind === 'money' ? (
              <G>
                <Circle cx={x1 + (x2 - x1) * at} cy={y1 + (y2 - y1) * at} r={11} fill={c.card} stroke={color} strokeWidth={1} />
                <SvgText x={x1 + (x2 - x1) * at} y={y1 + (y2 - y1) * at + 4} textAnchor="middle" fontSize={m.amount > 999 ? 8 : 11} fontWeight="700" fill={c.text}>
                  {String(m.amount)}
                </SvgText>
              </G>
            ) : null}
          </G>
        );
      })}
      <Polyline points={r.savedAt.map((t, p) => `${x(t)},${y(p)}`).join(' ')} fill="none" stroke={c.danger} strokeWidth={2} strokeDasharray="8 4" />
      {r.savedAt.map((t, p) => (
        <G key={p}>
          <Circle cx={x(t)} cy={y(p)} r={7} fill={c.danger} />
          <SvgText x={x(t)} y={y(p) + (p === n - 1 ? 22 : -12)} textAnchor="middle" fontSize={12} fontWeight="700" fill={c.text}>
            {String(r.saved[p])}
          </SvgText>
        </G>
      ))}
      {Array.from({ length: Math.floor(r.end / every) + 1 }, (_, i) => i * every).map((t) => (
        <SvgText key={t} x={x(t)} y={height - 6} textAnchor="middle" fontSize={11} fill={c.text}>
          {String(t)}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function SnapshotLab() {
  const { c } = useTheme();
  const [f, setF] = useState(EXAMPLES[0]!.f);
  const [width, setWidth] = useState(320);
  const parsed = parseSnap(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SnapResult>(() => solveSnap(parseSnap(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSnap(parsed.values));
  const r = last;
  const s = useStepper(r.events.length, JSON.stringify(r.input));
  const e = r.events[s.index]!;
  const names = r.input.names;

  return (
    <Screen title="Snapshot of a distributed system" subtitle="Count all the money while it is moving." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify(x.f) === JSON.stringify(f)} onPress={() => setF(x.f)} testID={`sn-example-${i}`} />
              ))}
            </Row>
            <Input label="Processes and their money at the start" value={f.start} onChangeText={(start) => setF({ ...f, start })} autoCorrect={false} testID="sn-start" />
            <Input label="Transfers, one on each line" value={f.transfers} onChangeText={(transfers) => setF({ ...f, transfers })} multiline autoCorrect={false} testID="sn-transfers" />
            <Input label="Who starts the snapshot?" value={f.first} onChangeText={(first) => setF({ ...f, first })} autoCorrect={false} testID="sn-first" />
            <Input label="At what time?" value={f.at} onChangeText={(at) => setF({ ...f, at })} keyboardType="number-pad" testID="sn-at" />
            <Input label="Travel time of a marker" value={f.marker} onChangeText={(marker) => setF({ ...f, marker })} keyboardType="number-pad" testID="sn-marker" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              testID="sn-graph"
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Time lines. ${names.map((x, p) => `${x} saves ${r.saved[p]} at time ${r.savedAt[p]}`).join(', ')}. ${r.messages.filter((m) => m.kind === 'money').map((m) => `${m.amount} from ${names[m.from]} to ${names[m.to]}, time ${m.sent} to ${m.arrives}`).join('; ')}.`}
            >
              <TimeLines r={r} now={e.time} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="●" label="balance is saved" />
              <LegendItem color={c.warning} mark="⇢" label="marker" />
              <LegendItem color={c.accent} mark="→" label="saved as on its way" />
              <LegendItem color={c.secondary} mark="→" label="before the snapshot" />
              <LegendItem color={c.textMuted} mark="→" label="after the snapshot" />
            </Row>
            <StepControls s={s} note={`Time ${e.time}. ${e.text}`} />
            <T variant="small" testID="sn-balance">
              {`Balances now: ${names.map((x, p) => `${x} ${e.balance[p]}`).join(', ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Does it add up?</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sn-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">There is no common clock, so nobody can say “save now” to all. The marker does this job: whoever gets a first marker saves at once and passes it on.</T>
            <T variant="small">After saving, a process keeps noting what comes in on each channel until the marker of that channel arrives. That is the money on its way.</T>
            <T variant="small">The snapshot may show a state that never existed at any one moment. But it is consistent: it never holds a message that was received and not yet sent.</T>
            <T variant="caption" tone="faint">
              The channels must keep the order and lose nothing: a marker waits behind money that was sent earlier, however quick it is. At one moment arrivals come first, then sending, then the start of the snapshot. Crashes are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="snapshot" />
      </Stack>
    </Screen>
  );
}
