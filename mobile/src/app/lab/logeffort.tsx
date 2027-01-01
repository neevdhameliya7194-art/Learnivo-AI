import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseEffort, showPlate, solveEffort, type EffortResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three NAND2', path: 'nand2 nand2 nand2', first: '1', load: '8' },
  { label: 'Big load', path: 'inv', first: '1', load: '64' },
  { label: 'With branches', path: 'nand2*3 nor2 inv*2', first: '4', load: '60' },
  { label: 'NOR or NAND', path: 'nor4 inv', first: '2', load: '40' },
];

const nice = (x: number) => showPlate(Number(x.toPrecision(3)));

/** One row for each stage: its delay in the best design as filled bars, and with equal gates as an outline. */
function Drawing({ r, width }: { r: EffortResult; width: number }) {
  const { c } = useTheme();
  const { gates } = r.input;
  const [left, top, rowH] = [96, 8, 50];
  const w = width - left - 46;
  const most = Math.max(...r.best, ...r.plain);
  const L = (d: number) => (d / most) * w;
  return (
    <Svg width={width} height={top + gates.length * rowH + 4}>
      <Line x1={left} y1={top} x2={left} y2={top + gates.length * rowH} stroke={c.textMuted} strokeWidth={1.5} />
      {gates.map((x, i) => {
        const y = top + i * rowH;
        const effort = r.best[i]! - x.p;
        return (
          <G key={i}>
            <SvgText x={2} y={y + 17} fontSize={13} fontWeight="700" fill={c.text}>
              {`${i + 1} ${x.name}${x.branch > 1 ? `×${nice(x.branch)}` : ''}`}
            </SvgText>
            <SvgText x={2} y={y + 33} fontSize={11} fill={c.text}>
              {`C = ${nice(r.caps[i]!)}`}
            </SvgText>
            <Rect x={left} y={y + 6} width={L(effort)} height={14} fill={c.accent} />
            <Rect x={left + L(effort)} y={y + 6} width={L(x.p)} height={14} fill={c.secondary} />
            <SvgText x={left + L(r.best[i]!) + 5} y={y + 18} fontSize={11} fill={c.text}>
              {nice(r.best[i]!)}
            </SvgText>
            <Rect x={left} y={y + 25} width={L(r.plain[i]!)} height={10} fill={c.warning} fillOpacity={0.2} stroke={c.warning} strokeWidth={1.5} />
            <SvgText x={left + L(r.plain[i]!) + 5} y={y + 35} fontSize={11} fill={c.text}>
              {nice(r.plain[i]!)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function LogicalEffortLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseEffort(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EffortResult>(() => solveEffort(parseEffort(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEffort(parsed.values));
  const r = last;
  const field = (key: 'first' | 'load', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`le-${key}`} />
    </View>
  );

  return (
    <Screen title="Logical effort: sizing gates" subtitle="How big should each gate be, so that a signal gets through soonest?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`le-example-${i}`} />
              ))}
            </Row>
            <Input label="Gates, from input to output" value={f.path} onChangeText={(path) => setF({ ...f, path })} autoCorrect={false} autoCapitalize="none" testID="le-path" />
            <Row gap={space.sm}>
              {field('first', 'First gate’s input C')}
              {field('load', 'Load C')}
            </Row>
            <T variant="caption" tone="faint">
              Use inv, nand2 to nand4 and nor2 to nor4. nand2*3 means that its output drives 3 equal branches, of which this path follows one.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="le-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="le-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Delay of each stage in units of τ. ${r.input.gates.map((x, i) => `Stage ${i + 1}, ${x.name}: ${nice(r.best[i]!)} with the best size, input capacitance ${nice(r.caps[i]!)}; ${nice(r.plain[i]!)} when all gates are the same size.`).join(' ')}`}
            >
              <Drawing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="effort delay, best sizes" />
              <LegendItem color={c.secondary} mark="■" label="own (parasitic) delay" />
              <LegendItem color={c.warning} mark="□" label="all gates the same size" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="le-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'stage delay = g × h + p\nF = G × B × H, best f = F^(1/N)\nC(in) = g × b × C(next) ÷ f'}
            </T>
            <T variant="small">The path is fastest when every stage carries the same effort. No gate is then waiting on a neighbour that is too small.</T>
            <T variant="small">NOR gates have the larger logical effort, because their pMOS transistors stand in series and must be made wide. So fast CMOS prefers NAND gates.</T>
            <T variant="small">An effort of about 4 in each stage is close to the best. Far more than that calls for more stages, far less for fewer.</T>
            <T variant="caption" tone="faint">
              The usual hand model with pMOS transistors twice as wide as nMOS, and a parasitic delay of 1 for an inverter and n for a gate with n inputs. τ is the delay unit of the process. Wires and the slope of the edges are left out.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="logeffort" />
      </Stack>
    </Screen>
  );
}
