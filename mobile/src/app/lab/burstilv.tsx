import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BURSTILV_EXAMPLES, parseBurstIlv, solveBurstIlv, type BurstIlvFields, type BurstIlvResult, type BurstIlvSide } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const COL = 24;
const ROW = 25;

/** The codewords as rows; the number in a cell is its place in the queue to be sent. */
function Grid({ r, side }: { r: BurstIlvResult; side: BurstIlvSide }) {
  const { c } = useTheme();
  const { length, start, burst, repairs } = r.input;
  return (
    <Svg width={length * COL + 34} height={side.order.length * ROW + 4}>
      <G>
        {side.order.map((row, i) => {
          const ok = side.errors[i]! <= repairs;
          return (
            <G key={i}>
              {row.map((k, j) => {
                const hit = k >= start && k < start + burst;
                const [x, y] = [2 + j * COL, 2 + i * ROW];
                return (
                  <G key={k}>
                    <Rect x={x} y={y} width={COL - 2} height={ROW - 2} rx={3} fill={hit ? c.danger : c.secondary} fillOpacity={hit ? 0.25 : 0.1} stroke={hit ? c.danger : c.textMuted} strokeWidth={hit ? 2 : 0.8} />
                    <SvgText x={x + (COL - 2) / 2} y={y + 16} fontSize={11} fontWeight={hit ? '700' : '400'} textAnchor="middle" fill={c.text}>
                      {k}
                    </SvgText>
                  </G>
                );
              })}
              <Path d={ok ? 'M 0 6 l 4 5 l 9 -11' : 'M 1 0 l 11 11 M 12 0 l -11 11'} transform={`translate(${length * COL + 12}, ${i * ROW + 8})`} fill="none" stroke={ok ? c.success : c.danger} strokeWidth={2.5} />
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = BURSTILV_EXAMPLES[0]!.fields;

export default function BurstIlvLab() {
  const { c } = useTheme();
  const [t, setT] = useState<BurstIlvFields>(START);
  const parsed = parseBurstIlv(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BurstIlvResult>(() => solveBurstIlv(parseBurstIlv(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBurstIlv(parsed.values));
  const r = last;
  const { rows, repairs, burst } = r.input;
  const field = (key: keyof BurstIlvFields, label: string) => (
    <View style={{ flexBasis: 130, flexGrow: 1 }}>
      <Input label={label} value={t[key]} onChangeText={(x) => setT({ ...t, [key]: x })} keyboardType="number-pad" testID={`bil-${key}`} />
    </View>
  );
  const picture = (side: BurstIlvSide, title: string, id: string) => (
    <Card>
      <Stack gap={space.sm}>
        <T variant="h3">{title}</T>
        <View accessible accessibilityRole="image" accessibilityLabel={`${title}. Errors in each codeword: ${side.errors.join(', ')}.`} style={{ alignItems: 'center' }}>
          <Grid r={r} side={side} />
        </View>
        <T variant="small" testID={`bil-${id}`}>
          {`Errors in each codeword: ${side.errors.join(', ')}. The code repairs ${repairs}, so any burst of up to ${side.safe} ${side.safe === 1 ? 'symbol' : 'symbols'} is harmless.`}
        </T>
      </Stack>
    </Card>
  );

  return (
    <Screen title="Interleaving" subtitle="Do not let one scratch or fade ruin a whole codeword." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BURSTILV_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`bil-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('rows', 'Codewords (rows)')}
              {field('length', 'Symbols in each')}
              {field('repairs', 'Errors repaired')}
              {field('start', 'Burst starts at')}
              {field('burst', 'Burst length')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bil-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bil-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="■" label="hit by the burst" />
              <LegendItem color={c.secondary} mark="1" label="order of sending" />
            </Row>
          </Stack>
        </Card>

        {picture(r.plain, 'Sent row by row', 'plain')}
        {picture(r.mixed, 'Interleaved: sent column by column', 'mixed')}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The price</T>
            <T variant="small" testID="bil-delay">
              {`The sender must fill all ${rows} × ${r.input.length} = ${r.total} places before the columns can go out, and the receiver must fill them again before it can decode. That is a delay of about 2 × ${r.total} = ${2 * r.total} symbol times. No symbol is added, so the data rate stays the same.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'write by rows, send by columns\nsafe burst = rows × errors repaired'}
            </T>
            <T variant="small">{'Interleaving repairs nothing by itself. It turns one long burst into many single errors, which the code can handle.'}</T>
            <T variant="small">{`More rows stand longer bursts but wait longer: fine for a disc or a video, bad for a phone call.`}</T>
            <T variant="caption" tone="faint">
              {`One burst in a block (here ${burst}) and no other errors. A codeword with more errors than the code repairs counts as lost. Real systems often use convolutional interleavers, which need about half the delay.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="burstilv" />
      </Stack>
    </Screen>
  );
}
