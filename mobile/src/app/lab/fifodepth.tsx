import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseFifo, solveFifo, type FifoResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '80 to 50 MHz', fw: '80', fr: '50', burst: '120', period: '300', take: '1', every: '1', sync: '2', touch: false },
  { label: 'Same clock, idle cycles', fw: '100', fr: '100', burst: '80', period: '100', take: '8', every: '10', sync: '0', touch: true },
  { label: 'Fast reader', fw: '50', fr: '80', burst: '120', period: '150', take: '1', every: '1', sync: '2', touch: false },
  { label: 'Reader too slow', fw: '80', fr: '50', burst: '80', period: '100', take: '1', every: '1', sync: '2', touch: false },
];

const four = (v: number) => String(Number(v.toPrecision(4)));

function Level({ r, width }: { r: FifoResult; width: number }) {
  const { c } = useTheme();
  const h = 210;
  const left = 38;
  const right = 10;
  const top = 26;
  const bottom = 34;
  const end = r.level.at(-1)!.t;
  const max = Math.max(...r.level.map((p) => p.v), r.ok ? r.needed : 0) * 1.08;
  const x = (t: number) => left + (t / end) * (width - left - right);
  const y = (v: number) => h - bottom - (v / max) * (h - top - bottom);
  const peak = r.level[1]!;
  return (
    <Svg width={width} height={h}>
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top - 8} x2={left} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={4} y={14} fontSize={11} fill={c.text}>
        words in the FIFO
      </SvgText>
      <SvgText x={left - 5} y={y(0) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      {r.ok ? (
        <>
          <Line x1={left} y1={y(r.needed)} x2={width - right} y2={y(r.needed)} stroke={c.danger} strokeWidth={2} strokeDasharray="6,4" />
          <SvgText x={left - 5} y={y(r.needed) + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
            {String(r.needed)}
          </SvgText>
        </>
      ) : null}
      <Polyline points={r.level.map((p) => `${x(p.t)},${y(p.v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} strokeLinejoin="round" />
      {peak.v > 0 ? (
        <>
          <Circle cx={x(peak.t)} cy={y(peak.v)} r={5} fill={c.secondary} />
          <SvgText x={x(peak.t) + 9} y={y(peak.v) + 5} fontSize={12} fontWeight="700" fill={c.text}>
            {four(peak.v)}
          </SvgText>
        </>
      ) : null}
      <SvgText x={left} y={h - 16} fontSize={11} fill={c.text}>
        0
      </SvgText>
      <SvgText x={width - right} y={h - 16} fontSize={11} textAnchor="end" fill={c.text}>
        {`${four(end)} µs`}
      </SvgText>
    </Svg>
  );
}

export default function FifoDepthLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseFifo(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveFifo(parseFifo(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveFifo(parsed.values));
  const { input: v } = r;
  const field = (key: 'fw' | 'fr' | 'burst' | 'period' | 'take' | 'every', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} keyboardType="decimal-pad" testID={`fd-${key}`} />
    </View>
  );
  const rate = v.take === v.every ? `${v.fr / 1000}` : `${v.fr / 1000} × ${v.take}/${v.every}`;

  return (
    <Screen title="FIFO depth" subtitle="A buffer between two clocks must hold what the reader cannot take during a burst." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`fd-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('fw', 'Write clock (MHz)')}
              {field('fr', 'Read clock (MHz)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('burst', 'Words in a burst')}
              {field('period', 'New burst every … write clocks')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('take', 'Reader takes … words')}
              {field('every', 'in … read clocks')}
            </Row>
            <Input label="Synchroniser flip-flops per pointer" value={f.sync} onChangeText={(sync) => setF({ ...f, sync })} keyboardType="number-pad" testID="fd-sync" />
            <Chip label="Two bursts can touch" selected={f.touch} onPress={() => setF({ ...f, touch: !f.touch })} testID="fd-touch" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.ok ? `The level rises to ${four(r.level[1]!.v)} words at the end of the burst and falls again. The FIFO holds ${r.needed}.` : 'The level is higher after every burst. The FIFO overflows.'}
            >
              <Level r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="level" />
              <LegendItem color={c.secondary} mark="●" label="end of the longest run" />
              {r.ok ? <LegendItem color={c.danger} mark="- -" label="needed" /> : null}
            </Row>
            <T variant="small" tone="muted">
              The curve is drawn with even flows and without the late pointers.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="fd-run">{`Longest run without a gap: ${r.run} word${r.run === 1 ? '' : 's'}${r.run > v.burst ? ` (two bursts of ${v.burst})` : ''}. At ${v.fw / 1000} MHz it lasts ${four(r.runTime)} µs.`}</T>
            <T variant="small" testID="fd-read">{`The reader can take in that time: ${four(r.runTime)} × ${rate} = ${four(r.readInRun)} words.`}</T>
            {r.ok ? (
              <>
                <T variant="small" testID="fd-stay">
                  {r.readInRun >= r.run ? 'The reader is fast enough: 1 place for the word on its way.' : `Must wait in the FIFO: ${r.run} − ${four(r.readInRun)}, rounded up = ${r.burstPart}.`}
                </T>
                {v.sync ? (
                  <T variant="small" testID="fd-late">
                    {`Late pointers: the reader sees a word ${v.sync} read clocks late (+${r.lateWrites}). The writer sees a free place ${v.sync} write clocks late (+${r.lateReads}).`}
                  </T>
                ) : null}
                <T variant="small" testID="fd-bits">{`Together ${r.needed}. Depth ${r.depth} = 2^${r.bits}: ${r.bits} address bit${r.bits === 1 ? '' : 's'}, and pointers of ${r.bits + 1} bits.`}</T>
              </>
            ) : (
              <T variant="small" testID="fd-over">{`The gaps are too short to empty the FIFO: ${v.burst} word${v.burst === 1 ? '' : 's'} in ${v.period} write clocks is ${four(r.writeAvg / 1000)} million words per second.`}</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'time  = burst / write clock\ndepth ≥ burst − time × read rate'}
            </T>
            <T variant="small">A FIFO evens out bursts. It cannot help when the writer is faster on average.</T>
            <T variant="small">Look for the worst case. If a burst may come anywhere in its period, two of them can touch and act like one long burst.</T>
            <T variant="small">Pointers cross to the other clock in Gray code: only one bit changes at a time, so a late sample is an old value, never a wrong one. This works for a power of two.</T>
            <T variant="small">The extra pointer bit tells full from empty. In both cases the addresses are equal.</T>
            <T variant="caption" tone="faint">
              The reader’s words are taken as evenly spread over its clocks; if all its idle cycles can come together, more room is needed. The two late-pointer terms are safe upper values. Output registers and almost-full flags are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fifodepth" />
      </Stack>
    </Screen>
  );
}
