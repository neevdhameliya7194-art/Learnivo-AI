import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parsePeerDist, peerDistTimes, peerTime, solvePeerDist, type PeerDistResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Course video', file: '1', server: '100', peers: '100', down: '50', up: '10', share: '100' },
  { label: 'Only 1 in 5 shares', file: '1', server: '100', peers: '100', down: '50', up: '10', share: '20' },
  { label: 'Slow downloads', file: '1', server: '100', peers: '20', down: '4', up: '10', share: '100' },
  { label: 'Weak server', file: '4', server: '8', peers: '500', down: '100', up: '20', share: '100' },
];

/** Time against the number of computers, for both ways, with the chosen number marked. */
function Curves({ r, width }: { r: PeerDistResult; width: number }) {
  const { c } = useTheme();
  const { peers, sharers } = r.input;
  const [left, top, h] = [14, 24, 170];
  const most = Math.max(10, peers * 2);
  const w = width - left - 14;
  const at = (n: number) => peerDistTimes({ ...r.input, peers: n, sharers: (n * sharers) / peers });
  const high = at(most).clientServer * 1.05;
  const X = (n: number) => left + (n / most) * w;
  const Y = (t: number) => top + h * (1 - t / high);
  const ns = Array.from({ length: 61 }, (_, i) => 1 + ((most - 1) * i) / 60);
  const path = (key: 'clientServer' | 'p2p') => ns.map((n, i) => `${i ? 'L' : 'M'}${X(n).toFixed(1)},${Y(at(n)[key]).toFixed(1)}`).join('');
  const right = X(peers) > left + w * 0.6;
  const close = Math.abs(Y(r.p2p) - Y(r.clientServer)) < 18;
  return (
    <Svg width={width} height={top + h + 38}>
      <Line x1={left} y1={top + h} x2={width - 8} y2={top + h} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={left} y1={top} x2={left} y2={top + h} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={X(peers)} y1={top} x2={X(peers)} y2={top + h} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 4" />
      <Path d={path('clientServer')} stroke={c.warning} strokeWidth={3} fill="none" />
      <Path d={path('p2p')} stroke={c.accent} strokeWidth={3} strokeDasharray="9 4" fill="none" />
      <Circle cx={X(peers)} cy={Y(r.clientServer)} r={5} fill={c.warning} />
      <Circle cx={X(peers)} cy={Y(r.p2p)} r={5} fill={c.accent} />
      <G>
        <SvgText x={X(peers) + (right ? -9 : 9)} y={Y(r.clientServer) + (close ? -12 : 16)} fontSize={12} fontWeight="700" textAnchor={right ? 'end' : 'start'} fill={c.text}>
          {peerTime(r.clientServer)}
        </SvgText>
        {close ? null : (
          <SvgText x={X(peers) + (right ? -9 : 9)} y={Y(r.p2p) - 9} fontSize={12} fontWeight="700" textAnchor={right ? 'end' : 'start'} fill={c.text}>
            {peerTime(r.p2p)}
          </SvgText>
        )}
      </G>
      <SvgText x={left} y={14} fontSize={11} fill={c.text}>
        time until everyone has the file
      </SvgText>
      <SvgText x={X(peers)} y={top + h + 16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {peers}
      </SvgText>
      <SvgText x={width - 8} y={top + h + 32} fontSize={11} textAnchor="end" fill={c.text}>
        {`computers, up to ${most}`}
      </SvgText>
    </Svg>
  );
}

export default function PeerDistLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePeerDist(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PeerDistResult>(() => solvePeerDist(parsePeerDist(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePeerDist(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`pd-${key}`} />
    </View>
  );

  return (
    <Screen title="Peer-to-peer file sharing" subtitle="Why a crowd that shares gets a big file sooner than a crowd that only downloads." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`pd-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('file', 'File (GB)')}
              {field('peers', 'Computers')}
            </Row>
            <Row gap={space.sm}>
              {field('server', 'Server up (Mbit/s)')}
              {field('down', 'Slowest down')}
            </Row>
            <Row gap={space.sm}>
              {field('up', 'Each one up')}
              {field('share', 'Who uploads (%)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Time against the number of computers. For ${r.input.peers} computers the server alone needs ${peerTime(r.clientServer)} and sharing needs ${peerTime(r.p2p)}. The first line keeps rising; the second one flattens when computers share.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="—" label="server alone" />
              <LegendItem color={c.accent} mark="- -" label="peer-to-peer" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pd-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'server: max( N·F/us , F/d )\np2p:    max( F/us , F/d , N·F/(us + Σu) )'}
            </T>
            <T variant="small">Every new computer brings work: one more copy. With sharing it also brings upload rate, so the time levels off near F ÷ u instead of growing with N.</T>
            <T variant="small">Computers that only take add work and no upload rate. That is why BitTorrent sends pieces first to those that send pieces back (tit-for-tat).</T>
            <T variant="caption" tone="faint">
              These are the shortest possible times, for a file cut into very small pieces that are passed on at once. Real sharing is slower: pieces must be found, computers leave, and home connections differ. Only access links limit the rate here, not the network in between.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="peerdist" />
      </Stack>
    </Screen>
  );
}
