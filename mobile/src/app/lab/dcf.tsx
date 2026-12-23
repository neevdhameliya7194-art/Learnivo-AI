import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { DCF_TIMES, parseDcf, solveDcf, type DcfResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three stations', stations: 'A: 3 6 2\nB: 5 7\nC: 10', cw: '15', data: '200' },
  { label: 'Collision', stations: 'A: 4 11\nB: 4 25\nC: 8 3', cw: '15', data: '200' },
  { label: 'Small window', stations: 'A: 1 3 6 2\nB: 1 3 1\nC: 0 1 2\nD: 2 1', cw: '3', data: '200' },
  { label: 'One station, long frame', stations: 'A: 7 2 11', cw: '15', data: '2000' },
];

/** One round: a row for each station with its counter in every idle slot, then the frame. */
function Round({ r, index, width }: { r: DcfResult; index: number; width: number }) {
  const { c } = useTheme();
  const round = r.rounds[index]!;
  const left = 40;
  const difs = 34;
  const frame = 84;
  const cell = Math.min(24, (width - left - difs - frame - 4) / Math.max(1, round.idle));
  const rowH = 38;
  const x0 = left + difs;
  const x1 = x0 + round.idle * cell;
  const h = 24 + r.input.stations.length * rowH;
  return (
    <Svg width={width} height={h + 4}>
      <SvgText x={left + difs / 2} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
        DIFS
      </SvgText>
      {round.idle * cell > 60 ? (
        <SvgText x={(x0 + x1) / 2} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
          idle slots
        </SvgText>
      ) : null}
      <SvgText x={x1 + frame / 2} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
        channel busy
      </SvgText>
      {r.input.stations.map((s, i) => {
        const y = 22 + i * rowH;
        const from = round.before[i];
        const sends = round.senders.includes(i);
        const tone = round.ok ? c.accent : c.danger;
        return (
          <G key={s.name}>
            <SvgText x={4} y={y + 20} fontSize={13} fontWeight="700" fill={c.text}>
              {s.name}
            </SvgText>
            <Rect x={left} y={y + 4} width={difs} height={24} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
            {from === null || from === undefined ? (
              <SvgText x={x0 + 6} y={y + 20} fontSize={12} fill={c.text}>
                nothing to send
              </SvgText>
            ) : (
              <>
                {Array.from({ length: round.idle }, (_, k) => (
                  <G key={k}>
                    <Rect x={x0 + k * cell} y={y + 4} width={cell} height={24} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={1} />
                    {cell >= 15 || k === 0 ? (
                      <SvgText x={x0 + k * cell + (cell >= 15 ? cell / 2 : 3)} y={y + 20} fontSize={cell >= 15 ? 12 : 11} textAnchor={cell >= 15 ? 'middle' : 'start'} fill={c.text}>
                        {String(from - k)}
                      </SvgText>
                    ) : null}
                  </G>
                ))}
                {sends ? (
                  <>
                    <Rect x={x1} y={y + 4} width={frame} height={24} fill={tone} fillOpacity={0.22} stroke={tone} strokeWidth={2} />
                    <SvgText x={x1 + frame / 2} y={y + 20} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {round.ok ? 'sends ✓' : 'collides ✗'}
                    </SvgText>
                  </>
                ) : (
                  <SvgText x={x1 + frame / 2} y={y + 20} fontSize={12} textAnchor="middle" fill={c.text}>
                    {`waits at ${round.after[i]}`}
                  </SvgText>
                )}
              </>
            )}
          </G>
        );
      })}
      <Line x1={x1} y1={18} x2={x1} y2={h} stroke={c.warning} strokeWidth={2} strokeDasharray="5,4" />
    </Svg>
  );
}

export default function DcfLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseDcf(f.stations, f.cw, f.data);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveDcf(parseDcf(e0.stations, e0.cw, e0.data).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveDcf(parsed.values));
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const round = r.rounds[s.index]!;
  const { stations } = r.input;

  return (
    <Screen title="Wi-Fi backoff" subtitle="Radios cannot hear a collision while they send. So everybody waits a random time first." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`dc-example-${i}`} />
              ))}
            </Row>
            <Input label="Stations and the random numbers they draw, in order" value={f.stations} onChangeText={(v) => setF({ ...f, stations: v })} multiline autoCapitalize="characters" autoCorrect={false} testID="dc-stations" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="First window CWmin" value={f.cw} onChangeText={(cw) => setF({ ...f, cw })} keyboardType="number-pad" testID="dc-cw" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Data frame (µs)" value={f.data} onChangeText={(data) => setF({ ...f, data })} keyboardType="number-pad" testID="dc-data" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Round ${s.index + 1}: ${round.idle} idle slots, then ${round.senders.map((i) => stations[i]!.name).join(' and ')} ${round.ok ? 'sends alone' : 'collide'}.`}
            >
              <Round r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="3" label="counter in an idle slot" />
              <LegendItem color={c.accent} mark="✓" label="success" />
              <LegendItem color={c.danger} mark="✗" label="collision" />
            </Row>
            <T variant="small" tone="muted" testID="dc-time">
              {`From ${round.start} to ${round.end} µs: DIFS ${DCF_TIMES.difs} + ${round.idle} × ${DCF_TIMES.slot} + data ${r.input.data} + SIFS ${DCF_TIMES.sifs} + ACK ${DCF_TIMES.ack}.`}
            </T>
            <StepControls s={s} note={round.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every round</T>
            <MonoTable
              label="Counters at the start of every round"
              header={['#', ...stations.map((x) => x.name), 'slots', 'result']}
              rows={r.rounds.map((x, k) => [String(k + 1), ...x.before.map((v) => (v === null ? '–' : String(v))), String(x.idle), x.ok ? `${stations[x.senders[0]!]!.name} ok` : 'collision'])}
              testID="dc-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'wait DIFS → count down in idle slots\n→ send at 0 → SIFS → ACK\nno ACK: CW ← min(2·CW + 1, 1023)'}
            </T>
            <T variant="small">A counter stops while the channel is busy and goes on later from the same value. So a station that has waited long gets its turn soon.</T>
            <T variant="small">SIFS is shorter than DIFS. The ACK therefore always goes first, before any new frame.</T>
            <T variant="small">Ethernet with CSMA/CD draws a number only after a collision. Wi-Fi draws one before, because a radio cannot listen while it sends.</T>
            <T variant="small">Long frames use the channel better: the waiting and the ACK cost the same for a short frame.</T>
            <T variant="caption" tone="faint">
              Times of 802.11a/g: slot 9 µs, SIFS 16 µs, DIFS 34 µs, ACK 44 µs. Every station hears every other one and always has its next frame ready. A collision is taken to cost as much time as a success. RTS/CTS, hidden stations, lost frames, the retry limit and the priorities of 802.11e are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dcf" />
      </Stack>
    </Screen>
  );
}
