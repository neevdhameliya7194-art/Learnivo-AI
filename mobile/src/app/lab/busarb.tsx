import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseBusArb, solveBusArb, type BusArbResult, type BusPolicyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Device 1 hogs the chain', devices: '4', requests: '1 0 2; 4 0 2; 1 2 2; 1 4 2; 2 1 1' },
  { label: 'Everyone at once', devices: '4', requests: '4 0 3; 3 0 3; 2 0 3; 1 0 3' },
  { label: '8 devices, busy bus', devices: '8', requests: '8 0 2; 1 0 2; 2 1 2; 1 3 2; 2 5 2; 1 7 2; 8 1 1' },
];

const sig = (v: number) => String(Number(v.toPrecision(4)));

/** Two Gantt lanes, daisy chain above polling, one block per grant with the device number in it. */
function Timeline({ r, width }: { r: BusArbResult; width: number }) {
  const { c } = useTheme();
  const labelW = 58;
  const laneH = 30;
  const natural = Math.max(280, Math.min(width, 640));
  const span = Math.max(1, r.daisy.finish, r.polling.finish);
  const unit = (natural - labelW - 8) / span;
  const lanes: [string, BusPolicyResult][] = [
    ['Daisy', r.daisy],
    ['Polling', r.polling],
  ];
  const axisY = 8 + lanes.length * (laneH + 10);
  const step = span <= 12 ? 1 : span <= 30 ? 5 : 10;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step);
  const h = axisY + 22;
  return (
    <Svg width={natural} height={h} viewBox={`0 0 ${natural} ${h}`}>
      <G>
        {lanes.map(([name, lane], k) => {
          const y = 8 + k * (laneH + 10);
          return (
            <G key={name}>
              <SvgText x={0} y={y + 19} fontSize={11} fill={c.text} fontWeight="700">
                {name}
              </SvgText>
              {lane.grants.map((g) => {
                const color = g.device % 2 ? c.accent : c.secondary;
                const x = labelW + g.start * unit;
                const w = (g.end - g.start) * unit;
                return (
                  <G key={g.index}>
                    <Rect x={x} y={y} width={w} height={laneH} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1} rx={3} />
                    {w >= 14 ? (
                      <SvgText x={x + w / 2} y={y + 19} fontSize={10} fill={c.text} textAnchor="middle">
                        {`D${g.device}`}
                      </SvgText>
                    ) : null}
                  </G>
                );
              })}
            </G>
          );
        })}
        <Line x1={labelW} y1={axisY} x2={labelW + span * unit} y2={axisY} stroke={c.textMuted} strokeWidth={1} />
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={labelW + t * unit} y1={axisY} x2={labelW + t * unit} y2={axisY + 4} stroke={c.textMuted} strokeWidth={1} />
            <SvgText x={labelW + t * unit} y={axisY + 16} fontSize={9} fill={c.text} textAnchor="middle">
              {t}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

function GrantList({ name, lane }: { name: string; lane: BusPolicyResult }) {
  return (
    <T variant="small">
      {`${name}: ${lane.grants.map((g) => `D${g.device} ${g.start}–${g.end} (waited ${g.wait})`).join(', ')}. Mean wait ${sig(lane.meanWait)} cycles.`}
    </T>
  );
}

export default function BusArbLab() {
  const { c } = useTheme();
  const first = EXAMPLES[0]!;
  const [devices, setDevices] = useState(first.devices);
  const [requests, setRequests] = useState(first.requests);
  const [width, setWidth] = useState(320);
  const parsed = parseBusArb(devices, requests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BusArbResult>(() => solveBusArb(parseBusArb(first.devices, first.requests).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBusArb(parsed.values));
  const r = last;

  return (
    <Screen title="Bus arbitration: daisy chain and polling" subtitle="Devices ask for a shared bus. A daisy chain always favours the device nearest the arbiter; polling carries its count on from the last device served." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={devices === e.devices && requests === e.requests}
                  onPress={() => {
                    setDevices(e.devices);
                    setRequests(e.requests);
                  }}
                  testID={`ba-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Devices on the bus (2 to 16; device 1 is nearest the arbiter)" value={devices} onChangeText={setDevices} keyboardType="number-pad" testID="ba-devices" />
            <Input label="Requests: device, time, cycles; separated by semicolons" value={requests} onChangeText={setRequests} autoCapitalize="none" testID="ba-requests" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ba-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ba-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who holds the bus</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Daisy chain order ${r.daisy.grants.map((g) => g.device).join(', ')}; polling order ${r.polling.grants.map((g) => g.device).join(', ')}; the bus is free again at cycle ${r.daisy.finish}.`}
            >
              <Timeline r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Odd-numbered device" />
              <LegendItem color={c.secondary} mark="■" label="Even-numbered device" />
            </Row>
            <Stack gap={space.xs} testID="ba-grants">
              <GrantList name="Daisy chain" lane={r.daisy} />
              <GrantList name="Polling" lane={r.polling} />
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs} testID="ba-lines">
            <T variant="h3">Control lines</T>
            <T variant="small">{`Daisy chain: ${r.lines.daisy} (bus request, bus grant passed from device to device, bus busy), whatever the number of devices.`}</T>
            <T variant="small">{`Polling: ${r.lines.polling} (⌈log₂ ${r.input.devices}⌉ = ${r.lines.polling - 2} count lines, plus bus request and bus busy).`}</T>
            <T variant="small">{`Independent requests: ${r.lines.independent} (a request and a grant line for each of the ${r.input.devices} devices, plus bus busy). Fixed priority here gives the daisy chain's order, without the grant rippling down the chain.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Daisy chain: cheap and easy to extend, but priority is fixed by position, a far device can starve while near ones keep asking, and one failed device breaks the chain for everyone behind it.'}</T>
            <T variant="small">{'Polling: the controller counts through device addresses. Restarting the count after the last device served rotates priority and stops starvation; restarting from 1 each time would behave like the daisy chain.'}</T>
            <T variant="small">{'Independent requests: one request and grant pair per device makes arbitration fastest and lets the arbiter use any priority rule, at the cost of the most wires.'}</T>
            <T variant="caption" tone="faint">
              {'Arbitration and grant propagation are taken to need no time, a device keeps the bus for its whole request, and the polling count starts at device 1. Real buses add arbitration delay, bus parking and distributed (self-selecting) schemes.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="busarb" />
      </Stack>
    </Screen>
  );
}
