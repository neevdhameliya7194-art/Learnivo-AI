import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { FLASHADC_EXAMPLES, fmtFlashAdc, parseFlashAdc, solveFlashAdc, type FlashAdcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { bits: string; vref: string; vin: string; wrong: string };

const W = 300;

/** The resistor ladder with one comparator per tap, highest threshold at the top. */
function Ladder({ r }: { r: FlashAdcResult }) {
  const { c } = useTheme();
  const n = r.comparators.length;
  const rowH = n > 7 ? 24 : 32;
  const top = 20 + rowH / 2;
  const h = top + n * rowH + rowH / 2 + 20;
  const y = (k: number) => top + (n - k) * rowH + rowH / 2;
  const xL = 74;
  const xC = 140;
  const railY = y(n) - rowH;
  const groundY = y(1) + rowH;
  // Vin on the ladder's own scale: taps are evenly spaced, one step per resistor.
  const vinY = groundY - (r.input.vin / r.lsb) * rowH;
  return (
    <Svg width={W} height={h}>
      <G>
        <Line x1={xL} y1={railY} x2={xL} y2={groundY} stroke={c.textFaint} strokeWidth={2} />
        <SvgText x={xL} y={railY - 6} fontSize={11} textAnchor="middle" fill={c.text}>
          {`Vref ${fmtFlashAdc(r.input.vref)} V`}
        </SvgText>
        <SvgText x={xL} y={groundY + 14} fontSize={11} textAnchor="middle" fill={c.text}>
          0 V
        </SvgText>
        <Line x1={xL - 14} y1={vinY} x2={xC - 8} y2={vinY} stroke={c.secondary} strokeWidth={2} strokeDasharray="4 3" />
        <Rect x={xL - 4} y={railY + rowH / 2 - 6} width={8} height={12} fill={c.card} stroke={c.textMuted} strokeWidth={1.5} />
        {r.comparators.map((x) => {
          const cy = y(x.k);
          const half = rowH / 2 - 3;
          return (
            <G key={x.k}>
              <Rect x={xL - 4} y={cy + rowH / 2 - 6} width={8} height={12} fill={c.card} stroke={c.textMuted} strokeWidth={1.5} />
              <Line x1={xL} y1={cy} x2={xC} y2={cy} stroke={c.textFaint} strokeWidth={1} />
              <SvgText x={xL - 10} y={cy + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
                {`${fmtFlashAdc(x.threshold)} V`}
              </SvgText>
              <Polygon points={`${xC},${cy - half} ${xC + 34},${cy} ${xC},${cy + half}`} fill={x.out ? c.accent : c.card} fillOpacity={x.out ? 0.3 : 1} stroke={x.wrong ? c.danger : x.out ? c.accent : c.textFaint} strokeWidth={x.wrong ? 2.5 : 1.5} />
              <SvgText x={xC + 10} y={cy + 4} fontSize={10} textAnchor="middle" fill={c.text}>
                {String(x.k)}
              </SvgText>
              <Line x1={xC + 34} y1={cy} x2={xC + 62} y2={cy} stroke={x.out ? c.accent : c.textFaint} strokeWidth={x.out ? 2 : 1} />
              <SvgText x={xC + 74} y={cy + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(x.out)}
              </SvgText>
              {x.wrong ? (
                <SvgText x={xC + 88} y={cy + 4} fontSize={10} fill={c.danger}>
                  misreads
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const E0 = FLASHADC_EXAMPLES[0];
const solve = (f: Fields) => {
  const v = parseFlashAdc(f.bits, f.vref, f.vin, f.wrong);
  return v.values ? { r: solveFlashAdc(v.values) } : { error: v.error };
};

export default function FlashAdcLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>({ bits: E0.bits, vref: E0.vref, vin: E0.vin, wrong: E0.wrong });
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FlashAdcResult>(() => solve({ bits: E0.bits, vref: E0.vref, vin: E0.vin, wrong: E0.wrong }).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtFlashAdc;

  return (
    <Screen title="Flash ADC" subtitle="One comparator for every step: the whole conversion happens at once, and the outputs rise like a thermometer." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FLASHADC_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={f.bits === e.bits && f.vref === e.vref && f.vin === e.vin && f.wrong === e.wrong}
                  onPress={() => setF({ bits: e.bits, vref: e.vref, vin: e.vin, wrong: e.wrong })}
                  testID={`fa-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 90, flexGrow: 1 }}>
                <Input label="Bits (2 to 4)" value={f.bits} onChangeText={(v) => setF({ ...f, bits: v })} keyboardType="number-pad" testID="fa-bits" />
              </View>
              <View style={{ flexBasis: 90, flexGrow: 1 }}>
                <Input label="Vref (V)" value={f.vref} onChangeText={(v) => setF({ ...f, vref: v })} keyboardType="decimal-pad" testID="fa-vref" />
              </View>
              <View style={{ flexBasis: 90, flexGrow: 1 }}>
                <Input label="Vin (V)" value={f.vin} onChangeText={(v) => setF({ ...f, vin: v })} keyboardType="decimal-pad" testID="fa-vin" />
              </View>
            </Row>
            <Input label="Comparators that misread (optional, 1 = lowest)" value={f.wrong} onChangeText={(v) => setF({ ...f, wrong: v })} testID="fa-wrong" />
            {now.error ? (
              <T variant="small" tone="danger" testID="fa-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="fa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="fa-range">
              {`Code ${r.binary} stands for every input from ${fm(r.from)} V to ${fm(r.to)} V. Read as the middle, ${fm((r.from + r.to) / 2)} V, the quantisation error is ${fm(r.error)} V (at most ±${fm(r.lsb / 2)} V).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Ladder and comparators</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.levels} equal resistors from ${fm(r.input.vref)} volts to 0 make ${r.comparators.length} thresholds. Comparator outputs from the highest to the lowest: ${r.thermometer.split('').join(' ')}.`}
              style={{ alignItems: 'center' }}
            >
              <Ladder r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="- -" label={`Vin = ${fm(r.input.vin)} V`} />
              <LegendItem color={c.accent} mark="1" label="comparator reads 1" />
              {r.input.wrong.length ? <LegendItem color={c.danger} mark="!" label="misreads" /> : null}
            </Row>
            <T variant="small" testID="fa-thermo">
              {`Thermometer code, highest first: ${r.thermometer}. Priority encoder (highest 1): ${r.priorityCode}. Counting the 1s: ${r.countCode}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each extra bit costs</T>
            <MonoTable
              label="Resistors, comparators and step size for 2 to 8 bits"
              header={['Bits', 'Resistors', 'Comparators', 'Step (V)']}
              rows={[2, 3, 4, 6, 8].map((b) => [String(b), String(2 ** b), String(2 ** b - 1), fm(r.input.vref / 2 ** b)])}
              testID="fa-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'n bits need 2ⁿ equal resistors and 2ⁿ − 1 comparators. Threshold k is k × Vref ÷ 2ⁿ, and one step (LSB) is Vref ÷ 2ⁿ.'}</T>
            <T variant="small">{'All comparators decide together, so this is the fastest kind of converter: one step, whatever the number of bits. The price is that every extra bit roughly doubles the comparators.'}</T>
            <T variant="small">{'A comparator that misreads can leave a 0 below a 1, called a bubble. A priority encoder trusts the highest 1, so a false 1 near the top gives a large error. Counting the 1s is never wrong by more than the number of bad comparators.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 2 to 4 bits, inputs from 0 to Vref only, and equal resistors (no half-step offset at the bottom of the ladder, which some designs add). Comparator offset, noise and delay are not modelled; a misread is simply an inverted output.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="flashadc" />
      </Stack>
    </Screen>
  );
}
