import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { CLOCK_MODES, clockSpan, clockTime, parseClockSync, showClock, solveClockSync, type ClockMode, type ClockSyncResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const START = { mode: 'cristian' as ClockMode, sent: '1000', server: '5000', received: '1020', minDelay: '', t1: '100', t2: '165', t3: '170', t4: '125', clocks: 'A 3:00\nB 3:25\nC 2:50', limit: '60' };
const EXAMPLES: { label: string; set: Partial<typeof START> }[] = [
  { label: 'Ask a server', set: {} },
  { label: 'Known shortest delay', set: { received: '1040', minDelay: '15' } },
  { label: 'NTP time stamps', set: { mode: 'ntp' } },
  { label: 'Agree on an average', set: { mode: 'berkeley' } },
  { label: 'One clock is broken', set: { mode: 'berkeley', clocks: 'A 3:00\nB 3:25\nC 2:50\nD 9:00' } },
];

/** Two time lines, the request going right and the reply coming back. */
function Messages({ r, width }: { r: ClockSyncResult; width: number }) {
  const { c } = useTheme();
  const [xc, xs] = [92, width - 92];
  const [y1, y2, y3, y4] = r.input.mode === 'ntp' ? [44, 92, 128, 176] : [44, 110, 110, 176];
  const f = r.input;
  const labels = f.mode === 'ntp' ? [`T1 = ${showClock(f.t1)}`, `T2 = ${showClock(f.t2)}`, `T3 = ${showClock(f.t3)}`, `T4 = ${showClock(f.t4)}`] : f.mode === 'cristian' ? [`${showClock(f.sent)} ms`, `${showClock(f.server)} ms`, '', `${showClock(f.received)} ms`] : [];
  const head = (x: number, y: number, dir: 1 | -1, slope: number) => `${x},${y} ${x - dir * 11},${y - slope * 11 - 5} ${x - dir * 11},${y - slope * 11 + 5}`;
  const slope = (y2 - y1) / (xs - xc);
  return (
    <Svg width={width} height={214}>
      {[xc, xs].map((x, i) => (
        <G key={x}>
          <Line x1={x} y1={26} x2={x} y2={196} stroke={c.textMuted} strokeWidth={2} />
          <SvgText x={x} y={16} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {i ? 'Server' : 'Client'}
          </SvgText>
        </G>
      ))}
      <Rect x={xs - 4} y={y2} width={8} height={Math.max(3, y3 - y2)} fill={c.warning} />
      <Line x1={xc} y1={y1} x2={xs - 6} y2={y2 - slope * 6} stroke={c.accent} strokeWidth={2.4} />
      <Polygon points={head(xs - 5, y2 - slope * 5, 1, slope)} fill={c.accent} />
      <Line x1={xs} y1={y3} x2={xc + 6} y2={y4 - slope * 6} stroke={c.secondary} strokeWidth={2.4} />
      <Polygon points={head(xc + 5, y4 - slope * 5, -1, slope)} fill={c.secondary} />
      {[
        [xc - 8, y1, 'end'],
        [xs + 10, y2, 'start'],
        [xs + 10, y3, 'start'],
        [xc - 8, y4, 'end'],
      ].map(([x, y, anchor], i) =>
        labels[i] ? (
          <SvgText key={i} x={x as number} y={(y as number) + 4} fontSize={12} fontWeight="700" textAnchor={anchor as 'end' | 'start'} fill={c.text}>
            {labels[i]}
          </SvgText>
        ) : null,
      )}
      <SvgText x={width / 2} y={210} fontSize={12} textAnchor="middle" fill={c.text}>
        {`time runs down; network delay ${showClock(r.delay ?? 0)} ms in all`}
      </SvgText>
    </Svg>
  );
}

/** Every clock on one time line, with arrows to the agreed time. */
function Average({ r, width }: { r: ClockSyncResult; width: number }) {
  const { c } = useTheme();
  const times = r.adjust.map((d) => d.time);
  const [lo, hi] = [Math.min(...times), Math.max(...times)];
  const span = hi - lo || 1;
  const X = (t: number) => 92 + ((t - lo) / span) * (width - 92 - 16);
  const avg = X(r.average ?? 0);
  const row = 34;
  const h = 34 + r.adjust.length * row + 8;
  return (
    <Svg width={width} height={h}>
      <Line x1={avg} y1={22} x2={avg} y2={h - 4} stroke={c.accent} strokeWidth={2.4} strokeDasharray="6 4" />
      <SvgText x={Math.max(60, Math.min(avg, width - 50))} y={14} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`agreed ${clockTime(r.average ?? 0)}`}
      </SvgText>
      {r.adjust.map((d, i) => {
        const y = 42 + i * row;
        const x = X(d.time);
        const dir = avg > x ? 1 : -1;
        const col = d.used ? c.secondary : c.danger;
        return (
          <G key={d.name}>
            <SvgText x={2} y={y + 5} fontSize={13} fontWeight="700" fill={c.text}>
              {d.name}
            </SvgText>
            <Line x1={80} y1={y} x2={width - 6} y2={y} stroke={c.border} strokeWidth={1} />
            {Math.abs(avg - x) > 20 ? (
              <G>
                <Line x1={x} y1={y} x2={avg - dir * 10} y2={y} stroke={col} strokeWidth={2.4} />
                <Polygon points={`${avg - dir * 2},${y} ${avg - dir * 12},${y - 5} ${avg - dir * 12},${y + 5}`} fill={col} />
              </G>
            ) : null}
            <Circle cx={x} cy={y} r={6} fill={col} />
            <SvgText x={72} y={y + 5} fontSize={13} textAnchor="end" fill={c.text}>
              {clockTime(d.time)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ClockSyncLab() {
  const { c } = useTheme();
  const [f, setF] = useState(START);
  const [width, setWidth] = useState(320);
  const parsed = parseClockSync(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ClockSyncResult>(() => solveClockSync(parseClockSync(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveClockSync(parsed.values));
  const r = last;
  const berkeley = r.input.mode === 'berkeley';
  const field = (key: 'sent' | 'server' | 'received' | 'minDelay' | 't1' | 't2' | 't3' | 't4', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`cs-${key}`} />
    </View>
  );

  return (
    <Screen title="Clock synchronisation" subtitle="A message takes time to arrive. How can computers still agree on what time it is?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify({ ...START, ...x.set }) === JSON.stringify(f)} onPress={() => setF({ ...START, ...x.set })} testID={`cs-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {CLOCK_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={f.mode === m.id} onPress={() => setF({ ...f, mode: m.id })} testID={`cs-mode-${m.id}`} />
              ))}
            </Row>
            {f.mode === 'cristian' ? (
              <>
                <Row gap={space.sm}>
                  {field('sent', 'Request sent (ms)')}
                  {field('received', 'Reply arrives (ms)')}
                </Row>
                <Row gap={space.sm}>
                  {field('server', 'Server’s time (ms)')}
                  {field('minDelay', 'Shortest delay (ms)')}
                </Row>
                <T variant="caption" tone="faint">
                  Sent and arrives are read on the client’s clock. The shortest one-way delay is optional.
                </T>
              </>
            ) : f.mode === 'ntp' ? (
              <>
                <Row gap={space.sm}>
                  {field('t1', 'T1, sent (ms)')}
                  {field('t2', 'T2, arrives (ms)')}
                </Row>
                <Row gap={space.sm}>
                  {field('t3', 'T3, reply sent (ms)')}
                  {field('t4', 'T4, arrives (ms)')}
                </Row>
                <T variant="caption" tone="faint">
                  T1 and T4 are read on the client’s clock, T2 and T3 on the server’s.
                </T>
              </>
            ) : (
              <>
                <Input label="Clocks, one on each line, the coordinator first" value={f.clocks} onChangeText={(clocks) => setF({ ...f, clocks })} multiline numberOfLines={4} autoCorrect={false} testID="cs-clocks" />
                <Input label="Ignore a clock further away than (minutes)" value={f.limit} onChangeText={(limit) => setF({ ...f, limit })} keyboardType="number-pad" testID="cs-limit" />
              </>
            )}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                berkeley
                  ? `Clocks on a time line, moving to ${clockTime(r.average ?? 0)}: ${r.adjust.map((d) => `${d.name} shows ${clockTime(d.time)}${d.used ? '' : ', left out of the average'}, moves ${clockSpan(d.change)} ${d.change < 0 ? 'back' : 'forward'}`).join('; ')}.`
                  : `The client sends a request to the server and gets a reply. The messages spend ${showClock(r.delay ?? 0)} ms on the network in all.`
              }
            >
              {berkeley ? <Average r={r} width={width} /> : <Messages r={r} width={width} />}
            </View>
            {berkeley ? (
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="┆" label="agreed time" />
                <LegendItem color={c.secondary} mark="●" label="in the average" />
                {r.adjust.some((d) => !d.used) ? <LegendItem color={c.danger} mark="●" label="left out, but corrected" /> : null}
              </Row>
            ) : (
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="→" label="request" />
                <LegendItem color={c.secondary} mark="←" label="reply" />
                <LegendItem color={c.warning} mark="▮" label="at the server" />
              </Row>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cs-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Cristian: server time + RTT/2\nNTP: θ = ((T2 − T1) + (T3 − T4))/2\n     δ = (T4 − T1) − (T3 − T2)'}
            </T>
            <T variant="small">Both guess that the two directions take equally long. No exchange of messages can tell a slow request from a slow reply, so half the delay always stays as possible error. A shorter round trip gives a better answer.</T>
            <T variant="small">Berkeley needs no correct clock: the group agrees with itself, which may still be wrong against real time. A clock that is ahead is slowed down rather than set back, because time that jumps back confuses programs such as make.</T>
            <T variant="caption" tone="faint">
              The clocks are assumed not to drift during one exchange. In the Berkeley part the answers are taken as already corrected for message delay. Real NTP repeats the exchange, keeps the samples with the least delay and compares several servers. When only the order of events matters, logical clocks are enough.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="clocksync" />
      </Stack>
    </Screen>
  );
}
