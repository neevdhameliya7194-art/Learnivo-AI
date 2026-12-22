import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { combustProducts, parseCombust, showCombust, solveCombust, type CombustGas, type CombustMode, type CombustResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  mode: CombustMode;
  formula: string;
  c: string;
  h: string;
  o: string;
  s: string;
  n: string;
  excess: string;
}

const BLANK = { formula: 'CH4', c: '80', h: '5', o: '6', s: '1', n: '2' };
const EXAMPLES: (Form & { label: string })[] = [
  { ...BLANK, label: 'Petrol (octane)', mode: 'formula', formula: 'C8H18', excess: '20' },
  { ...BLANK, label: 'Natural gas (methane)', mode: 'formula', formula: 'CH4', excess: '0' },
  { ...BLANK, label: 'Ethanol', mode: 'formula', formula: 'C2H5OH', excess: '10' },
  { ...BLANK, label: 'Coal', mode: 'mass', excess: '40' },
];

/** Wet and dry percentages of each gas as bars. */
function Bars({ r, width }: { r: CombustResult; width: number }) {
  const { c } = useTheme();
  const rows = r.products.filter((p) => p.mol > 1e-12);
  const left = 44;
  const right = width - 54;
  const rowH = 46;
  const W = (v: number) => Math.max(1.5, v * (right - left));
  return (
    <Svg width={width} height={rows.length * rowH + 4}>
      {rows.map((p, i) => {
        const y = i * rowH + 4;
        return (
          <G key={p.gas}>
            <SvgText x={4} y={y + 22} fontSize={13} fontWeight="700" fill={c.text}>
              {p.gas}
            </SvgText>
            <Rect x={left} y={y} width={W(p.wet)} height={16} rx={3} fill={c.secondary} />
            <SvgText x={left + W(p.wet) + 6} y={y + 12} fontSize={11} fill={c.text}>
              {`${showCombust(Number((p.wet * 100).toPrecision(3)))}%`}
            </SvgText>
            {p.gas === 'H₂O' ? (
              <SvgText x={left} y={y + 31} fontSize={11} fill={c.text}>
                removed before a dry test
              </SvgText>
            ) : (
              <G>
                <Rect x={left} y={y + 19} width={W(p.dry)} height={16} rx={3} fill={c.accent} />
                <SvgText x={left + W(p.dry) + 6} y={y + 31} fontSize={11} fill={c.text}>
                  {`${showCombust(Number((p.dry * 100).toPrecision(3)))}%`}
                </SvgText>
              </G>
            )}
          </G>
        );
      })}
    </Svg>
  );
}

