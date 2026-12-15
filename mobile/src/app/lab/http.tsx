import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseHttpTime, showHttpMs, solveHttpTime, type HttpResult, type HttpSegmentKind } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  rtt: string;
  objects: string;
  trans: string;
  parallel: string;
  dns: string;
}

const EXAMPLES: Example[] = [
  { label: 'Ten small images', rtt: '100', objects: '10', trans: '0', parallel: '5', dns: '0' },
  { label: 'With DNS lookups', rtt: '20', objects: '8', trans: '0', parallel: '5', dns: '60' },
  { label: 'Slow link', rtt: '50', objects: '4', trans: '10', parallel: '2', dns: '0' },
  { label: 'Only the HTML file', rtt: '100', objects: '0', trans: '0', parallel: '5', dns: '0' },
];

/** One time line per method: DNS, handshakes, requests and transmissions drawn to the same scale. */
function Timelines({ r, width }: { r: HttpResult; width: number }) {
  const { c } = useTheme();
  const color: Record<HttpSegmentKind, string> = { dns: c.warning, tcp: c.secondary, req: c.accent, tx: c.danger };
  const w = Math.max(260, Math.min(width, 600));
  const L = 6;
  const R = 6;
  const rowH = 44;
  const h = r.methods.length * rowH + 22;
  const max = Math.max(...r.methods.map((m) => m.total));
  const X = (ms: number) => L + (ms / max) * (w - L - R);
  return (
    <Svg width={w} height={h}>
      <G>
        {r.methods.map((m, i) => {
          const y = i * rowH;
          let at = 0;
          return (
            <G key={m.id}>
              <SvgText x={L} y={y + 14} fontSize={11} fontWeight={m.total === r.fastest.total ? 'bold' : 'normal'} fill={c.text}>
                {`${m.name}: ${showHttpMs(m.total)}`}
              </SvgText>
              {m.segments.map((s, j) => {
                const x0 = X(at);
                at += s.ms;
                return <Rect key={j} x={x0} y={y + 20} width={Math.max(1, X(at) - x0)} height={16} fill={color[s.kind]} fillOpacity={0.35} stroke={color[s.kind]} strokeWidth={1} />;
              })}
            </G>
          );
        })}
        <Line x1={L} y1={h - 18} x2={w - R} y2={h - 18} stroke={c.textFaint} strokeWidth={1} />
        <SvgText x={L} y={h - 4} fontSize={10} fill={c.text}>
          0
        </SvgText>
        <SvgText x={w - R} y={h - 4} fontSize={10} fill={c.text} textAnchor="end">
          {showHttpMs(max)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function HttpTimeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [rtt, setRtt] = useState(e0.rtt);
  const [objects, setObjects] = useState(e0.objects);
  const [trans, setTrans] = useState(e0.trans);
  const [parallel, setParallel] = useState(e0.parallel);
  const [dns, setDns] = useState(e0.dns);
  const [width, setWidth] = useState(320);
  const parsed = parseHttpTime(rtt, objects, trans, parallel, dns);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HttpResult>(() => solveHttpTime(parseHttpTime(e0.rtt, e0.objects, e0.trans, e0.parallel, e0.dns).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHttpTime(parsed.values));
  const r = last;
  const hasDns = r.input.dns > 0;
  const hasTx = r.input.trans > 0;

  return (
    <Screen title="HTTP response time" subtitle="How long a page with embedded objects takes over non-persistent HTTP, parallel connections, and persistent HTTP with and without pipelining." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={rtt === e.rtt && objects === e.objects && trans === e.trans && parallel === e.parallel && dns === e.dns}
                  onPress={() => {
                    setRtt(e.rtt);
                    setObjects(e.objects);
                    setTrans(e.trans);
                    setParallel(e.parallel);
                    setDns(e.dns);
                  }}
                  testID={`ht-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ width: 150 }}>
                <Input label="RTT (ms)" value={rtt} onChangeText={setRtt} keyboardType="decimal-pad" testID="ht-rtt" />
              </View>
              <View style={{ width: 150 }}>
                <Input label="Embedded objects" value={objects} onChangeText={setObjects} keyboardType="number-pad" testID="ht-objects" />
              </View>
              <View style={{ width: 150 }}>
                <Input label="Send one object (ms)" value={trans} onChangeText={setTrans} keyboardType="decimal-pad" testID="ht-trans" />
              </View>
              <View style={{ width: 150 }}>
                <Input label="Parallel connections" value={parallel} onChangeText={setParallel} keyboardType="number-pad" testID="ht-parallel" />
              </View>
              <View style={{ width: 150 }}>
                <Input label="DNS time (ms)" value={dns} onChangeText={setDns} keyboardType="decimal-pad" testID="ht-dns" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ht-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ht-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ht-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Time lines</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Time to load the page: ${r.methods.map((m) => `${m.name} ${showHttpMs(m.total)}`).join(', ')}.`}
            >
              <Timelines r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {hasDns ? <LegendItem color={c.warning} mark="■" label="DNS lookup" /> : null}
              <LegendItem color={c.secondary} mark="■" label="TCP handshake (1 RTT)" />
              <LegendItem color={c.accent} mark="■" label="Request and first byte (1 RTT)" />
              {hasTx ? <LegendItem color={c.danger} mark="■" label="Sending objects" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Non-persistent HTTP opens a new TCP connection for every object: 2 RTT each (handshake, then request and reply) plus the time to send it.'}</T>
            <T variant="small">{'Parallel connections fetch up to k objects at once, so the objects need ⌈n ÷ k⌉ rounds of 2 RTT after the base file.'}</T>
            <T variant="small">{'Persistent HTTP keeps one connection open: without pipelining each object still waits 1 RTT for its request; with pipelining all the requests go out together and cost a single RTT.'}</T>
            <T variant="caption" tone="faint">
              {'A simple model: all objects are on one server, a request goes out as soon as the base file arrives, objects sent at the same time share the link, and slow start, server time, queuing and caching are ignored. Real browsers mix parallel and persistent connections.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="http" />
      </Stack>
    </Screen>
  );
}
