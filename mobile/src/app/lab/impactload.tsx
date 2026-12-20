import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtImpactLoad, parseImpactLoad, solveImpactLoad, type ImpactLoadResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { W: string; h: string; A: string; L: string; E: string; sy: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Textbook: 100 N falls 20 mm', f: { W: '100', h: '20', A: '150', L: '1500', E: '200', sy: '250' } },
  { label: 'Sudden load, h = 0', f: { W: '20000', h: '0', A: '400', L: '2000', E: '200', sy: '250' } },
  { label: 'Heavy drop, yields', f: { W: '5000', h: '50', A: '100', L: '1000', E: '200', sy: '250' } },
  { label: 'Long copper rod', f: { W: '500', h: '100', A: '300', L: '3000', E: '110', sy: '200' } },
];

const f4 = fmtImpactLoad;

/** A bar hanging from a support with a collar at the bottom and the weight held h above it. */
function BarPicture({ r, width }: { r: ImpactLoadResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 230;
  const x = w * 0.38;
  const top = 18;
  const barBottom = 150;
  // The extension is far too small to draw to scale, so it is shown as a fixed, labelled band.
  const stretch = 14;
  const gap = r.input.h > 0 ? 50 : 0;
  const weightTop = barBottom - gap - 24;
  return (
    <Svg width={w} height={h}>
      <Rect x={x - 60} y={top - 10} width={120} height={10} fill={c.text} fillOpacity={0.55} />
      <G>
        <Rect x={x - 5} y={top} width={10} height={barBottom - top} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.5} />
        <Rect x={x - 5} y={barBottom} width={10} height={stretch} fill={c.danger} fillOpacity={0.3} stroke={c.danger} strokeWidth={1.2} strokeDasharray="3 2" />
        <Rect x={x - 22} y={barBottom + stretch} width={44} height={8} fill={c.text} fillOpacity={0.7} />
      </G>
      <G>
        <Rect x={x - 38} y={weightTop} width={76} height={24} fill={c.warning} fillOpacity={0.35} stroke={c.warning} strokeWidth={2} />
        <SvgText x={x} y={weightTop + 16} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {`W ${f4(r.input.W)} N`}
        </SvgText>
      </G>
      {gap ? (
        <G>
          <Line x1={x + 46} y1={weightTop + 24} x2={x + 46} y2={barBottom} stroke={c.accent} strokeWidth={2} />
          <Path d={`M ${x + 41} ${barBottom - 8} L ${x + 46} ${barBottom} L ${x + 51} ${barBottom - 8} Z`} fill={c.accent} />
          <SvgText x={x + 54} y={(weightTop + 24 + barBottom) / 2 + 4} fontSize={10} fontWeight="bold" fill={c.text}>
            {`h ${f4(r.input.h)} mm`}
          </SvgText>
        </G>
      ) : (
        <SvgText x={x + 44} y={weightTop + 16} fontSize={10} fontWeight="bold" fill={c.text}>
          h = 0 (sudden)
        </SvgText>
      )}
      <Line x1={x + 34} y1={barBottom} x2={x + 34} y2={barBottom + stretch} stroke={c.danger} strokeWidth={2} />
      <SvgText x={x + 42} y={barBottom + stretch / 2 + 8} fontSize={10} fontWeight="bold" fill={c.text}>
        {`δ ${f4(r.dImpact)} mm`}
      </SvgText>
      <Line x1={x - 40} y1={top} x2={x - 40} y2={barBottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={x - 44} y={(top + barBottom) / 2} fontSize={10} textAnchor="end" fill={c.text}>
        {`L ${f4(r.input.L)} mm`}
      </SvgText>
      <SvgText x={x - 44} y={(top + barBottom) / 2 + 14} fontSize={10} textAnchor="end" fill={c.text}>
        {`A ${f4(r.input.A)} mm²`}
      </SvgText>
      <SvgText x={w / 2} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
        {`U = W(h + δ) = ${f4(r.energy)} J`}
      </SvgText>
    </Svg>
  );
}

/** Bars for the gradual, sudden and impact stress against the yield stress. */
function StressBars({ r, width }: { r: ImpactLoadResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 190;
  const left = 82;
  const right = w - 16;
  const rows = [
    { label: 'gradual W/A', v: r.sGradual, color: c.secondary },
    { label: 'sudden 2W/A', v: r.sSudden, color: c.accent },
    { label: r.input.h > 0 ? 'impact' : 'impact (h = 0)', v: r.sImpact, color: c.warning },
  ];
  const max = Math.max(r.sImpact, r.input.sy) * 1.1;
  const X = (v: number) => left + (v / max) * (right - left);
  return (
    <Svg width={w} height={h}>
      {rows.map((row, k) => {
        const y = 16 + k * 44;
        return (
          <G key={row.label}>
            <SvgText x={left - 6} y={y + 15} fontSize={10} textAnchor="end" fill={c.text}>
              {row.label}
            </SvgText>
            <Rect x={left} y={y} width={Math.max(2, X(row.v) - left)} height={22} fill={row.color} fillOpacity={0.45} stroke={row.color} strokeWidth={1.5} />
            <SvgText x={Math.min(X(row.v) + 4, right - 60)} y={y + 15} fontSize={10} fontWeight="bold" fill={c.text}>
              {`${f4(row.v)} MPa`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={X(r.input.sy)} y1={8} x2={X(r.input.sy)} y2={h - 30} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" />
      <SvgText x={Math.min(X(r.input.sy), right - 4)} y={h - 16} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        {`yield ${f4(r.input.sy)} MPa`}
      </SvgText>
      <Line x1={left} y1={8} x2={left} y2={h - 30} stroke={c.textMuted} strokeWidth={1} />
    </Svg>
  );
}

export default function ImpactLoadLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseImpactLoad(f.W, f.h, f.A, f.L, f.E, f.sy);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ImpactLoadResult>(() => solveImpactLoad(parseImpactLoad(e0.f.W, e0.f.h, e0.f.A, e0.f.L, e0.f.E, e0.f.sy).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveImpactLoad(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 110, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={testID} />
    </View>
  );

  return (
    <Screen title="Strain energy and impact loading" subtitle="A weight dropped onto a collar at the end of a bar: the stress when the load is applied gradually, suddenly or by impact, the extension and the energy stored." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`il-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Load W (N)', 'W', 'il-w')}
              {field('Drop height h (mm)', 'h', 'il-h')}
              {field('Area A (mm²)', 'A', 'il-a')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Length L (mm)', 'L', 'il-l')}
              {field('Young’s modulus E (GPa)', 'E', 'il-e')}
              {field('Yield stress (MPa)', 'sy', 'il-sy')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="il-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="il-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The bar and the falling weight</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A bar ${f4(r.input.L)} mm long hangs from a support. A weight of ${f4(r.input.W)} N ${r.input.h > 0 ? `falls ${f4(r.input.h)} mm onto` : 'is released at'} the collar at its lower end and stretches it by ${f4(r.dImpact)} mm.`}
              style={{ alignItems: 'center' }}
            >
              <BarPicture r={r} width={width} />
            </View>
            <T variant="caption" tone="muted">The extension δ is far smaller than the bar, so it is drawn larger than scale.</T>
            <T variant="h3">Three ways to apply the same load</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stress applied gradually ${f4(r.sGradual)} MPa, suddenly ${f4(r.sSudden)} MPa, by impact ${f4(r.sImpact)} MPa, against a yield stress of ${f4(r.input.sy)} MPa.`}
              style={{ alignItems: 'center' }}
            >
              <StressBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="gradual" />
              <LegendItem color={c.accent} mark="■" label="sudden" />
              <LegendItem color={c.warning} mark="■" label="impact" />
              <LegendItem color={c.danger} mark="- -" label="yield stress" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Impact loading working"
              header={['Quantity', 'Value']}
              rows={[
                ['Gradual stress W/A (MPa)', f4(r.sGradual)],
                ['Sudden stress 2W/A (MPa)', f4(r.sSudden)],
                ['Impact stress (MPa)', f4(r.sImpact)],
                ['Estimate √(2EWh/(AL)) (MPa)', f4(r.sApprox)],
                ['Impact factor σ ÷ (W/A)', f4(r.impactFactor)],
                ['Extension, gradual (mm)', f4(r.dGradual)],
                ['Extension, impact (mm)', f4(r.dImpact)],
                ['Strain energy U (J)', f4(r.energy)],
                ['Work W(h + δ) (J)', f4(r.work)],
                ['Proof resilience (J)', f4(r.proof)],
                ['Modulus of resilience (MJ/m³)', f4(r.modulus)],
                ['Highest safe drop (mm)', f4(r.hMax)],
              ]}
              testID="il-working"
            />
            <T variant="small" testID="il-approx">
              {r.input.h === 0
                ? 'With h = 0 the estimate √(2EWh/(AL)) gives 0, which is why it must not be used for a sudden load.'
                : `The estimate √(2EWh/(AL)) ignores δ next to h: here it gives ${f4(r.sApprox)} MPa, ${f4(Math.abs((r.sApprox - r.sImpact) / r.sImpact) * 100)}% below the exact ${f4(r.sImpact)} MPa.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The energy the weight loses, W(h + δ), is stored in the bar as σ²AL/(2E). Solving that quadratic for σ gives σ = (W/A)(1 + √(1 + 2AEh/(WL))).'}</T>
            <T variant="small">{'A load applied suddenly (h = 0) causes twice the stress of the same load applied gradually. Even a small drop multiplies it many times, because the bar must absorb the whole fall in a tiny extension.'}</T>
            <T variant="small">{'Proof resilience σy²AL/(2E) is the most energy the bar can store without yielding. A longer or thicker bar stores more, which is why bolts that take shocks are often turned down to a smaller shank.'}</T>
            <T variant="caption" tone="faint">{'Assumes a light bar and collar, no energy lost in the impact, stress spread evenly over the section at the instant of the largest extension, and linear elastic behaviour up to the yield stress. Stress waves, the mass of the bar and plastic deformation are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="impactload" />
      </Stack>
    </Screen>
  );
}
