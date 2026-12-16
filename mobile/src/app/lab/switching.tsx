import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSwitching, showSwitching, solveSwitching, type SwitchingResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { message: string; rate: string; links: string; prop: string; payload: string; header: string; setup: string };

const EXAMPLES: (Fields & { label: string })[] = [
  { label: 'Three hops', message: '10', rate: '1', links: '3', prop: '1', payload: '1000', header: '40', setup: '50' },
  { label: 'One link', message: '10', rate: '1', links: '1', prop: '1', payload: '1000', header: '40', setup: '50' },
  { label: 'Short last packet', message: '2.5', rate: '2', links: '4', prop: '2', payload: '1000', header: '20', setup: '5' },
  { label: 'Ethernet-size packets', message: '100', rate: '10', links: '5', prop: '0.5', payload: '1460', header: '40', setup: '100' },
];

const FIELDS: { key: keyof Fields; label: string }[] = [
  { key: 'message', label: 'Message (kB)' },
  { key: 'rate', label: 'Link rate (Mbps)' },
  { key: 'links', label: 'Links (1 to 8)' },
  { key: 'prop', label: 'Propagation per link (ms)' },
  { key: 'payload', label: 'Payload per packet (bytes)' },
  { key: 'header', label: 'Header (bytes)' },
  { key: 'setup', label: 'Circuit setup (ms)' },
];

const solveFields = (f: Fields) => parseSwitching(f.message, f.rate, f.links, f.prop, f.payload, f.header, f.setup);

/** The three total times as bars on one scale. */
function Totals({ r, width }: { r: SwitchingResult; width: number }) {
  const { c } = useTheme();
  const rows = [
    { key: 'circuit', label: 'Circuit', t: r.circuit, color: c.secondary },
    { key: 'message', label: 'Message', t: r.message, color: c.warning },
    { key: 'packet', label: 'Packet', t: r.packet, color: c.accent },
  ] as const;
  const max = Math.max(...rows.map((x) => x.t)) || 1;
  const left = 64;
  const right = 70;
  return (
    <Svg width={width} height={rows.length * 34 + 4}>
      <G>
        {rows.map((x, i) => {
          const w = Math.max(2, ((width - left - right) * x.t) / max);
          return (
            <G key={x.key}>
              <SvgText x={0} y={i * 34 + 20} fontSize={12} fill={c.text} fontWeight={r.best === x.key ? 'bold' : 'normal'}>
                {x.label}
              </SvgText>
              <Rect x={left} y={i * 34 + 6} width={w} height={20} rx={4} fill={x.color} fillOpacity={0.35} stroke={x.color} strokeWidth={r.best === x.key ? 2.5 : 1} />
              <SvgText x={left + w + 6} y={i * 34 + 20} fontSize={12} fill={c.text}>
                {`${showSwitching(x.t)} ms`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** Packet switching as a pipeline: one row per link, one block per packet transmission. */
function Pipeline({ r, width }: { r: SwitchingResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.links;
  const rowH = 26;
  const left = 46;
  const top = 6;
  const height = top + n * rowH + 26;
  const end = r.packet || 1;
  const px = (t: number) => left + (t / end) * (width - left - 8);
  return (
    <Svg width={width} height={height}>
      <G>
        {Array.from({ length: n }, (_, j) => (
          <G key={j}>
            <SvgText x={0} y={top + j * rowH + 17} fontSize={11} fill={c.text}>
              {`Link ${j + 1}`}
            </SvgText>
            <Line x1={left} y1={top + (j + 1) * rowH} x2={width - 8} y2={top + (j + 1) * rowH} stroke={c.text} strokeOpacity={0.15} />
          </G>
        ))}
        {r.slots.map((s) => {
          const x = px(s.start);
          const w = Math.max(1, px(s.end) - x);
          return (
            <G key={`${s.packet}-${s.link}`}>
              <Rect x={x} y={top + (s.link - 1) * rowH + 4} width={w} height={rowH - 8} fill={c.accent} fillOpacity={s.packet % 2 ? 0.45 : 0.2} stroke={c.accent} strokeWidth={0.75} />
              {w >= 14 ? (
                <SvgText x={x + w / 2} y={top + (s.link - 1) * rowH + 17} fontSize={9} fill={c.text} textAnchor="middle">
                  {String(s.packet)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <SvgText x={left} y={height - 6} fontSize={10} fill={c.text}>
          0 ms
        </SvgText>
        <SvgText x={width - 8} y={height - 6} fontSize={10} fill={c.text} textAnchor="end">
          {`${showSwitching(r.packet)} ms (last bit arrives)`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function SwitchingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0);
  const [width, setWidth] = useState(320);
  const parsed = solveFields(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SwitchingResult>(() => solveSwitching(solveFields(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSwitching(parsed.values));
  const r = last;

  return (
    <Screen title="Switching: circuit, message and packet" subtitle="How long one message takes across several links: a reserved circuit, store-and-forward of the whole message, or packets pipelined link by link." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={FIELDS.every(({ key }) => f[key] === e[key])} onPress={() => setF(e)} testID={`ps-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map(({ key, label }) => (
                <View key={key} style={{ flexBasis: '46%', flexGrow: 1 }}>
                  <Input label={label} value={f[key]} onChangeText={(v) => setF((old) => ({ ...old, [key]: v }))} keyboardType="numbers-and-punctuation" testID={`ps-${key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ps-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ps-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Total times: circuit ${showSwitching(r.circuit)} ms, message ${showSwitching(r.message)} ms, packet ${showSwitching(r.packet)} ms.`}
            >
              <Totals r={r} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The packet pipeline</T>
            <T variant="small" tone="muted" testID="ps-packets">
              {`${r.packets} packet${r.packets === 1 ? '' : 's'} on ${r.input.links} link${r.input.links === 1 ? '' : 's'}: ${r.input.links === 1 ? 'with one link there is nothing to overlap, so the headers only add time.' : r.packets === 1 ? 'one packet cannot overlap with anything, so this is message switching.' : 'while link 2 forwards packet 1, link 1 already sends packet 2.'}`}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Packet switching timeline: ${r.packets} packets cross ${r.input.links} links one after another, overlapping on different links. The last bit arrives at ${showSwitching(r.packet)} ms.`}>
              <Pipeline r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="A packet being sent on a link (numbered)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID={`ps-line-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Circuit: pay the setup once, then the bits stream through every switch: setup + L/R + n·d.'}</T>
            <T variant="small">{'Message: every switch stores the whole message before forwarding it, so the transmission time is paid n times: n·(L + h)/R + n·d.'}</T>
            <T variant="small">{'Packet: links work in parallel on different packets, so only one packet time is paid per extra hop: (k + n − 1)·tₚ + n·d. Smaller packets pipeline better but add more headers.'}</T>
            <T variant="caption" tone="faint">
              {'Every link has the same rate, and queueing, processing, acknowledgements and the circuit teardown are ignored. Real networks add these delays and share links with other traffic.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="switching" />
      </Stack>
    </Screen>
  );
}
