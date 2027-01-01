import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { demandpgEat, demandpgShow, demandpgTime, parseDemandpg, solveDemandpg, type DemandpgResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: 200 ns, 8 ms, 1 in 1000', access: '200', fault: '8', every: '1000', slower: '10' },
  { label: 'Rare faults: 1 in 400000', access: '200', fault: '8', every: '400000', slower: '10' },
  { label: 'Fast SSD swap', access: '100', fault: '0.1', every: '10000', slower: '5' },
  { label: 'Thrashing: 1 in 50', access: '100', fault: '10', every: '50', slower: '10' },
];

/** Fault rates on the horizontal axis: one in 10⁸ accesses up to every access. */
const DECADES = 8;
const RATE_TICKS = [
  { power: -8, label: '1 in 10⁸' },
  { power: -6, label: '1 in 10⁶' },
  { power: -4, label: '1 in 10⁴' },
  { power: -2, label: '1 in 100' },
  { power: 0, label: 'every' },
];

/** Slowdown against page-fault rate, both on ×10 scales. */
function SlowdownChart({ r, width }: { r: DemandpgResult; width: number }) {
  const { c } = useTheme();
  const height = 230;
  const left = 52;
  const right = 14;
  const top = 12;
  const bottom = 26;
  const ma = r.input.accessNs;
  const topPower = Math.max(1, Math.ceil(Math.log10(r.faultNs / ma)));
  const x = (power: number) => left + ((Math.max(-DECADES, Math.min(0, power)) + DECADES) / DECADES) * (width - left - right);
  const y = (slow: number) => top + (1 - Math.min(Math.log10(Math.max(slow, 1)), topPower) / topPower) * (height - top - bottom);
  const powers = Array.from({ length: DECADES * 8 + 1 }, (_, i) => -DECADES + i / 8);
  const curve = powers.map((p) => `${x(p).toFixed(1)},${y(demandpgEat(ma, r.faultNs, 10 ** p) / ma).toFixed(1)}`).join(' ');
  const stride = topPower > 5 ? 2 : 1;
  const slowTicks = Array.from({ length: Math.floor(topPower / stride) + 1 }, (_, i) => i * stride);
  const limitPower = Math.log10(Math.min(r.maxRate, 1));
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={top} x2={left} y2={y(1)} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={y(1)} x2={width - right} y2={y(1)} stroke={c.border} strokeWidth={1} />
      {RATE_TICKS.map((t) => (
        <SvgText key={t.power} x={x(t.power)} y={height - bottom + 16} fontSize={11} textAnchor={t.power === 0 ? 'end' : t.power === -DECADES ? 'start' : 'middle'} fill={c.textMuted}>
          {t.label}
        </SvgText>
      ))}
      {slowTicks.map((k) => (
        <G key={k}>
          {k > 0 ? <Line x1={left} y1={y(10 ** k)} x2={width - right} y2={y(10 ** k)} stroke={c.border} strokeWidth={0.5} /> : null}
          <SvgText x={left - 5} y={y(10 ** k) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
            {k === 0 ? '1×' : k < 4 ? `${10 ** k}×` : `10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[k]}×`}
          </SvgText>
        </G>
      ))}
      {r.maxRate < 1 ? <Line x1={x(limitPower)} y1={top} x2={x(limitPower)} y2={y(1)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="6 4" /> : null}
      <Polyline points={curve} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Circle cx={x(Math.log10(r.rate))} cy={y(r.slowdown)} r={5.5} fill={c.secondary} />
    </Svg>
  );
}

export default function DemandPagingLab() {
  const { c } = useTheme();
  const [access, setAccess] = useState(EXAMPLES[0]!.access);
  const [fault, setFault] = useState(EXAMPLES[0]!.fault);
  const [every, setEvery] = useState(EXAMPLES[0]!.every);
  const [slower, setSlower] = useState(EXAMPLES[0]!.slower);
  const [width, setWidth] = useState(320);
  const parsed = parseDemandpg(access, fault, every, slower);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DemandpgResult>(() => solveDemandpg(parseDemandpg('200', '8', '1000', '10').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDemandpg(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setAccess(e.access);
    setFault(e.fault);
    setEvery(e.every);
    setSlower(e.slower);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => access === e.access && fault === e.fault && every === e.every && slower === e.slower;
  const limitText = r.maxRate < 1 ? `1 fault in ${r.minEvery}` : 'none: any rate is fine';

  return (
    <Screen title="Demand paging: cost of a page fault" subtitle="How much do a few page faults slow memory down?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`dp-example-${i}`} />
              ))}
            </Row>
            <Input label="Memory access time (ns)" value={access} onChangeText={setAccess} keyboardType="decimal-pad" testID="dp-access" />
            <Input label="Page-fault service time (ms)" value={fault} onChangeText={setFault} keyboardType="decimal-pad" testID="dp-fault" />
            <Input label="One page fault in every … accesses" value={every} onChangeText={setEvery} keyboardType="number-pad" testID="dp-every" />
            <Input label="Slowdown you can accept (%)" value={slower} onChangeText={setSlower} keyboardType="decimal-pad" testID="dp-slower" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Slowdown against page-fault rate</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Slowdown against page-fault rate, from one fault in a hundred million accesses to a fault on every access, both on times-ten scales. The curve stays near 1 while faults are rare, then climbs steeply to ${demandpgShow(r.faultNs / r.input.accessNs)} times. At one fault in ${r.input.every} accesses the slowdown is ${demandpgShow(r.slowdown)} times. ${r.maxRate < 1 ? `The limit for ${demandpgShow(r.input.slowerPercent)}% slower is one fault in ${r.minEvery} accesses.` : 'Any fault rate is within the accepted slowdown.'}`}
            >
              <SlowdownChart r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Effective access time ÷ memory access" />
              <LegendItem color={c.secondary} mark="●" label={`This system: ${demandpgShow(r.slowdown)}× (${demandpgTime(r.eat)})`} />
              <LegendItem color={c.danger} mark="┄" label={`Limit for ${demandpgShow(r.input.slowerPercent)}% slower: ${limitText}`} />
            </Row>
            <T variant="caption" tone="muted">
              Both axes go up in steps of ×10. Faults get more frequent from left to right.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`dp-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'EAT = (1 − p) × ma + p × fault time\nslowdown = EAT / ma\nfor t% slower: p ≤ (t/100) × ma / (fault time − ma)'}
            </T>
            <T variant="small">{'With demand paging a page is brought from disk only when it is first touched. A page fault costs milliseconds while a memory access costs nanoseconds, so the fault time is tens of thousands of times longer and even one fault in a thousand accesses dominates the average.'}</T>
            <T variant="small">{'Keep both times in the same unit before adding: 1 ms = 1,000,000 ns. To keep the slowdown small, page faults must be extremely rare, which is why enough frames, good page replacement and locality of reference matter so much.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: this is the simple textbook model. The fault time is one average figure that already includes trapping to the OS, reading the page and restarting the instruction; it ignores TLB misses, the extra write when a dirty page is replaced, queueing for the disk and other processes using the CPU during the wait. Real fault rates also change from moment to moment.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="demandpg" />
      </Stack>
    </Screen>
  );
}
