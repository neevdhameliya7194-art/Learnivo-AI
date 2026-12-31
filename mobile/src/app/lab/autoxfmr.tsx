import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { AUTOXFMR_EXAMPLES, fmtAutoXfmr, parseAutoXfmr, solveAutoXfmr, type AutoXfmrResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { v1: string; v2: string; kva: string; turns: string };

/** Half-circle turns down a vertical line from y0 to y1. */
function coil(x: number, y0: number, y1: number): string {
  const n = Math.max(1, Math.round((y1 - y0) / 14));
  const h = (y1 - y0) / n;
  return `M${x},${y0} ${Array.from({ length: n }, () => `a${h / 2},${h / 2} 0 0 1 0,${h}`).join(' ')}`;
}

function Winding({ r, width }: { r: AutoXfmrResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const f = fmtAutoXfmr;
  const [top, bottom] = [34, 214];
  // Drawn to scale, but never so thin that the labels meet.
  const tap = bottom - Math.min(0.8, Math.max(0.2, r.saved)) * (bottom - top);
  const [left, x, right] = [w * 0.24, w * 0.5, w * 0.76];
  const [supply, load] = r.stepUp ? [tap, top] : [top, tap];
  const { v1, v2 } = r.input;
  const [i1, i2] = r.stepUp ? [r.il, r.ih] : [r.ih, r.il];
  const side = (at: number, y: number, anchor: 'start' | 'end', lines: string[]) =>
    lines.map((t, i) => (
      <SvgText key={t} x={at} y={(y + bottom) / 2 - 8 + i * 17} fontSize={12} fontWeight={i ? '400' : '700'} textAnchor={anchor} fill={c.text}>
        {t}
      </SvgText>
    ));
  return (
    <Svg width={w} height={250}>
      <G>
        <Path d={`M${x},${supply} H${left} M${x},${bottom} H${left}`} stroke={c.textMuted} strokeWidth={1.8} fill="none" />
        <Path d={`M${x},${load} H${right} M${x},${bottom} H${right}`} stroke={c.textMuted} strokeWidth={1.8} fill="none" />
        <Path d={coil(x, top, tap)} stroke={c.warning} strokeWidth={3} fill="none" />
        <Path d={coil(x, tap, bottom)} stroke={c.secondary} strokeWidth={3} fill="none" />
        {[
          [left, supply],
          [left, bottom],
          [right, load],
          [right, bottom],
          [x, tap],
        ].map(([cx, cy], i) => (
          <Circle key={i} cx={cx} cy={cy} r={4} fill={c.text} />
        ))}
        {side(left - 8, supply, 'end', ['supply', `${f(v1)} V`, `${f(i1)} A`])}
        {side(right + 8, load, 'start', ['load', `${f(v2)} V`, `${f(i2)} A`])}
        <SvgText x={x + 14} y={(top + tap) / 2 + 4} fontSize={12} fill={c.text}>
          {`${f(r.ih)} A`}
        </SvgText>
        <SvgText x={x + 14} y={(tap + bottom) / 2 + 4} fontSize={12} fill={c.text}>
          {`${f(r.shared)} A`}
        </SvgText>
        <SvgText x={x} y={238} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          {`${f(r.input.turns)} turns in all`}
        </SvgText>
      </G>
    </Svg>
  );
}

function PowerBar({ r, width }: { r: AutoXfmrResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const cut = r.saved * w;
  return (
    <Svg width={w} height={30}>
      <G>
        <Rect x={1} y={3} width={Math.max(0, cut - 2)} height={24} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1.5} />
        <Rect x={cut} y={3} width={Math.max(0, w - cut - 1)} height={24} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ v1: e.v1, v2: e.v2, kva: e.kva, turns: e.turns });
const START = pickFields(AUTOXFMR_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'v1', label: 'Supply, V' },
  { key: 'v2', label: 'Load, V' },
  { key: 'kva', label: 'Load, kVA' },
  { key: 'turns', label: 'Turns in all' },
];

export default function AutoXfmrLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseAutoXfmr(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AutoXfmrResult>(() => solveAutoXfmr(parseAutoXfmr(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAutoXfmr(parsed.values));
  const r = last;
  const f = fmtAutoXfmr;
  const { kva } = r.input;

  return (
    <Screen title="Autotransformer" subtitle="One winding with a tap does the work of two. See what each part carries and how much copper that saves." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {AUTOXFMR_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`ax-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`ax-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ax-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ax-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The winding</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One winding of ${f(r.input.turns)} turns with a tap. The part above the tap has ${f(r.seriesTurns)} turns and carries ${f(r.ih)} A. The part below has ${f(r.sharedTurns)} turns and carries ${f(r.shared)} A.`}
              style={{ alignItems: 'center' }}
            >
              <Winding r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="1" label={`own part, ${f(r.seriesTurns)} turns`} />
              <LegendItem color={c.secondary} mark="2" label={`shared part, ${f(r.sharedTurns)} turns`} />
            </Row>
            <T variant="h3">{`How the ${f(kva)} kVA get across`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${f(r.conducted)} kVA go straight through the wire and ${f(r.induced)} kVA through the magnetic field.`} style={{ alignItems: 'center' }}>
              <PowerBar r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="→" label={`through the wire: ${f(r.conducted)} kVA`} />
              <LegendItem color={c.secondary} mark="~" label={`through the field: ${f(r.induced)} kVA`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="ax-currents">{`1. Line currents: ${f(kva * 1000)} ÷ ${f(r.vh)} = ${f(r.ih)} A on the ${f(r.vh)} V side, ${f(kva * 1000)} ÷ ${f(r.vl)} = ${f(r.il)} A on the ${f(r.vl)} V side.`}</T>
            <T variant="small" testID="ax-shared">{`2. The shared part carries the difference: ${f(r.il)} − ${f(r.ih)} = ${f(r.shared)} A.`}</T>
            <T variant="small" testID="ax-balance">{`3. Check: the ampere-turns balance. ${f(r.seriesTurns)} × ${f(r.ih)} = ${f(r.seriesTurns * r.ih)} and ${f(r.sharedTurns)} × ${f(r.shared)} = ${f(r.sharedTurns * r.shared)}.`}</T>
            <T variant="small" testID="ax-copper">{`4. Copper against two windings: 1 − ${f(r.vl)} ÷ ${f(r.vh)} = ${f(r.copper)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'copper saved = VL ÷ VH\nthrough the field = S(1 − VL ÷ VH)'}
            </T>
            <T variant="small">{'The closer the two voltages, the smaller the machine. That is why autotransformers start motors and link grids such as 400 kV and 220 kV.'}</T>
            <T variant="small">{'The two sides share a wire, so there is no isolation. If the shared part breaks, the load can get the full high voltage. Never use one to feed a 12 V toy from the mains.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: an ideal transformer with no losses, no magnetising current and the same current density in every wire. The coil in the picture is not drawn to scale when the voltages are far apart.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="autoxfmr" />
      </Stack>
    </Screen>
  );
}
