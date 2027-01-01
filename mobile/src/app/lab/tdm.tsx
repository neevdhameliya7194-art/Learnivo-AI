import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { TDM_EXAMPLES, fmtTdm, parseTdm, solveTdm, tdmRate, type TdmResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { rate: string; slot: string; sync: string; pattern: string };
interface Slot {
  source: number;
  full: boolean;
  waited: number;
}

/** One row for each frame; time runs from left to right, then down. */
function Frames({ frames, slots, sync, width, address }: { frames: Slot[][]; slots: number; sync: boolean; width: number; address: boolean }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const tones = [c.accent, c.secondary, c.warning, c.danger];
  const [left, syncW, rowH] = [30, sync ? 14 : 0, 30];
  const cell = Math.min(80, (w - left - syncW) / slots);
  return (
    <Svg width={left + syncW + cell * slots + 2} height={frames.length * rowH + 2}>
      <G>
        {frames.map((f, i) => (
          <G key={i}>
            <SvgText x={left - 6} y={i * rowH + 20} fontSize={11} textAnchor="end" fill={c.textMuted}>
              {String(i + 1)}
            </SvgText>
            {sync ? <Rect x={left} y={i * rowH + 2} width={syncW - 3} height={rowH - 5} fill={c.text} fillOpacity={0.75} /> : null}
            {Array.from({ length: slots }, (_, j) => {
              const x = f[j];
              const full = x?.full ?? false;
              const tone = full ? tones[x!.source % 4]! : c.textMuted;
              return (
                <G key={j}>
                  <Rect x={left + syncW + j * cell} y={i * rowH + 2} width={cell - 3} height={rowH - 5} rx={3} fill={tone} fillOpacity={full ? 0.22 : 0.04} stroke={tone} strokeWidth={full ? 1.8 : 1} strokeDasharray={full ? undefined : '3 3'} />
                  <SvgText x={left + syncW + (j + 0.5) * cell - 1.5} y={i * rowH + 20} fontSize={cell < 30 ? 10 : 12} fontWeight={full ? '700' : '400'} textAnchor="middle" fill={full ? c.text : c.textMuted}>
                    {full ? `${address ? '@' : ''}${x!.source + 1}${x!.waited && cell >= 34 ? ` +${x!.waited}` : ''}` : '–'}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ rate: e.rate, slot: e.slot, sync: e.sync, pattern: e.pattern });
const START = pickFields(TDM_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseTdm(f);
  return v.values ? { r: solveTdm(v.values) } : { error: v.error };
};
const INPUTS: { key: 'rate' | 'slot' | 'sync'; label: string }[] = [
  { key: 'rate', label: 'Each source (kbps)' },
  { key: 'slot', label: 'Bits in a slot' },
  { key: 'sync', label: 'Framing bits per frame' },
];

export default function TdmLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TdmResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { rate, slot, sync, active } = r.input;
  const fm = fmtTdm;
  const own: Slot[][] = Array.from({ length: r.frames }, (_, i) => active.map((row, s) => ({ source: s, full: row[i]!, waited: 0 })));
  const stat: Slot[][] = r.statFrames.map((x) => x.map((y) => ({ source: y.source, full: true, waited: y.waited })));
  const cheaper = r.statLink < r.link;

  return (
    <Screen title="Time-division multiplexing" subtitle="Several slow sources share one fast link by taking turns." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TDM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`td-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" autoCorrect={false} testID={`td-${x.key}`} />
                </View>
              ))}
            </Row>
            <Input label="Who has data: one source on each line, 1 = ready, 0 = nothing" value={f.pattern} onChangeText={(t) => setF({ ...f, pattern: t })} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 110 }} testID="td-pattern" />
            {now.error ? (
              <T variant="small" tone="danger" testID="td-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="td-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Synchronous: a slot for everyone</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.frames} frames of ${r.n} slots. ${r.usedSlots} slots carry data and ${r.totalSlots - r.usedSlots} are empty.`} style={{ alignItems: 'center' }}>
              <Frames frames={own} slots={r.n} sync={sync > 0} width={width} address={false} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="slot of source 1" />
              <LegendItem color={c.textMuted} mark="–" label="empty slot" />
              {sync > 0 ? <LegendItem color={c.text} mark="■" label="framing bits" /> : null}
            </Row>
            <T variant="small" testID="td-step-1">{`1. Frames a second = ${fm(rate * 1000)} bps ÷ ${slot} bit${slot === 1 ? '' : 's'} = ${fm(r.framesPerSec)}, so a frame lasts ${fm(r.frameMs)} ms.`}</T>
            <T variant="small" testID="td-step-2">{`2. Frame = ${r.n} × ${slot}${sync ? ` + ${sync}` : ''} = ${r.frameBits} bits${sync ? `, of which ${fm(r.overhead)}% is framing` : ''}.`}</T>
            <T variant="small" testID="td-step-3">{`3. Link rate = ${fm(r.framesPerSec)} × ${r.frameBits} = ${tdmRate(r.link)}.`}</T>
            <T variant="small" testID="td-step-4">{`4. One bit lasts ${fm(r.bitUs)} µs on the link, and one slot ${fm(r.slotUs)} µs.`}</T>
            <T variant="small" testID="td-eff">{`${r.usedSlots} of ${r.totalSlots} slots are used, so ${fm(r.efficiency)}% of the link carries data.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Statistical: a slot only when needed</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.statFrames.length} frames of ${r.statSlots} slots, filled in order of arrival. The longest wait is ${r.maxWait} frames.`} style={{ alignItems: 'center' }}>
              <Frames frames={stat} slots={r.statSlots} sync={sync > 0} width={width} address />
            </View>
            <T variant="small" tone="muted">
              @2 is a unit from source 2, sent with its address. +1 means it waited one frame.
            </T>
            <T variant="small" testID="td-stat-1">{`The average load needs ${r.statSlots} slot${r.statSlots === 1 ? '' : 's'} a frame. Each carries ${slot} data bit${slot === 1 ? '' : 's'} and ${r.addressBits} address bit${r.addressBits === 1 ? '' : 's'}, since 2^${r.addressBits} ≥ ${r.n}.`}</T>
            <T variant="small" testID="td-stat-2">{`Link rate = ${fm(r.framesPerSec)} × ${r.statSlots * (slot + r.addressBits) + sync} = ${tdmRate(r.statLink)}, ${r.statLink === r.link ? 'the same as' : cheaper ? 'less than' : 'more than'} the synchronous link. ${r.maxWait ? `The price is a wait of up to ${r.maxWait} frame${r.maxWait === 1 ? '' : 's'}, with up to ${r.maxQueue} unit${r.maxQueue === 1 ? '' : 's'} stored.` : 'Nothing has to wait.'}`}</T>
            <MonoTable label="Both kinds compared" header={['', 'Synchronous', 'Statistical']} rows={[['Slots a frame', String(r.n), String(r.statSlots)], ['Link rate', tdmRate(r.link), tdmRate(r.statLink)], ['Longest wait', '0', `${r.maxWait} fr`]]} testID="td-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A frame must finish before the next unit arrives, so the link sends as many frames a second as each source sends units. The link rate is at least the sum of the source rates.'}</T>
            <T variant="small">{'In synchronous TDM the position of a slot says whose it is. Framing bits let the receiver find where each frame starts.'}</T>
            <T variant="small">{'Statistical TDM suits bursty sources and long slots. With one-bit slots, the address can cost more than the data.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: equal source rates, up to 8 sources and 12 frames. A unit is sent in the frame in which it arrives if there is room. Real systems also handle unequal rates with multiple slots or added bits.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tdm" />
      </Stack>
    </Screen>
  );
}
