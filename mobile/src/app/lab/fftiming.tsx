import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseFfTiming, showFfTiming, solveFfTiming, type FfTimingResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; tcq: string; tccq: string; tpd: string; tcd: string; tsu: string; th: string; skew: string; period: string };
const EXAMPLES: Ex[] = [
  { label: 'Path that meets timing', tcq: '1', tccq: '0.5', tpd: '4', tcd: '1', tsu: '0.5', th: '0.3', skew: '0', period: '10' },
  { label: 'Setup violation', tcq: '2', tccq: '1', tpd: '9', tcd: '3', tsu: '1', th: '0.5', skew: '0', period: '10' },
  { label: 'Hold violation from skew', tcq: '1', tccq: '0.6', tpd: '3', tcd: '0.4', tsu: '0.5', th: '0.5', skew: '1', period: '5' },
];

/** Two clocks and two data paths on one time axis: the setup check against the next edge, the hold check against the same edge. */
function Timing({ r, width }: { r: FfTimingResult; width: number }) {
  const { c } = useTheme();
  const { tcq, tccq, tsu, th, skew, period } = r.input;
  const lo = Math.min(0, skew);
  const hi = Math.max(period + Math.max(skew, 0), r.arrival, skew + th, period);
  const pad = (hi - lo) * 0.06 || 1;
  const x0 = 70;
  const x1 = width - 10;
  const X = (t: number) => x0 + ((t - lo + pad) / (hi - lo + 2 * pad)) * (x1 - x0);
  const h = 236;
  const rows = { launch: 30, capture: 74, setup: 128, hold: 186 };
  const clock = (y: number, first: number) => {
    // A square wave with rising edges at first and first + period, high for half a period.
    const half = period / 2;
    // Too many cycles to draw on screen: show the axis line only (the edges that matter are drawn below).
    if ((hi - lo + 2 * pad) / period > 60) return `M${X(lo - pad)},${y} L${X(hi + pad)},${y}`;
    const pts: string[] = [`M${X(lo - pad)},${y + 10}`];
    for (let e = first - period; e <= hi + pad; e += period) {
      const a = Math.max(X(e), X(lo - pad));
      const b = Math.min(X(e + half), X(hi + pad));
      if (b <= X(lo - pad) || a >= X(hi + pad)) continue;
      pts.push(`L${a},${y + 10} L${a},${y - 10} L${b},${y - 10} L${b},${y + 10}`);
    }
    pts.push(`L${X(hi + pad)},${y + 10}`);
    return pts.join(' ');
  };
  const bar = (y: number, a: number, b: number, color: string, label: string) => (
    <G>
      <Rect x={X(a)} y={y - 9} width={Math.max(1, X(b) - X(a))} height={18} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.5} />
      {X(b) - X(a) > 34 ? (
        <SvgText x={(X(a) + X(b)) / 2} y={y + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          {label}
        </SvgText>
      ) : null}
    </G>
  );
  const keepOut = (y: number, a: number, b: number) => (
    <Rect x={X(a)} y={y - 14} width={Math.max(2, X(b) - X(a))} height={28} fill={c.danger} fillOpacity={0.18} stroke={c.danger} strokeWidth={1} strokeDasharray="3 2" />
  );
  const setupOk = r.setupMet;
  const holdOk = r.holdMet;
  return (
    <Svg width={width} height={h}>
      <SvgText x={4} y={rows.launch + 4} fontSize={10} fontWeight="700" fill={c.text}>
        Launch CLK
      </SvgText>
      <SvgText x={4} y={rows.capture + 4} fontSize={10} fontWeight="700" fill={c.text}>
        Capture CLK
      </SvgText>
      <SvgText x={4} y={rows.setup + 4} fontSize={10} fontWeight="700" fill={c.text}>
        Setup check
      </SvgText>
      <SvgText x={4} y={rows.hold + 4} fontSize={10} fontWeight="700" fill={c.text}>
        Hold check
      </SvgText>
      <Path d={clock(rows.launch, 0)} fill="none" stroke={c.text} strokeWidth={1.5} />
      <Path d={clock(rows.capture, skew)} fill="none" stroke={c.text} strokeWidth={1.5} />
      {/* Edges that matter: launch at 0, capture at skew (hold) and period + skew (setup). */}
      <Line x1={X(0)} y1={rows.launch - 16} x2={X(0)} y2={h - 18} stroke={c.text} strokeWidth={0.8} strokeDasharray="2 3" />
      <Line x1={X(skew)} y1={rows.capture - 16} x2={X(skew)} y2={h - 18} stroke={c.secondary} strokeWidth={0.8} strokeDasharray="2 3" />
      <Line x1={X(period + skew)} y1={rows.capture - 16} x2={X(period + skew)} y2={h - 18} stroke={c.secondary} strokeWidth={0.8} strokeDasharray="2 3" />
      {keepOut(rows.setup, period + skew - tsu, period + skew)}
      {bar(rows.setup, 0, tcq, c.accent, 'tcq')}
      {bar(rows.setup, tcq, r.arrival, c.secondary, 'tpd')}
      <Line x1={X(r.arrival)} y1={rows.setup - 18} x2={X(r.arrival)} y2={rows.setup + 18} stroke={setupOk ? c.success : c.danger} strokeWidth={2.5} />
      {keepOut(rows.hold, skew, skew + th)}
      {bar(rows.hold, 0, tccq, c.accent, 'tccq')}
      {bar(rows.hold, tccq, r.earliest, c.secondary, 'tcd')}
      <Line x1={X(r.earliest)} y1={rows.hold - 18} x2={X(r.earliest)} y2={rows.hold + 18} stroke={holdOk ? c.success : c.danger} strokeWidth={2.5} />
      <SvgText x={X(0)} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        0
      </SvgText>
      <SvgText x={Math.min(X(period + skew), x1)} y={h - 4} fontSize={10} textAnchor={X(period + skew) > x1 - 60 ? 'end' : 'middle'} fill={c.text}>
        {`T + skew = ${showFfTiming(period + skew)} ns`}
      </SvgText>
      <SvgText x={x0} y={rows.setup - 20} fontSize={10} fontWeight="700" fill={c.text}>
        {`setup slack ${showFfTiming(r.setupSlack)} ns ${setupOk ? '✓' : '✗'}`}
      </SvgText>
      <SvgText x={x0} y={rows.hold - 20} fontSize={10} fontWeight="700" fill={c.text}>
        {`hold slack ${showFfTiming(r.holdSlack)} ns ${holdOk ? '✓' : '✗'}`}
      </SvgText>
    </Svg>
  );
}

