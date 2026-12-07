import { useState } from 'react';
import { View } from 'react-native';
import { analyseArq, analyseLink, ARQ_INFO, checkWindow, fmtRate, fmtTime, parseQuantity, type Arq, type LinkInput } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Long link, 1 Mbps', size: '1000 bits', rate: '1 Mbps', distance: '2000 km', speed: '2e8 m/s', arq: 'saw' as Arq, window: '7' },
  { label: 'Satellite, 50 kbps', size: '1000 bits', rate: '50 kbps', distance: '36000 km', speed: '3e8 m/s', arq: 'gbn' as Arq, window: '7' },
  { label: 'Ethernet, 10 Mbps', size: '512 bits', rate: '10 Mbps', distance: '2.5 km', speed: '2e8 m/s', arq: 'saw' as Arq, window: '7' },
  { label: 'Selective Repeat', size: '125 bytes', rate: '1 Mbps', distance: '1000 km', speed: '2e8 m/s', arq: 'sr' as Arq, window: '8' },
];
const START = EXAMPLES[0]!;
const ARQS: Arq[] = ['saw', 'gbn', 'sr'];
const sig = (v: number) => String(Number(v.toPrecision(4)));

interface Answer extends LinkInput {
  arq: Arq;
  window: number;
}

export default function NetflowLab() {
  const [size, setSize] = useState(START.size);
  const [rate, setRate] = useState(START.rate);
  const [distance, setDistance] = useState(START.distance);
  const [speed, setSpeed] = useState(START.speed);
  const [arq, setArq] = useState<Arq>(START.arq);
  const [windowText, setWindowText] = useState(START.window);

  const q = { size: parseQuantity(size, 'size'), rate: parseQuantity(rate, 'rate'), distance: parseQuantity(distance, 'distance'), speed: parseQuantity(speed, 'speed') };
  const win = /^\d+$/.test(windowText.trim()) ? Number(windowText.trim()) : NaN;
  const winError = arq === 'saw' ? null : checkWindow(win);
  const valid = q.size.value && q.rate.value && q.distance.value && q.speed.value && !winError;
  // The last valid answer stays on screen while a mistake is being corrected.
  const [a, setA] = useState<Answer>({ bits: 1000, rate: 1e6, distance: 2e6, speed: 2e8, arq: 'saw', window: 7 });
  if (valid) {
    const next: Answer = { bits: q.size.value!, rate: q.rate.value!, distance: q.distance.value!, speed: q.speed.value!, arq, window: arq === 'saw' ? a.window : win };
    if ((Object.keys(next) as (keyof Answer)[]).some((k) => next[k] !== a[k])) setA(next);
  }
  const link = analyseLink(a);
  const r = analyseArq(link, a.rate, a.arq, a.window);

  return (
    <Screen title="Link delays and sliding window" subtitle="Transmission and propagation time, and how much of the link each ARQ protocol really uses." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={size === e.size && rate === e.rate && distance === e.distance && speed === e.speed && arq === e.arq}
                  onPress={() => {
                    setSize(e.size);
                    setRate(e.rate);
                    setDistance(e.distance);
                    setSpeed(e.speed);
                    setArq(e.arq);
                    setWindowText(e.window);
                  }}
                  testID={`net-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Frame size" value={size} onChangeText={setSize} autoCorrect={false} autoCapitalize="none" error={q.size.error} testID="net-size" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Bit rate" value={rate} onChangeText={setRate} autoCorrect={false} autoCapitalize="none" error={q.rate.error} testID="net-rate" />
              </View>
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Distance" value={distance} onChangeText={setDistance} autoCorrect={false} autoCapitalize="none" error={q.distance.error} testID="net-distance" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Signal speed" value={speed} onChangeText={setSpeed} autoCorrect={false} autoCapitalize="none" error={q.speed.error} testID="net-speed" />
              </View>
            </Row>
            <T variant="smallStrong">Protocol</T>
            <Row wrap gap={space.xs}>
              {ARQS.map((x) => (
                <Chip key={x} label={ARQ_INFO[x].name} selected={arq === x} onPress={() => setArq(x)} testID={`net-arq-${x}`} />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {ARQ_INFO[arq].rule}
            </T>
            {arq !== 'saw' ? <Input label="Sender window size N" value={windowText} onChangeText={setWindowText} keyboardType="number-pad" error={winError} testID="net-window" /> : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="net-efficiency" accessibilityLiveRegion="polite">
                {ARQ_INFO[r.protocol].name}: {sig(r.efficiency * 100)}% efficient
              </T>
              <Badge label={`a = ${sig(link.a)}`} />
            </Row>
            <T variant="bodyStrong" testID="net-times">
              Tt = {fmtTime(link.tt)}, Tp = {fmtTime(link.tp)}, throughput = {fmtRate(r.throughput)}
            </T>
            {[...link.steps, ...r.steps].map((s, i) => (
              <T key={i} variant="small" testID="net-step">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Also from the same numbers</T>
            <T variant="small" testID="net-full-window">
              Window that keeps the sender busy all the time: ⌈1 + 2a⌉ = {link.fullWindow} frame{link.fullWindow === 1 ? '' : 's'}. A larger window gains nothing on this link.
            </T>
            <T variant="small" testID="net-min-frame">
              CSMA/CD minimum frame on this link: 2 × Tp × bit rate = {sig(link.minFrameBits)} bits ({sig(link.minFrameBits / 8)} bytes). A shorter frame could finish before its collision is heard.
            </T>
            <T variant="small" testID="net-rtt">
              Round-trip propagation time: 2 × Tp = {fmtTime(2 * link.tp)}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What this assumes</T>
            <T variant="small">No frames are lost, acknowledgements are too short to matter, and stations take no time to process a frame. Exam questions use these unless they say otherwise.</T>
            <T variant="caption" tone="faint">
              If the question gives an error probability p, multiply the stop-and-wait and Selective Repeat efficiency by (1 − p). Sizes: 1 byte = 8 bits; kb and Mb here mean 1000 and 1 000 000 bits.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="saw" />
      </Stack>
    </Screen>
  );
}
