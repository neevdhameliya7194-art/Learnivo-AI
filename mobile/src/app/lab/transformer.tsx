import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseTransformer, showTx, solveTransformer, txEfficiencyAt, type TxPf, type TxResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  rating: string;
  iron: string;
  copper: string;
  load: string;
  pf: string;
  reactance: string;
}
type Ex = { label: string; kind: TxPf; f: Fields };
const EXAMPLES: Ex[] = [
  { label: '50 kVA at half load', kind: 'lagging', f: { rating: '50', iron: '500', copper: '800', load: '50', pf: '0.8', reactance: '4' } },
  { label: '25 kVA, unity, full load', kind: 'unity', f: { rating: '25', iron: '350', copper: '400', load: '100', pf: '0.8', reactance: '3' } },
  { label: 'Leading load', kind: 'leading', f: { rating: '50', iron: '500', copper: '800', load: '100', pf: '0.8', reactance: '4' } },
  { label: 'Best at full load', kind: 'lagging', f: { rating: '100', iron: '1000', copper: '1000', load: '50', pf: '0.9', reactance: '5' } },
];
const KINDS: { id: TxPf; label: string }[] = [
  { id: 'lagging', label: 'Lagging' },
  { id: 'unity', label: 'Unity' },
  { id: 'leading', label: 'Leading' },
];
const keyOf = (kind: TxPf, f: Fields) => JSON.stringify([kind, f]);

/** Efficiency against load above; iron and copper losses against load below, crossing at the best load. */
function Curves({ r, width }: { r: TxResult; width: number }) {
  const { c } = useTheme();
  const pad = { l: 44, r: 12 };
  const h1 = { t: 12, b: 120 };
  const h2 = { t: 150, b: 250 };
  const height = 284;
  const span = Math.max(125, r.input.load * 1.15, r.xMax * 100 * 1.3);
  const px = (p: number) => pad.l + (p / span) * (width - pad.l - pad.r);
  const eff = (p: number) => txEfficiencyAt(r.input, p / 100);
  let lo = 100;
  for (let i = 1; i <= 50; i++) lo = Math.min(lo, eff((span * (0.1 + (0.9 * i) / 50))));
  const ylo = Math.max(0, Math.floor(lo - 1));
  const yhi = Math.min(100, Math.ceil(r.effMax + 0.5));
  const py1 = (e: number) => h1.b - ((e - ylo) / (yhi - ylo)) * (h1.b - h1.t);
  const effPath: string[] = [];
  for (let i = 1; i <= 160; i++) {
    const p = (span * i) / 160;
    const e = eff(p);
    if (e < ylo) continue;
    effPath.push(`${effPath.length === 0 ? 'M' : 'L'}${px(p).toFixed(1)},${py1(e).toFixed(1)}`);
  }
  const { iron, copper } = r.input;
  const lossTop = Math.max(iron, copper * (span / 100) ** 2) * 1.05;
  const py2 = (w: number) => h2.b - (w / lossTop) * (h2.b - h2.t);
  const cuPath: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const p = (span * i) / 120;
    cuPath.push(`${i === 0 ? 'M' : 'L'}${px(p).toFixed(1)},${py2(copper * (p / 100) ** 2).toFixed(1)}`);
  }
  const best = r.xMax * 100;
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={pad.l} y1={h1.b} x2={width - pad.r} y2={h1.b} stroke={c.text} strokeOpacity={0.4} />
        <Line x1={pad.l} y1={h1.t} x2={pad.l} y2={h1.b} stroke={c.text} strokeOpacity={0.4} />
        <SvgText x={pad.l - 4} y={h1.t + 8} fontSize={9} fill={c.text} textAnchor="end">
          {`${yhi}%`}
        </SvgText>
        <SvgText x={pad.l - 4} y={h1.b} fontSize={9} fill={c.text} textAnchor="end">
          {`${ylo}%`}
        </SvgText>
        <SvgText x={pad.l + 4} y={h1.t + 8} fontSize={9} fill={c.text}>
          Efficiency
        </SvgText>
        <Path d={effPath.join(' ')} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Circle cx={px(best)} cy={py1(r.effMax)} r={4.5} fill="none" stroke={c.accent} strokeWidth={2} />
        <Circle cx={px(r.input.load)} cy={py1(r.efficiency)} r={4.5} fill={c.text} />
      </G>
      <G>
        <Line x1={pad.l} y1={h2.b} x2={width - pad.r} y2={h2.b} stroke={c.text} strokeOpacity={0.4} />
        <Line x1={pad.l} y1={h2.t} x2={pad.l} y2={h2.b} stroke={c.text} strokeOpacity={0.4} />
        <SvgText x={pad.l - 4} y={py2(iron) + 3} fontSize={9} fill={c.text} textAnchor="end">
          {showTx(iron)}
        </SvgText>
        <SvgText x={pad.l - 4} y={h2.b} fontSize={9} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={pad.l + 4} y={h2.t + 8} fontSize={9} fill={c.text}>
          Losses (W)
        </SvgText>
        <Line x1={pad.l} y1={py2(iron)} x2={width - pad.r} y2={py2(iron)} stroke={c.secondary} strokeWidth={2.5} />
        <Path d={cuPath.join(' ')} stroke={c.warning} strokeWidth={2.5} fill="none" />
        <SvgText x={pad.l} y={h2.b + 14} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={width - pad.r} y={h2.b + 14} fontSize={9} fill={c.text} textAnchor="end">
          {`${showTx(span)}% load`}
        </SvgText>
      </G>
      <Line x1={px(best)} y1={h1.t} x2={px(best)} y2={h2.b} stroke={c.text} strokeDasharray="3 3" strokeOpacity={0.6} />
      <SvgText x={px(best)} y={h2.b + 28} fontSize={9} fill={c.text} textAnchor="middle">
        {`best ${showTx(best)}%`}
      </SvgText>
    </Svg>
  );
}

