import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseMaxMin, showMaxMin, solveMaxMin, type MaxMinResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; capacity: string; demands: string; weights: string; weighted: boolean }[] = [
  { label: '10 shared by 4', capacity: '10', demands: '2, 2.6, 4, 5', weights: '1, 1, 1, 1', weighted: false },
  { label: 'Weighted 16', capacity: '16', demands: '4, 2, 10, 4', weights: '2.5, 4, 0.5, 1', weighted: true },
  { label: 'Everything fits', capacity: '20', demands: '3, 5, 4', weights: '1, 1, 1', weighted: false },
  { label: 'One heavy flow', capacity: '100', demands: '10, 15, 20, 90, 25', weights: '1, 1, 1, 1, 1', weighted: false },
];

const MODES: { weighted: boolean; label: string }[] = [
  { weighted: false, label: 'Plain max-min' },
  { weighted: true, label: 'Weighted' },
];

/** Bars of demand (outline) and fair share (filled), the water level, and the proportional split. */
function ShareBars({ r, width }: { r: MaxMinResult; width: number }) {
  const { c } = useTheme();
  const { demands, weights, capacity } = r.input;
  const n = demands.length;
  const top = 22;
  const plotH = 170;
  const left = 40;
  const plotW = width - left - 12;
  const max = Math.max(...demands, ...r.alloc) * 1.1;
  const yOf = (v: number) => top + plotH - (v / max) * plotH;
  const slot = plotW / n;
  const barW = Math.min(46, slot * 0.6);
  return (
    <Svg width={width} height={top + plotH + 40}>
      <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
      <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeWidth={1} />
      <SvgText x={left - 4} y={top + 4} fontSize={9} textAnchor="end" fill={c.text}>
        {showMaxMin(max)}
      </SvgText>
      <SvgText x={left - 4} y={top + plotH} fontSize={9} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <SvgText x={left + 4} y={top - 8} fontSize={10} fill={c.text}>
        {`share of a ${showMaxMin(capacity)} link`}
      </SvgText>
      {r.level !== null && !r.input.weighted ? (
        <G>
          <Line x1={left} y1={yOf(r.level)} x2={left + plotW} y2={yOf(r.level)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
          <SvgText x={left + plotW} y={yOf(r.level) - 4} fontSize={10} textAnchor="end" fill={c.text}>
            {`water level ${showMaxMin(r.level)}`}
          </SvgText>
        </G>
      ) : null}
      {demands.map((d, i) => {
        const x = left + slot * i + (slot - barW) / 2;
        const capped = r.alloc[i]! < d - 1e-9;
        return (
          <G key={i}>
            <Rect x={x} y={yOf(r.alloc[i]!)} width={barW} height={top + plotH - yOf(r.alloc[i]!)} fill={capped ? c.secondary : c.accent} fillOpacity={0.45} stroke={capped ? c.secondary : c.accent} strokeWidth={1.5} />
            <Rect x={x} y={yOf(d)} width={barW} height={top + plotH - yOf(d)} fill="none" stroke={c.text} strokeWidth={1} strokeDasharray="3 3" />
            {r.level !== null && r.input.weighted && capped ? <Line x1={x - 4} y1={yOf(weights[i]! * r.level)} x2={x + barW + 4} y2={yOf(weights[i]! * r.level)} stroke={c.secondary} strokeWidth={2} /> : null}
            <Circle cx={x + barW / 2} cy={yOf(r.proportional[i]!)} r={3.5} fill={c.warning} />
            <SvgText x={x + barW / 2} y={Math.min(yOf(d), yOf(r.alloc[i]!)) - 5} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {showMaxMin(r.alloc[i]!)}
            </SvgText>
            <SvgText x={x + barW / 2} y={top + plotH + 14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {r.names[i]}
            </SvgText>
            <SvgText x={x + barW / 2} y={top + plotH + 27} fontSize={9} textAnchor="middle" fill={c.text}>
              {r.input.weighted ? `asks ${showMaxMin(d)}, w ${showMaxMin(weights[i]!)}` : `asks ${showMaxMin(d)}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function MaxMinLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [capacity, setCapacity] = useState(e0.capacity);
  const [demands, setDemands] = useState(e0.demands);
  const [weights, setWeights] = useState(e0.weights);
  const [weighted, setWeighted] = useState(e0.weighted);
  const [width, setWidth] = useState(320);
  const parsed = parseMaxMin(capacity, demands, weights, weighted);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MaxMinResult>(() => solveMaxMin(parseMaxMin(e0.capacity, e0.demands, e0.weights, e0.weighted).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMaxMin(parsed.values));
  const r = last;

  return (
    <Screen title="Max-min fair sharing" subtitle="Share one link between flows that ask for different rates: progressive filling, weights and Jain's fairness index." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={capacity === x.capacity && demands === x.demands && weighted === x.weighted && (!x.weighted || weights === x.weights)}
                  onPress={() => {
                    setCapacity(x.capacity);
                    setDemands(x.demands);
                    setWeights(x.weights);
                    setWeighted(x.weighted);
                  }}
                  testID={`mm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.label} label={m.label} selected={weighted === m.weighted} onPress={() => setWeighted(m.weighted)} testID={`mm-mode-${m.weighted ? 'weighted' : 'plain'}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Link capacity" value={capacity} onChangeText={setCapacity} keyboardType="decimal-pad" testID="mm-capacity" />
              </View>
              <View style={{ flex: 2, minWidth: 180 }}>
                <Input label="Demands of flows A, B, C, …" value={demands} onChangeText={setDemands} testID="mm-demands" />
              </View>
            </Row>
            {weighted ? <Input label="Weights, one per flow" value={weights} onChangeText={setWeights} testID="mm-weights" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="mm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Demands and fair shares</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of ${r.names.length} flows sharing a link of capacity ${showMaxMin(r.input.capacity)}. ${r.names.map((nm, i) => `${nm} asks for ${showMaxMin(r.input.demands[i]!)} and gets ${showMaxMin(r.alloc[i]!)}`).join('; ')}.`}
            >
              <ShareBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Gets its whole demand" />
              <LegendItem color={c.secondary} mark="▮" label="Capped at the fair level" />
              <LegendItem color={c.text} mark="┆" label="Demand" />
              <LegendItem color={c.warning} mark="●" label="Split in proportion to demand" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Max-min fairness: small demands are met in full, and whatever is left is split equally among the rest. No flow can get more without taking from a flow that already has less.'}</T>
            <T variant="small">{'Progressive filling: give everyone the same share, retire anyone whose demand fits, share out the leftover again. With weights, each flow gets weight × the share per unit of weight.'}</T>
            <T variant="small">{"Jain's index (Σx)²/(n Σx²) runs from 1/n (one flow takes everything) to 1 (equal shares). Max-min shares are fair to the demands, so their index can still be below 1."}</T>
            <T variant="caption" tone="faint">
              {'One link, fixed demands and no packet-level effects: real schedulers (fair queueing, weighted fair queueing) approach these shares over time, and a network of several links needs the same filling done link by link with the tightest link first.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="maxmin" />
      </Stack>
    </Screen>
  );
}
