import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { IO_UNITS, ioPercent, parseIo, solveIo, type IoFields, type IoResult, type IoUnit } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; unit: IoUnit; f: IoFields };
const EXAMPLES: Ex[] = [
  { label: 'Hard disk, 4 MB/s', unit: 'MB', f: { rate: '4', clock: '500', unitBytes: '16', cyclesPoll: '400', cyclesInterrupt: '500', block: '8', cyclesDma: '1500' } },
  { label: 'Slow device, 50 kB/s', unit: 'kB', f: { rate: '50', clock: '500', unitBytes: '2', cyclesPoll: '400', cyclesInterrupt: '500', block: '8', cyclesDma: '1500' } },
  { label: 'Cheap interrupts', unit: 'kB', f: { rate: '10', clock: '100', unitBytes: '1', cyclesPoll: '200', cyclesInterrupt: '100', block: '4', cyclesDma: '2000' } },
  { label: 'Too fast without DMA', unit: 'MB', f: { rate: '100', clock: '1000', unitBytes: '4', cyclesPoll: '100', cyclesInterrupt: '200', block: '64', cyclesDma: '5000' } },
];

/** One bar per method: the share of the CPU, on a 0–100% scale, with the exact figure beside it. */
function Bars({ r, width }: { r: IoResult; width: number }) {
  const { c } = useTheme();
  const left = 82;
  const right = 70;
  const rowH = 40;
  const height = r.methods.length * rowH + 24;
  const full = width - left - right;
  const colors = [c.secondary, c.warning, c.accent];
  return (
    <Svg width={width} height={height}>
      <G>
        {r.methods.map((m, i) => {
          const y = 8 + i * rowH;
          const w = Math.max(2, Math.min(1, m.share) * full);
          return (
            <G key={m.id}>
              <SvgText x={left - 8} y={y + 18} fontSize={12} fill={c.text} textAnchor="end" fontWeight="bold">
                {m.name}
              </SvgText>
              <Rect x={left} y={y + 4} width={full} height={20} fill={c.text} fillOpacity={0.06} />
              <Rect x={left} y={y + 4} width={w} height={20} fill={colors[i]} fillOpacity={0.55} stroke={colors[i]} strokeWidth={1.5} />
              <SvgText x={left + full + 6} y={y + 18} fontSize={11} fill={c.text}>
                {m.share > 1 ? `${ioPercent(m.share)} !` : ioPercent(m.share)}
              </SvgText>
            </G>
          );
        })}
        {[0, 0.5, 1].map((t) => (
          <G key={t}>
            <Line x1={left + t * full} y1={4} x2={left + t * full} y2={height - 18} stroke={c.text} strokeOpacity={0.25} strokeDasharray="3 3" />
            <SvgText x={left + t * full} y={height - 4} fontSize={10} fill={c.text} textAnchor="middle">
              {`${t * 100}%`}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function IoTransferLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [unit, setUnit] = useState<IoUnit>(e0.unit);
  const [f, setF] = useState<IoFields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseIo(unit, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IoResult>(() => solveIo(parseIo(e0.unit, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveIo(parsed.values));
  const r = last;
  const set = (k: keyof IoFields) => (t: string) => setF((v) => ({ ...v, [k]: t }));
  const field = (k: keyof IoFields, label: string) => (
    <View style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[k]} onChangeText={set(k)} keyboardType="decimal-pad" testID={`io-${k}`} />
    </View>
  );

  return (
    <Screen title="Programmed I/O, interrupts and DMA" subtitle="How much of the CPU an I/O device takes when it is polled, when it interrupts for every transfer, and when DMA moves whole blocks." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={unit === e.unit && JSON.stringify(f) === JSON.stringify(e.f)}
                  onPress={() => {
                    setUnit(e.unit);
                    setF(e.f);
                  }}
                  testID={`io-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('rate', 'Device data rate')}
              <Row gap={space.xs}>
                {IO_UNITS.map((u) => (
                  <Chip key={u.id} label={u.name} selected={unit === u.id} onPress={() => setUnit(u.id)} testID={`io-unit-${u.id}`} />
                ))}
              </Row>
            </Row>
            <Row wrap gap={space.sm}>
              {field('clock', 'CPU clock (MHz)')}
              {field('unitBytes', 'Bytes per poll or interrupt')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('cyclesPoll', 'Cycles per poll')}
              {field('cyclesInterrupt', 'Cycles per interrupt')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('block', 'DMA block size (kB)')}
              {field('cyclesDma', 'CPU cycles per DMA block')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="io-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="io-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.methods.map((m) => (
              <T key={m.id} variant="small" tone={m.share > 1 ? 'warning' : 'default'} testID={`io-line-${m.id}`}>
                {m.line}
              </T>
            ))}
            <T variant="small" testID="io-best">
              {`${r.methods.find((m) => m.id === r.best)!.name} takes the least CPU time here.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Share of the CPU</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of CPU share: ${r.methods.map((m) => `${m.name} ${ioPercent(m.share)}`).join(', ')}.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Polling" />
              <LegendItem color={c.warning} mark="■" label="Interrupts" />
              <LegendItem color={c.accent} mark="■" label="DMA" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Polling and interrupts both cost the CPU something for every small transfer: transfers per second = rate ÷ bytes per transfer, and CPU share = transfers per second × cycles each ÷ clock rate.'}</T>
            <T variant="small">{'Polling must happen at least as often as data arrives, even when nothing is ready; interrupts only cost when data really comes, so they win for slow or bursty devices.'}</T>
            <T variant="small">{'With DMA the controller moves the data itself and the CPU only sets up each block and handles one interrupt at the end, so the share falls by roughly the block size ÷ transfer size.'}</T>
            <T variant="caption" tone="faint">
              {'Decimal units (1 kB = 1000 bytes, 1 MB = 1,000,000 bytes). The device is assumed to stream all the time. Memory cycles stolen from the CPU by the DMA controller, cache effects and the CPU time of the program using the data are not counted.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="iotransfer" />
      </Stack>
    </Screen>
  );
}