/** Dry CO₂ and O₂ against excess air: how a flue-gas test reveals the air supply. */
function AirCurve({ r, width }: { r: CombustResult; width: number }) {
  const { c } = useTheme();
  const left = 38;
  const right = width - 12;
  const top = 12;
  const h = 150;
  const end = Math.max(1, Math.ceil(r.input.excess * 1.25 * 2) / 2);
  const at = (x: number, gas: CombustGas) => combustProducts(r.input.mass, x).find((p) => p.gas === gas)!.dry;
  const xs = Array.from({ length: 61 }, (_, i) => (end * i) / 60);
  const peak = Math.ceil(Math.max(at(0, 'CO₂'), at(end, 'O₂')) * 20) / 20;
  const X = (x: number) => left + (x / end) * (right - left);
  const Y = (v: number) => top + h - (v / peak) * h;
  const path = (gas: CombustGas) => xs.map((x) => `${X(x).toFixed(1)},${Y(at(x, gas)).toFixed(1)}`).join(' ');
  const x = r.input.excess;
  return (
    <Svg width={width} height={top + h + 34}>
      {[0, 0.5, 1].map((q) => (
        <G key={q}>
          <Line x1={left} y1={Y(q * peak)} x2={right} y2={Y(q * peak)} stroke={c.text} strokeOpacity={q ? 0.18 : 1} strokeWidth={1} />
          <SvgText x={left - 6} y={Y(q * peak) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {`${showCombust(q * peak * 100)}%`}
          </SvgText>
        </G>
      ))}
      <Line x1={X(x)} y1={top} x2={X(x)} y2={Y(0)} stroke={c.warning} strokeWidth={1.6} strokeDasharray="4 3" />
      <Polyline points={path('CO₂')} fill="none" stroke={c.danger} strokeWidth={2.6} />
      <Polyline points={path('O₂')} fill="none" stroke={c.accent} strokeWidth={2.6} />
      <Circle cx={X(x)} cy={Y(at(x, 'CO₂'))} r={4.5} fill={c.danger} stroke={c.card} strokeWidth={1.5} />
      <Circle cx={X(x)} cy={Y(at(x, 'O₂'))} r={4.5} fill={c.accent} stroke={c.card} strokeWidth={1.5} />
      <SvgText x={left} y={top + h + 16} fontSize={10} fill={c.text}>
        0%
      </SvgText>
      <SvgText x={right} y={top + h + 16} fontSize={10} textAnchor="end" fill={c.text}>
        {`${end * 100}%`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={top + h + 28} fontSize={10} textAnchor="middle" fill={c.text}>
        excess air
      </SvgText>
    </Svg>
  );
}

export default function CombustLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCombust(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CombustResult>(() => solveCombust(parseCombust(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCombust(parsed.values));
  const r = last;
  const keys: (keyof Form)[] = ['mode', 'excess', ...(f.mode === 'formula' ? (['formula'] as const) : (['c', 'h', 'o', 's', 'n'] as const))];

  return (
    <Screen title="Combustion: air–fuel ratio" subtitle="How much air does a fuel need, and what leaves the chimney?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={keys.every((k) => f[k] === x[k])} onPress={() => setF(x)} testID={`cbs-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">The fuel is given as</T>
            <Row wrap gap={space.xs}>
              <Chip label="A formula" selected={f.mode === 'formula'} onPress={() => setF({ ...f, mode: 'formula' })} testID="cbs-mode-formula" />
              <Chip label="Percentages by mass" selected={f.mode === 'mass'} onPress={() => setF({ ...f, mode: 'mass' })} testID="cbs-mode-mass" />
            </Row>
            {f.mode === 'formula' ? (
              <Input label="Formula" value={f.formula} onChangeText={(formula) => setF({ ...f, formula })} autoCapitalize="characters" autoCorrect={false} testID="cbs-formula" />
            ) : (
              <>
                <Input label="Carbon C (%)" value={f.c} onChangeText={(v) => setF({ ...f, c: v })} keyboardType="decimal-pad" testID="cbs-c" />
                <Input label="Hydrogen H (%)" value={f.h} onChangeText={(v) => setF({ ...f, h: v })} keyboardType="decimal-pad" testID="cbs-h" />
                <Input label="Oxygen O (%)" value={f.o} onChangeText={(v) => setF({ ...f, o: v })} keyboardType="decimal-pad" testID="cbs-o" />
                <Input label="Sulphur S (%)" value={f.s} onChangeText={(v) => setF({ ...f, s: v })} keyboardType="decimal-pad" testID="cbs-s" />
                <Input label="Nitrogen N (%)" value={f.n} onChangeText={(v) => setF({ ...f, n: v })} keyboardType="decimal-pad" testID="cbs-n" />
              </>
            )}
            <Input label="Excess air (%)" value={f.excess} onChangeText={(excess) => setF({ ...f, excess })} keyboardType="decimal-pad" testID="cbs-excess" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cbs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="cbs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.equation ? (
              <T variant="smallStrong" testID="cbs-equation">
                {r.equation}
              </T>
            ) : null}
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cbs-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Flue gas by volume</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Flue gas by volume, wet and dry. ${r.products.filter((p) => p.mol > 1e-12).map((p) => `${p.gas}: ${showCombust(p.wet * 100)} percent wet${p.gas === 'H₂O' ? '' : `, ${showCombust(p.dry * 100)} percent dry`}`).join('; ')}.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Wet gas" />
              <LegendItem color={c.accent} mark="■" label="Dry gas (Orsat)" />
            </Row>
            <T variant="small" testID="cbs-mass">
              {`From 1 kg of fuel: ${r.products.filter((p) => p.mol > 1e-12).map((p) => `${showCombust(p.kg)} kg ${p.gas}`).join(', ')}${r.ash > 1e-9 ? `, and ${showCombust(r.ash)} kg ash or other matter` : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What a flue-gas test tells you</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel="Dry carbon dioxide and oxygen against excess air. Carbon dioxide falls from its highest value and oxygen rises from zero as excess air grows."
            >
              <AirCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="━" label="CO₂, dry" />
              <LegendItem color={c.accent} mark="━" label="O₂, dry" />
              <LegendItem color={c.warning} mark="┆" label="Your excess air" />
            </Row>
            <T variant="small">More air means less CO₂ and more O₂ in the dry gas, so a reading of either one gives the excess air. Extra air also carries heat up the chimney.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'C + O₂ → CO₂      1 kg C needs 8/3 kg O₂\n2H₂ + O₂ → 2H₂O   1 kg H needs 8 kg O₂\nS + O₂ → SO₂      1 kg S needs 1 kg O₂'}
            </T>
            <T variant="small">Oxygen already in the fuel is taken off what the air must supply.</T>
            <T variant="caption" tone="faint">
              Complete combustion only: no CO, soot or unburnt fuel, and no NOₓ. Air is 21% O₂ and 79% N₂ by volume with no moisture, and atomic masses are rounded (C 12, H 1, O 16, S 32, N 14), so the last digit can differ from tables that use 23% or 23.2% oxygen by mass.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="combust" />
      </Stack>
    </Screen>
  );
}
