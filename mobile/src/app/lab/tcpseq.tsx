import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseTcpSeq, solveTcpSeq, type TcpSeqEvent, type TcpSeqResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: 92 and 100', client: '91', server: '299', sizes: '8 20', lost: '0' },
  { label: 'Lost segment, timeout', client: '1000', server: '5000', sizes: '100 200 300', lost: '2' },
  { label: 'Fast retransmit', client: '2000', server: '7000', sizes: '500 500 500 500 500', lost: '1' },
  { label: 'Numbers wrap to 0', client: '4294967290', server: '7', sizes: '10 10', lost: '0' },
];

const PHASE = { open: 'Opening (three-way handshake)', data: 'Data transfer', close: 'Closing' } as const;

/** Time runs downwards: one sloping arrow per segment between the client and server lines. */
function Ladder({ events, current, width }: { events: TcpSeqEvent[]; current: number; width: number }) {
  const { c } = useTheme();
  const left = 30;
  const right = width - 30;
  const top = 24;
  const rowH = 42;
  const height = top + events.length * rowH + 6;
  return (
    <Svg width={width} height={height}>
      <SvgText x={left} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        Client
      </SvgText>
      <SvgText x={right} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        Server
      </SvgText>
      <Rect x={0} y={top + current * rowH} width={width} height={rowH} rx={6} fill={c.accent} fillOpacity={0.12} />
      <Line x1={left} y1={top} x2={left} y2={height - 2} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={right} y1={top} x2={right} y2={height - 2} stroke={c.textMuted} strokeWidth={1.5} />
      {events.map((e, i) => {
        const y = top + i * rowH;
        const fromClient = e.from === 'client';
        const colour = e.lost ? c.danger : fromClient ? c.accent : c.secondary;
        const x1 = fromClient ? left : right;
        const full = fromClient ? right : left;
        const x2 = e.lost ? (left + right) / 2 : full;
        const y1 = y + 20;
        const y2 = e.lost ? y + 28 : y + 36;
        const dir = fromClient ? 1 : -1;
        return (
          <G key={i}>
            <SvgText x={width / 2} y={y + 14} fontSize={10.5} textAnchor="middle" fontWeight={i === current ? '700' : '400'} fill={c.text}>
              {`${e.flags}  ${e.label}`}
            </SvgText>
            <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={colour} strokeWidth={i === current ? 2.5 : 1.5} strokeDasharray={e.lost ? '5 4' : e.duplicate ? '2 3' : undefined} />
            {e.lost ? (
              <SvgText x={x2 + dir * 8} y={y2 + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.danger}>
                ✕
              </SvgText>
            ) : (
              <Polygon points={`${x2},${y2} ${x2 - dir * 9},${y2 - 6.5} ${x2 - dir * 7},${y2 + 2.5}`} fill={colour} />
            )}
          </G>
        );
      })}
    </Svg>
  );
}

export default function TcpSeqLab() {
  const { c } = useTheme();
  const [client, setClient] = useState(EXAMPLES[0]!.client);
  const [server, setServer] = useState(EXAMPLES[0]!.server);
  const [sizes, setSizes] = useState(EXAMPLES[0]!.sizes);
  const [lost, setLost] = useState(EXAMPLES[0]!.lost);
  const [width, setWidth] = useState(320);
  const parsed = parseTcpSeq(client, server, sizes, lost);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TcpSeqResult>(() => solveTcpSeq(parseTcpSeq(EXAMPLES[0]!.client, EXAMPLES[0]!.server, EXAMPLES[0]!.sizes, EXAMPLES[0]!.lost).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTcpSeq(parsed.values));
  const r = last;
  const s = useStepper(r.events.length, JSON.stringify(r.input));
  const e = r.events[s.index]!;
  const load = (x: (typeof EXAMPLES)[number]) => {
    setClient(x.client);
    setServer(x.server);
    setSizes(x.sizes);
    setLost(x.lost);
  };

  return (
    <Screen title="Sequence and ACK numbers in TCP" subtitle="Follow one connection from SYN to FIN: every seq counts bytes, every ACK names the next byte expected." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={client === x.client && server === x.server && sizes === x.sizes && lost === x.lost} onPress={() => load(x)} testID={`ts-example-${i}`} />
              ))}
            </Row>
            <Input label="Client’s first sequence number (ISN)" value={client} onChangeText={setClient} keyboardType="number-pad" testID="ts-client" />
            <Input label="Server’s first sequence number (ISN)" value={server} onChangeText={setServer} keyboardType="number-pad" testID="ts-server" />
            <Input label="Bytes in each data segment the client sends (1 to 6 segments)" value={sizes} onChangeText={setSizes} testID="ts-sizes" />
            <Input label="Segment lost on its first trip (0 for none)" value={lost} onChangeText={setLost} keyboardType="number-pad" testID="ts-lost" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ts-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ts-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Time-sequence diagram</T>
            <T variant="small" tone="muted" testID="ts-phase">
              {`${PHASE[e.phase]}: ${e.from === 'client' ? 'client to server' : 'server to client'}, ${e.flags}`}
            </T>
            <StepControls s={s} note={e.note} />
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Time-sequence diagram of ${r.events.length} segments, time running downwards. ${r.events.map((x, i) => `${i + 1}: ${x.from} sends ${x.flags} ${x.label}.`).join(' ')}`}
            >
              <Ladder events={r.events} current={s.index} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Client to server" />
              <LegendItem color={c.secondary} mark="←" label="Server to client" />
              <LegendItem color={c.danger} mark="✕" label="Lost on the way (dashed)" />
              <LegendItem color={c.secondary} mark="┄" label="Dotted: duplicate ACK" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every segment</T>
            <MonoTable
              label="Sequence and acknowledgement number of every segment"
              header={['#', 'From', 'Flags', 'seq', 'ack', 'len']}
              rows={r.events.map((x, i) => [String(i + 1), x.from === 'client' ? 'C' : 'S', `${x.flags}${x.lost ? ' ✕' : x.retransmit ? ' again' : x.duplicate ? ' dup' : ''}`, String(x.seq), x.ack === undefined ? '—' : String(x.ack), String(x.len)])}
              testID="ts-table"
            />
            {r.steps.map((line, i) => (
              <T key={i} variant="small" testID={`ts-step-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'seq of a segment = number of its first byte\nnext seq         = seq + bytes of data (SYN and FIN count as 1)\nack              = next byte expected = last byte in order + 1\nall numbers are taken modulo 2³²'}
            </T>
            <T variant="small">{'TCP numbers bytes, not segments. The handshake lets each side announce its own starting number and hear it acknowledged, which is why it takes three segments. An ACK is cumulative: ack = 1601 says “I have everything up to byte 1600”, however many segments that took.'}</T>
            <T variant="small">{'When a segment is lost, later segments are kept but cannot move the ACK forward, so the receiver repeats the same ACK. Three duplicates tell the sender to resend the missing segment at once (fast retransmit); with fewer, it has to wait for its timer. One retransmission can then be answered by an ACK that jumps over everything already buffered.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: only the client sends data (so the server’s seq stays put), every segment is acknowledged at once (no delayed ACKs), at most one segment is lost and only once, the receiver keeps out-of-order data, and ACKs are never lost. Window sizes, SACK blocks, congestion control and the timer value are not modelled; see the congestion control and timeout labs for those.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tcpseq" />
      </Stack>
    </Screen>
  );
}
