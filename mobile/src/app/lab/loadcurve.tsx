import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseLoadCurve, solveLoadCurve, type LoadBlock, type LoadCurveResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Small station, five blocks', blocks: '6x20, 4x50, 6x80, 4x100, 4x40', connected: '150', capacity: '125' },
  { label: 'Three shifts', blocks: '8x200, 8x500, 8x350', connected: '800', capacity: '600' },
  { label: 'Flat load all day', blocks: '24x60', connected: '60', capacity: '60' },
  { label: 'Evening peak only', blocks: '18x0, 6x90', connected: '120', capacity: '100' },
];

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');

/** Blocks drawn left to right as bars of their own width, with the average and the capacity as lines. */
function LoadChart({ blocks, r, width }: { blocks: LoadBlock[]; r: LoadCurveResult; width: number }) {
  const { c } = useTheme();
  const height = 170;
  const left = 40;
  const right = 10;
  const top = 12;
  const bottom = 24;
  const high = Math.max(r.input.capacity, r.maximum) * 1.06;
  const x = (hour: number) => left + (hour * (width - left - right)) / 24;
  const y = (load: number) => top + ((high - load) * (height - top - bottom)) / high;
  const bars = blocks.map((b, i) => {
    const from = blocks.slice(0, i).reduce((t, q) => t + q.hours, 0);
    return { from, to: from + b.hours, load: b.load };
  });
  return (
    <Svg width={width} height={height}>
      {bars.map((b, i) => (
        <G key={i}>
          <Rect x={x(b.from)} y={y(b.load)} width={x(b.to) - x(b.from)} height={y(0) - y(b.load)} fill={c.accent} fillOpacity={0.28} />
          <Line x1={x(b.from)} y1={y(b.load)} x2={x(b.to)} y2={y(b.load)} stroke={c.accent} strokeWidth={2.5} />
        </G>
      ))}
      <Line x1={left} y1={top} x2={left} y2={y(0)} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={y(r.input.capacity)} x2={width - right} y2={y(r.input.capacity)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="2 4" />
      <Line x1={left} y1={y(r.average)} x2={width - right} y2={y(r.average)} stroke={c.text} strokeWidth={1.5} strokeDasharray="6 4" />
      <SvgText x={left - 5} y={y(r.maximum) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
        {show(r.maximum)}
      </SvgText>
      <SvgText x={left - 5} y={y(0) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
        0
      </SvgText>
      {[0, 6, 12, 18, 24].map((h) => (
        <SvgText key={h} x={x(h)} y={height - bottom + 15} fontSize={11} textAnchor={h === 24 ? 'end' : h === 0 ? 'start' : 'middle'} fill={c.textMuted}>
          {`${h} h`}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function LoadCurveLab() {
  const { c } = useTheme();
  const [blocks, setBlocks] = useState(EXAMPLES[0]!.blocks);
  const [connected, setConnected] = useState(EXAMPLES[0]!.connected);
  const [capacity, setCapacity] = useState(EXAMPLES[0]!.capacity);
  const [width, setWidth] = useState(320);
  const parsed = parseLoadCurve(blocks, connected, capacity);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LoadCurveResult>(() => solveLoadCurve(parseLoadCurve('6x20, 4x50, 6x80, 4x100, 4x40', '150', '125').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLoadCurve(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setBlocks(e.blocks);
    setConnected(e.connected);
    setCapacity(e.capacity);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => blocks === e.blocks && connected === e.connected && capacity === e.capacity;
  const chart = Math.max(width, 240);
  const sorted: LoadBlock[] = r.duration.map((d) => ({ hours: d.hours, load: d.load }));

  return (
    <Screen title="Load curve and load factor" subtitle="How evenly is a power station used through the day?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`lc-example-${i}`} />
              ))}
            </Row>
            <Input label="Load blocks from midnight, as hours x kW (the hours add up to 24)" value={blocks} onChangeText={setBlocks} testID="lc-blocks" />
            <Input label="Connected load (kW)" value={connected} onChangeText={setConnected} keyboardType="decimal-pad" testID="lc-connected" />
            <Input label="Plant capacity (kW)" value={capacity} onChangeText={setCapacity} keyboardType="decimal-pad" testID="lc-capacity" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="lc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Load curve: load against time of day</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Daily load curve: ${r.input.blocks.map((b) => `${show(b.load)} kilowatts for ${show(b.hours)} hours`).join(', then ')}. The average is ${show(r.average)} kilowatts and the plant capacity is ${show(r.input.capacity)} kilowatts.`}
            >
              <LoadChart blocks={r.input.blocks} r={r} width={chart} />
            </View>
            <T variant="h3">Load-duration curve: the same blocks, highest first</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Load-duration curve: ${r.duration.map((d) => `${show(d.load)} kilowatts or more for ${show(d.atOrAbove)} hours`).join(', ')}.`}>
              <LoadChart blocks={sorted} r={r} width={chart} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▇" label="Load (the area is the energy)" />
              <LegendItem color={c.text} mark="┄" label={`Average: ${show(r.average)} kW`} />
              <LegendItem color={c.danger} mark="┈" label={`Plant capacity: ${show(r.input.capacity)} kW`} />
            </Row>
            <T variant="caption" tone="muted">
              Both curves enclose the same area. The duration curve shows at a glance for how many hours the load is at or above any level.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`lc-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable
              label="Load-duration table: each load level, hours at that load and hours at that load or more"
              header={['Load kW', 'Hours', 'At or above']}
              rows={r.duration.map((d) => [show(d.load), show(d.hours), show(d.atOrAbove)])}
              testID="lc-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'load factor      = average load / maximum demand\ndemand factor    = maximum demand / connected load\ncapacity factor  = average load / plant capacity\nutilisation      = maximum demand / plant capacity\ncapacity factor  = load factor × utilisation'}
            </T>
            <T variant="small">{'A station must be built for the maximum demand but earns from the average. A high load factor spreads the fixed cost of the plant over more units, so each unit costs less.'}</T>
            <T variant="small">{'Diversity factor, for a group of consumers, is the sum of their separate maximum demands divided by the maximum demand of the whole group. It is above 1 because their peaks come at different times.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: the load is taken as steady inside each block, where a real curve changes all the time and is read every half hour or less. One day stands for the whole period; annual factors use 8760 hours. Diversity factor and plant use factor (which needs the hours each unit actually ran) are not worked out here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="loadcurve" />
      </Stack>
    </Screen>
  );
}
