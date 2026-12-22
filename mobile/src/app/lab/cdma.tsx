import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { cdmaBitText, cdmaChipsText, parseCdma, showCdma, solveCdma, type CdmaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Four Walsh codes', text: 'A ++++ 101\nB +-+- 110\nC ++-- 0-1\nD +--+ -01' },
  { label: '8 chips, D silent', text: 'A ---++-++ 1\nB --+-+++- 1\nC -+-+++-- 0\nD -+----+- -' },
  { label: 'Codes that clash', text: 'A ++++ 10\nB +++- 01\nC ++-- 01' },
];

/** The chips of every station in one bit time, and their sum on the channel. */
function Waves({ r, slot, width }: { r: CdmaResult; slot: number; width: number }) {
  const { c } = useTheme();
  const s = r.slots[slot]!;
  const left = 38;
  const right = width - 8;
  const cell = (right - left) / r.chips;
  const rowH = 40;
  const peak = Math.max(2, r.stations.length);
  const sumH = 24 * Math.min(4, peak) + 16;
  const wave = (xs: readonly number[], mid: number, unit: number) => xs.map((x, k) => `${k ? 'L' : 'M'} ${left + k * cell} ${mid - x * unit} L ${left + (k + 1) * cell} ${mid - x * unit}`).join(' ');
  const sumMid = r.stations.length * rowH + 14 + sumH / 2;
  const unit = (sumH / 2 - 14) / peak;
  const height = sumMid + sumH / 2 + 6;
  return (
    <Svg width={width} height={height}>
      {Array.from({ length: r.chips + 1 }, (_, k) => (
        <Line key={k} x1={left + k * cell} y1={4} x2={left + k * cell} y2={height - 4} stroke={c.text} strokeOpacity={0.15} strokeWidth={1} />
      ))}
      {r.stations.map((q, i) => {
        const mid = i * rowH + rowH / 2 + 2;
        return (
          <G key={q.name}>
            <SvgText x={4} y={mid + 4} fontSize={12} fontWeight="700" fill={c.text}>
              {q.name}
            </SvgText>
            <Line x1={left} y1={mid} x2={right} y2={mid} stroke={c.text} strokeOpacity={0.35} strokeWidth={1} strokeDasharray="2 3" />
            <Path d={wave(s.sent[i]!, mid, 12)} fill="none" stroke={c.secondary} strokeWidth={2.2} />
          </G>
        );
      })}
      <SvgText x={4} y={sumMid + 4} fontSize={12} fontWeight="700" fill={c.text}>
        Sum
      </SvgText>
      <Line x1={left} y1={sumMid} x2={right} y2={sumMid} stroke={c.text} strokeOpacity={0.5} strokeWidth={1} strokeDasharray="2 3" />
      <Path d={wave(s.signal, sumMid, unit)} fill="none" stroke={c.accent} strokeWidth={3} />
      {s.signal.map((x, k) => (
        <SvgText key={k} x={left + (k + 0.5) * cell} y={x >= 0 ? sumMid - x * unit - 5 : sumMid - x * unit + 13} fontSize={11} fontWeight="600" textAnchor="middle" fill={c.text}>
          {x > 0 ? `+${x}` : showCdma(x)}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function CdmaLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [slot, setSlot] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseCdma(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CdmaResult>(() => solveCdma(parseCdma(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.stations)) setLast(solveCdma(parsed.values));
  const r = last;
  const at = Math.min(slot, r.slots.length - 1);
  const s = r.slots[at]!;

  return (
    <Screen title="CDMA chip sequences" subtitle="Everyone talks at once on one frequency, and each listener still hears one voice." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={text === x.text} onPress={() => setText(x.text)} testID={`cdm-example-${i}`} />
              ))}
            </Row>
            <Input label="Stations: name, chip code, bits (- is silent)" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} testID="cdm-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cdm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="cdm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cdm-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">On the channel</T>
            {r.slots.length > 1 ? (
              <Row wrap gap={space.xs}>
                {r.slots.map((_, i) => (
                  <Chip key={i} label={`Bit ${i + 1}`} selected={i === at} onPress={() => setSlot(i)} testID={`cdm-slot-${i}`} />
                ))}
              </Row>
            ) : null}
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bit ${at + 1}, chip by chip. ${r.stations.map((q, i) => `${q.name} sends ${cdmaChipsText(s.sent[i]!)}`).join('; ')}. The sum on the channel is ${cdmaChipsText(s.signal)}.`}
            >
              <Waves r={r} slot={at} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="⎍" label="One station" />
              <LegendItem color={c.accent} mark="⎍" label="All added together" />
            </Row>
            <T variant="small" testID="cdm-signal">{`S = ${cdmaChipsText(s.signal)}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Pulling out bit ${at + 1}`}</T>
            {s.decoded.map((d, i) => (
              <View key={d.station}>
                <T variant="smallStrong" tone={d.ok ? undefined : 'danger'} testID="cdm-decoded">
                  {`${d.station}: S·${d.station} = ${showCdma(d.sum)}, ÷ ${r.chips} = ${showCdma(d.value)} → ${cdmaBitText(d.heard)}${d.ok ? '' : ` (wrong: sent ${cdmaBitText(d.sent)})`}`}
                </T>
                <T variant="small">{`Code ${cdmaChipsText(r.stations[i]!.code)}`}</T>
              </View>
            ))}
            <T variant="small">Multiply the sum by the station’s code chip by chip, add up, and divide by the number of chips. Near +1 means 1, near −1 means 0, near 0 means the station was silent.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A station sends its code for a 1 and the negative of its code for a 0. With orthogonal codes, S·T = 0 for two different stations and S·S = 1 (after dividing by the chips), so the other stations cancel out.</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Walsh codes:  W₁ = [+]\nW₂ₙ = [Wₙ  Wₙ]\n      [Wₙ −Wₙ]'}
            </T>
            <T variant="caption" tone="faint">
              All stations are taken to be in step and equally loud at the receiver, with no noise. Real systems need power control so that a near station does not drown a far one, and use long pseudo-random codes when stations are not in step. A value of exactly ±0.5 is read as silent.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cdma" />
      </Stack>
    </Screen>
  );
}
