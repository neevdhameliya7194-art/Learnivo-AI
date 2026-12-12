import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseShaper, SHAPER_MODES, solveShaper, type ShaperMode, type ShaperResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mode: ShaperMode; arrivals: string; capacity: string; rate: string; peak: string }[] = [
  { label: 'Token bucket burst', mode: 'token', arrivals: '8 0 0 4 10 0 0 0 2 0', capacity: '10', rate: '2', peak: '6' },
  { label: 'Leaky bucket smoothing', mode: 'leaky', arrivals: '8 0 0 4 10 0 0 0 2 0', capacity: '5', rate: '2', peak: '6' },
  { label: 'Steady overload', mode: 'leaky', arrivals: '3 3 3 3 3 3', capacity: '4', rate: '2', peak: '6' },
  { label: 'Long backlog', mode: 'token', arrivals: '0 0 0 0 20 0 0 0', capacity: '6', rate: '1', peak: '4' },
];

/** Per tick: arrivals (outlined), packets sent (filled), drops (red), and the bucket level as a line. */
function Chart({ r, width, upTo }: { r: ShaperResult; width: number; upTo: number }) {
  const { c } = useTheme();
  const left = 30;
  const right = 8;
  const top = 12;
  const plotH = 150;
  const height = top + plotH + 24;
  const n = r.ticks.length;
  const full = Math.max(60, width - left - right);
  const u = full / n;
  const level = (t: ShaperResult['ticks'][number]) => (r.input.mode === 'leaky' ? t.queue : t.tokens!);
  const yMax = Math.max(1, r.input.capacity, ...r.ticks.map((t) => t.arrived), ...r.ticks.map(level));
  const y = (v: number) => top + plotH - (v / yMax) * plotH;
  const bw = Math.max(2, u * 0.36);
  const step = yMax <= 10 ? 2 : yMax <= 25 ? 5 : yMax <= 100 ? 20 : 100;
  const tickEvery = n <= 20 ? 1 : 5;
  const pts = r.ticks.map((t, i) => `${left + (i + 0.5) * u},${y(level(t))}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <G>
        <Rect x={left + upTo * u} y={top} width={u} height={plotH} fill={c.accent} fillOpacity={0.12} />
        {Array.from({ length: Math.floor(yMax / step) + 1 }, (_, j) => j * step).map((v) => (
          <G key={v}>
            <Line x1={left} y1={y(v)} x2={left + full} y2={y(v)} stroke={c.text} strokeOpacity={0.12} strokeWidth={1} />
            <SvgText x={left - 5} y={y(v) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {String(v)}
            </SvgText>
          </G>
        ))}
        <Line x1={left} y1={y(r.input.capacity)} x2={left + full} y2={y(r.input.capacity)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        {r.ticks.map((t, i) => {
          const x0 = left + i * u + u * 0.12;
          return (
            <G key={t.tick}>
              {t.arrived > 0 ? <Rect x={x0} y={y(t.arrived)} width={bw} height={y(0) - y(t.arrived)} fill={c.secondary} fillOpacity={0.15} stroke={c.secondary} strokeWidth={1.5} /> : null}
              {t.dropped > 0 ? <Rect x={x0} y={y(t.arrived)} width={bw} height={y(0) - y(t.dropped)} fill={c.danger} fillOpacity={0.55} stroke={c.danger} strokeWidth={1} /> : null}
              {t.sent > 0 ? <Rect x={x0 + bw + 1} y={y(t.sent)} width={bw} height={y(0) - y(t.sent)} fill={c.accent} fillOpacity={0.65} stroke={c.accent} strokeWidth={1} /> : null}
            </G>
          );
        })}
        <Polyline points={pts} fill="none" stroke={c.warning} strokeWidth={2} />
        {r.ticks.map((t, i) => (
          <Circle key={t.tick} cx={left + (i + 0.5) * u} cy={y(level(t))} r={i === upTo ? 4.5 : 3} fill={c.warning} />
        ))}
        <Line x1={left} y1={y(0)} x2={left + full} y2={y(0)} stroke={c.text} strokeWidth={1.5} />
        {r.ticks
          .filter((t) => t.tick % tickEvery === 0)
          .map((t) => (
            <SvgText key={t.tick} x={left + (t.tick + 0.5) * u} y={height - 8} fontSize={10} fill={c.text} textAnchor="middle">
              {String(t.tick)}
            </SvgText>
          ))}
      </G>
    </Svg>
  );
}

/** The bucket after the current tick: packets (leaky) or tokens (token bucket) against its size. */
function Bucket({ r, index }: { r: ShaperResult; index: number }) {
  const { c } = useTheme();
  const t = r.ticks[index]!;
  const B = r.input.capacity;
  const lvl = r.input.mode === 'leaky' ? t.queue : t.tokens!;
  const w = 120;
  const h = 120;
  const inner = 80;
  const fillH = (lvl / B) * inner;
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={25} y={20} width={70} height={inner} fill={c.text} fillOpacity={0.04} stroke={c.text} strokeWidth={2} />
        {lvl > 0 ? <Rect x={27} y={20 + inner - fillH} width={66} height={fillH} fill={r.input.mode === 'leaky' ? c.secondary : c.warning} fillOpacity={0.35} /> : null}
        <SvgText x={60} y={14} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
          {`${lvl} / ${B} ${r.input.mode === 'leaky' ? 'packets' : 'tokens'}`}
        </SvgText>
        <SvgText x={60} y={64} fontSize={13} fill={c.text} textAnchor="middle" fontWeight="bold">
          {`${t.sent} out`}
        </SvgText>
        <Line x1={60} y1={100} x2={60} y2={114} stroke={c.accent} strokeWidth={3} />
      </G>
    </Svg>
  );
}

export default function ShaperLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<ShaperMode>(e0.mode);
  const [arrivals, setArrivals] = useState(e0.arrivals);
  const [capacity, setCapacity] = useState(e0.capacity);
  const [rate, setRate] = useState(e0.rate);
  const [peak, setPeak] = useState(e0.peak);
  const [width, setWidth] = useState(320);
  const parsed = parseShaper(mode, arrivals, capacity, rate, peak);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ShaperResult>(() => solveShaper(parseShaper(e0.mode, e0.arrivals, e0.capacity, e0.rate, e0.peak).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveShaper(parsed.values));
  const r = last;
  const s = useStepper(r.ticks.length, JSON.stringify(r.input));
  const tick = r.ticks[s.index]!;
  const leaky = r.input.mode === 'leaky';

  return (
    <Screen title="Leaky bucket and token bucket" subtitle="Traffic shaping tick by tick: smooth output and dropped overflow, or saved tokens that let bursts through." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && arrivals === e.arrivals && capacity === e.capacity && rate === e.rate && (e.mode === 'leaky' || peak === e.peak)}
                  onPress={() => {
                    setMode(e.mode);
                    setArrivals(e.arrivals);
                    setCapacity(e.capacity);
                    setRate(e.rate);
                    setPeak(e.peak);
                  }}
                  testID={`tb-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SHAPER_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`tb-mode-${m.id}`} />
              ))}
            </Row>
            <Input label="Packets arriving in each tick, separated by spaces" value={arrivals} onChangeText={setArrivals} autoCorrect={false} testID="tb-arrivals" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 110 }}>
                <Input label={mode === 'leaky' ? 'Bucket size B (packets)' : 'Bucket size B (tokens)'} value={capacity} onChangeText={setCapacity} keyboardType="number-pad" testID="tb-capacity" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 110 }}>
                <Input label={mode === 'leaky' ? 'Output rate r per tick' : 'Token rate r per tick'} value={rate} onChangeText={setRate} keyboardType="number-pad" testID="tb-rate" />
              </View>
              {mode === 'token' ? (
                <View style={{ flexGrow: 1, flexBasis: 110 }}>
                  <Input label="Link speed M per tick" value={peak} onChangeText={setPeak} keyboardType="number-pad" testID="tb-peak" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Tick by tick</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Packets sent per tick: ${r.ticks.map((t) => t.sent).join(', ')}. ${leaky ? 'Bucket level' : 'Tokens left'}: ${r.ticks.map((t) => (leaky ? t.queue : t.tokens)).join(', ')}.`}
            >
              <Chart r={r} width={width} upTo={tick.tick} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="□" label="Arrived" />
              <LegendItem color={c.accent} mark="■" label="Sent" />
              {leaky ? <LegendItem color={c.danger} mark="■" label="Dropped" /> : null}
              <LegendItem color={c.warning} mark="●" label={leaky ? 'Packets in the bucket' : 'Tokens left'} />
              <LegendItem color={c.warning} mark="┄" label={`Bucket size B = ${r.input.capacity}`} />
            </Row>
            <Row gap={space.md} style={{ alignItems: 'center' }}>
              <View accessible accessibilityRole="image" accessibilityLabel={`After tick ${tick.tick}: ${leaky ? tick.queue : tick.tokens} of ${r.input.capacity} ${leaky ? 'packets' : 'tokens'} in the bucket, ${tick.sent} sent.`}>
                <Bucket r={r} index={s.index} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="small" testID="tb-tick">{`Tick ${tick.tick}: arrived ${tick.arrived}, sent ${tick.sent}${leaky ? `, dropped ${tick.dropped}` : ''}, waiting ${tick.queue}${leaky ? '' : `, tokens ${tick.tokens}`}.`}</T>
              </View>
            </Row>
            <StepControls s={s} note={tick.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`tb-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A leaky bucket turns bursty input into a steady stream of at most r per tick. When the bucket is full, new packets overflow and are lost.'}</T>
            <T variant="small">{'A token bucket earns r tokens per tick, up to B, and each packet spends one. Saved tokens let a burst leave at the link speed M, so it is kinder to bursty traffic, while the long-run rate is still r.'}</T>
            <T variant="small">{'A full token bucket allows a burst of S = B / (M − r) at full speed, carrying M·S. Over any time t at most B + r·t leaves.'}</T>
            <T variant="caption" tone="faint">
              {'Whole packets and whole ticks; each packet is one unit (one token). In a tick the arrivals come first, then the bucket sends. The leaky bucket drops what does not fit; in the token bucket, packets wait in the host without a limit. The burst formula is the smooth (fluid) model, so the tick-by-tick timeline can differ slightly.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shaper" />
      </Stack>
    </Screen>
  );
}