export default function FfTimingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parse = (x: Ex) => parseFfTiming(x.tcq, x.tccq, x.tpd, x.tcd, x.tsu, x.th, x.skew, x.period);
  const parsed = parse(v);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FfTimingResult>(() => solveFfTiming(parse(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFfTiming(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Flip-flop timing: setup and hold" subtitle="One path from a launching flip-flop through logic to a capturing flip-flop: the fastest safe clock, setup and hold slack, and the effect of clock skew." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`ft-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Clock-to-Q tcq (ns)', 'tcq', 'ft-tcq')}
              {field('Shortest clock-to-Q tccq (ns)', 'tccq', 'ft-tccq')}
              {field('Longest logic tpd (ns)', 'tpd', 'ft-tpd')}
              {field('Shortest logic tcd (ns)', 'tcd', 'ft-tcd')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Setup time tsu (ns)', 'tsu', 'ft-tsu')}
              {field('Hold time th (ns)', 'th', 'ft-th')}
              {field('Clock skew (ns)', 'skew', 'ft-skew')}
              {field('Clock period T (ns)', 'period', 'ft-period')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ft-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ft-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ft-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Timing diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Launch clock edge at 0, capturing clock edges at ${showFfTiming(r.input.skew)} and ${showFfTiming(r.input.period + r.input.skew)} nanoseconds. The latest data arrives at ${showFfTiming(r.arrival)} nanoseconds, setup slack ${showFfTiming(r.setupSlack)}. The earliest data change is at ${showFfTiming(r.earliest)} nanoseconds, hold slack ${showFfTiming(r.holdSlack)}.`}
            >
              <Timing r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Clock-to-Q delay" />
              <LegendItem color={c.secondary} mark="■" label="Logic delay" />
              <LegendItem color={c.danger} mark="▨" label="Setup or hold window: data must not change here" />
              <LegendItem color={c.success} mark="┃" label="Data arrival (red when it violates)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Setup uses the slowest path and the next clock edge: T ≥ tcq + tpd + tsu − skew, so fmax = 1/Tmin. Hold uses the fastest path and the same clock edge: tccq + tcd ≥ th + skew.'}</T>
            <T variant="small">{'A setup violation is fixed by a slower clock or a shorter logic path; a hold violation is not affected by the clock period and needs more delay on the short path. Positive skew helps setup and hurts hold.'}</T>
            <T variant="caption" tone="faint">
              {'One path between two edge-triggered flip-flops on the same clock, delays taken as fixed numbers. Real tools also add clock jitter and uncertainty, on-chip variation and checks for every path in the design.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fftiming" />
      </Stack>
    </Screen>
  );
}
