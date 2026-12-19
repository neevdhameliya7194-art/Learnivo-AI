import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtTcpWin, parseTcpWin, showTcpBytes, showTcpTime, solveTcpWin, type TcpWinResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Gigabit, 100 ms', mbps: '1000', rtt: '100', msl: '120' },
  { label: 'Office LAN', mbps: '100', rtt: '1', msl: '120' },
  { label: 'Satellite', mbps: '10', rtt: '600', msl: '120' },
  { label: '10 Gbps data centre', mbps: '10000', rtt: '0.5', msl: '120' },
  { label: 'Old 10 Mbps link', mbps: '10', rtt: '20', msl: '120' },
];

const f = fmtTcpWin;

/** Bars on one scale: the pipe (BDP), the plain window and the scaled window. */
function PipeBars({ r, width }: { r: TcpWinResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const L = 8;
  const full = w - L - 8;
  const top = Math.max(r.bdp, r.scaledWindow, 65535);
  const bars = [
    { label: `Pipe: rate × RTT = ${showTcpBytes(r.bdp)}`, v: r.bdp, col: c.accent },
    { label: `Plain window 65,535 bytes`, v: 65535, col: c.danger },
    { label: r.shift === null ? `Largest scaled window ${showTcpBytes(r.scaledWindow)}` : `Window with shift ${r.shift}: ${showTcpBytes(r.scaledWindow)}`, v: r.scaledWindow, col: c.success },
  ];
  return (
    <Svg width={w} height={bars.length * 46 + 4}>
      {bars.map((b, i) => (
        <G key={`b-${i}`}>
          <SvgText x={L} y={i * 46 + 13} fontSize={11} fill={c.text}>
            {b.label}
          </SvgText>
          <Rect x={L} y={i * 46 + 19} width={full} height={18} rx={4} fill={c.border} fillOpacity={0.35} />
          <Rect x={L} y={i * 46 + 19} width={Math.max(2, (b.v / top) * full)} height={18} rx={4} fill={b.col} fillOpacity={0.55} stroke={b.col} />
        </G>
      ))}
      <Line x1={L + (r.bdp / top) * full} y1={14} x2={L + (r.bdp / top) * full} y2={bars.length * 46 + 2} stroke={c.text} strokeDasharray="3 3" />
    </Svg>
  );
}

/** Wrap-around time against the maximum segment lifetime. */
function WrapBars({ r, width }: { r: TcpWinResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const L = 8;
  const full = w - L - 8;
  const top = Math.max(r.wrapS, r.input.mslS);
  const bars = [
    { label: `2³² bytes sent in ${showTcpTime(r.wrapS)}`, v: r.wrapS, col: r.wrapBeforeMsl ? c.danger : c.success },
    { label: `MSL ${showTcpTime(r.input.mslS)}`, v: r.input.mslS, col: c.secondary },
  ];
  return (
    <Svg width={w} height={bars.length * 46 + 4}>
      {bars.map((b, i) => (
        <G key={`w-${i}`}>
          <SvgText x={L} y={i * 46 + 13} fontSize={11} fill={c.text}>
            {b.label}
          </SvgText>
          <Rect x={L} y={i * 46 + 19} width={full} height={18} rx={4} fill={c.border} fillOpacity={0.35} />
          <Rect x={L} y={i * 46 + 19} width={Math.max(2, (b.v / top) * full)} height={18} rx={4} fill={b.col} fillOpacity={0.55} stroke={b.col} />
        </G>
      ))}
    </Svg>
  );
}

export default function TcpWinLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mbps, setMbps] = useState(e0.mbps);
  const [rtt, setRtt] = useState(e0.rtt);
  const [msl, setMsl] = useState(e0.msl);
  const [width, setWidth] = useState(320);
  const parsed = parseTcpWin(mbps, rtt, msl);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TcpWinResult>(() => solveTcpWin(parseTcpWin(e0.mbps, e0.rtt, e0.msl).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTcpWin(parsed.values));
  const r = last;
  const shown = Array.from({ length: Math.min(15, (r.shift ?? 14) + 3) }, (_, s) => s);
  const rtt2 = r.input.rttMs / 1000;

  return (
    <Screen title="Window scaling and sequence wrap-around" subtitle="Why fast, long links need TCP options: the 64 KB window cannot fill a big pipe, and 32-bit sequence numbers can wrap before old segments die out." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={mbps === x.mbps && rtt === x.rtt && msl === x.msl}
                  onPress={() => {
                    setMbps(x.mbps);
                    setRtt(x.rtt);
                    setMsl(x.msl);
                  }}
                  testID={`tw-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Link rate (Mbps)" value={mbps} onChangeText={setMbps} keyboardType="decimal-pad" testID="tw-mbps" />
            <Input label="Round-trip time (ms)" value={rtt} onChangeText={setRtt} keyboardType="decimal-pad" testID="tw-rtt" />
            <Input label="Maximum segment lifetime, MSL (s)" value={msl} onChangeText={setMsl} keyboardType="decimal-pad" testID="tw-msl" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="tw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l, i) => (
              <T key={l} variant="small" testID={`tw-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Filling the pipe</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The pipe holds ${showTcpBytes(r.bdp)}; the plain window is 65,535 bytes; the scaled window is ${showTcpBytes(r.scaledWindow)}.`}>
              <PipeBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▬" label="bytes in flight to keep the link busy" />
              <LegendItem color={c.danger} mark="▬" label="16-bit window" />
              <LegendItem color={c.success} mark="▬" label="scaled window" />
            </Row>
            <MonoTable
              label="Window and best throughput for each shift"
              header={['S', 'Window', 'Mbps']}
              rows={shown.map((s) => [String(s), showTcpBytes(65535 * 2 ** s), f(Math.min(r.input.mbps, (65535 * 2 ** s * 8) / rtt2 / 1e6))])}
              testID="tw-shifts"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Sequence numbers against segment lifetime</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Sequence numbers wrap in ${showTcpTime(r.wrapS)}; the MSL is ${showTcpTime(r.input.mslS)}.`}>
              <WrapBars r={r} width={width} />
            </View>
            <T variant="small" testID="tw-bits">
              {`${r.bitsNeeded} sequence-number bits would be needed for no repeat within one MSL; TCP has 32.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'BDP = rate × RTT    throughput ≤ window ÷ RTT\nwrap time = 2³² bytes ÷ rate'}
            </T>
            <T variant="small">{'The window field is 16 bits, so without options a sender has at most 65,535 bytes unacknowledged. The window scale option, agreed in the SYN segments, multiplies it by 2^S with S up to 14 (about 1 GB).'}</T>
            <T variant="small">{'If sequence numbers wrap within one MSL, an old duplicate could be taken for new data. TCP timestamps let the receiver reject such segments (PAWS: protection against wrapped sequence numbers).'}</T>
            <T variant="caption" tone="faint">
              {'Decimal units (1 Mbps = 10⁶ bit/s, 1 kB = 1000 bytes); the window also counts in bytes. Best case only: no loss, no congestion control limit, headers and receiver buffer ignored.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tcpwin" />
      </Stack>
    </Screen>
  );
}