export default function TransformerLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<TxPf>(e0.kind);
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseTransformer(kind, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TxResult>(() => solveTransformer(parseTransformer(e0.kind, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTransformer(parsed.values));
  const r = last;
  const field = (key: keyof Fields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`tx-${key}`} />
    </View>
  );

  return (
    <Screen title="Transformer efficiency and regulation" subtitle="Efficiency at any load from the iron and copper losses, the load for maximum efficiency, and the voltage regulation." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keyOf(kind, f) === keyOf(e.kind, e.f)}
                  onPress={() => {
                    setKind(e.kind);
                    setF(e.f);
                  }}
                  testID={`tx-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('rating', 'Rating S (kVA)')}
              {field('iron', 'Iron loss Pi (W)')}
              {field('copper', 'Full-load copper loss Pcu (W)')}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.id} label={`${k.label} power factor`} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`tx-kind-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('load', 'Load (% of full load)')}
              {kind !== 'unity' ? field('pf', 'Power factor cos φ') : null}
              {field('reactance', 'Reactance %X')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'The iron loss comes from the open-circuit test and the full-load copper loss from the short-circuit test. %X is the leakage reactance as a percentage of rated voltage.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="tx-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Efficiency and losses against load</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Efficiency rises with load to ${showTx(r.effMax)} percent at ${showTx(r.xMax * 100)} percent load, where the copper loss curve crosses the constant iron loss of ${showTx(r.input.iron)} watts, then falls. At ${showTx(r.input.load)} percent load the efficiency is ${showTx(r.efficiency)} percent.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Efficiency (ring: the maximum)" />
              <LegendItem color={c.text} mark="●" label="Your load" />
              <LegendItem color={c.secondary} mark="━" label="Iron loss (constant)" />
              <LegendItem color={c.warning} mark="━" label="Copper loss x²Pcu" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'η = xS cos φ/(xS cos φ + Pi + x²Pcu). Iron loss is the same at every load; copper loss goes with the square of the load.'}</T>
            <T variant="small">{'Efficiency is greatest when copper loss equals iron loss, at x = √(Pi/Pcu) of full load. Distribution transformers are designed for the best efficiency below full load because they are lightly loaded much of the day.'}</T>
            <T variant="small">{'Regulation ≈ x(%R cos φ ± %X sin φ): + for lagging, − for leading. A leading load can make the regulation negative, so the secondary voltage rises on load.'}</T>
            <T variant="caption" tone="faint">
              {'A single-phase transformer with constant iron loss and the approximate regulation formula (the small second-order term is left out). All-day efficiency, three-phase banks, temperature effects on resistance and the exact equivalent-circuit solution are not covered. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="transformer" />
      </Stack>
    </Screen>
  );
}
