import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parsePkgMetrics, showPkg, solvePkgMetrics, type PkgOut, type PkgResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Online shop', text: 'UI 0/12 -> Orders, Core\nOrders 2/8 -> Core, Store\nStore 1/10 -> Core\nCore 6/8\nReports 0/5 -> Orders, Store' },
  { label: 'Zone of pain', text: 'Web 0/9 -> Database\nBilling 1/6 -> Database\nStock 1/4 -> Database\nDatabase 0/20\nPlans 5/6 -> Database' },
  { label: 'Circular', text: 'Student 1/5 -> Course\nCourse 1/6 -> Marks\nMarks 0/4 -> Student\nPortal 0/8 -> Student, Marks' },
];

/** Abstractness against instability, with the main sequence and the two corners to avoid. */
function Plot({ r, size, picked }: { r: PkgResult; size: number; picked: string | null }) {
  const { c } = useTheme();
  const left = 34;
  const top = 12;
  const side = size - left - 16;
  const X = (i: number) => left + i * side;
  const Y = (a: number) => top + (1 - a) * side;
  // Packages that land on the same point share one label.
  const spots = new Map<string, PkgOut[]>();
  for (const p of r.packages) {
    if (p.i === null) continue;
    const key = `${X(p.i).toFixed(0)},${Y(p.a).toFixed(0)}`;
    spots.set(key, [...(spots.get(key) ?? []), p]);
  }
  return (
    <Svg width={size} height={top + side + 40}>
      <Polygon points={`${X(0)},${Y(0)} ${X(0.5)},${Y(0)} ${X(0)},${Y(0.5)}`} fill={c.danger} fillOpacity={0.14} />
      <Polygon points={`${X(1)},${Y(1)} ${X(0.5)},${Y(1)} ${X(1)},${Y(0.5)}`} fill={c.warning} fillOpacity={0.16} />
      {[0, 0.5, 1].map((v) => (
        <G key={v}>
          <Line x1={X(0)} y1={Y(v)} x2={X(1)} y2={Y(v)} stroke={c.text} strokeOpacity={v ? 0.2 : 1} />
          <Line x1={X(v)} y1={Y(0)} x2={X(v)} y2={Y(1)} stroke={c.text} strokeOpacity={v ? 0.2 : 1} />
          <SvgText x={X(0) - 6} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {String(v)}
          </SvgText>
          <SvgText x={X(v)} y={Y(0) + 15} fontSize={10} textAnchor="middle" fill={c.text}>
            {String(v)}
          </SvgText>
        </G>
      ))}
      <Line x1={X(0)} y1={Y(1)} x2={X(1)} y2={Y(0)} stroke={c.accent} strokeWidth={2.6} />
      {[...spots.values()].map((ps) => {
        const p = ps[0]!;
        const [x, y] = [X(p.i!), Y(p.a)];
        const on = ps.some((q) => q.name === picked);
        const color = p.zone === 'pain' ? c.danger : p.zone === 'useless' ? c.warning : c.secondary;
        const endSide = p.i! > 0.6;
        return (
          <G key={p.name}>
            <Circle cx={x} cy={y} r={on ? 8 : 6} fill={color} stroke={c.text} strokeWidth={on ? 2.4 : 1} />
            <SvgText x={endSide ? x - (p.a < 0.08 ? 22 : 11) : x + 11} y={p.a < 0.08 ? y - (endSide ? 5 : 9) : y + 4} fontSize={11} fontWeight="700" textAnchor={endSide ? 'end' : 'start'} fill={c.text}>
              {ps.map((q) => q.name).join(', ')}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={left + side / 2} y={top + side + 32} fontSize={11} textAnchor="middle" fill={c.text}>
        instability I (A is the upright axis)
      </SvgText>
    </Svg>
  );
}

export default function PackageMetricsLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const [picked, setPicked] = useState<string | null>(null);
  const parsed = parsePkgMetrics(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PkgResult>(() => solvePkgMetrics(parsePkgMetrics(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePkgMetrics(parsed.values));
  const r = last;
  const chosen = r.packages.find((p) => p.name === picked) ?? r.worst ?? r.packages[0]!;
  const f = showPkg;

  return (
    <Screen title="Package coupling and stability" subtitle="Which packages are safe to change, and which ones does everything lean on?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`pk-example-${i}`} />
              ))}
            </Row>
            <Input label="Packages: name, abstract/all classes -> packages it uses" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} testID="pk-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Abstractness against instability. ${r.packages.map((p) => `${p.name}: I ${f(p.i)}, A ${f(p.a)}`).join('. ')}.`}
              style={{ alignItems: 'center' }}
            >
              <Plot r={r} size={Math.min(width, 380)} picked={chosen.name} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="╲" label="Main sequence, A + I = 1" />
              <LegendItem color={c.danger} mark="◣" label="Zone of pain" />
              <LegendItem color={c.warning} mark="◥" label="Zone of uselessness" />
            </Row>
            <Row wrap gap={space.xs}>
              {r.packages.map((p) => (
                <Chip key={p.name} label={p.name} selected={p.name === chosen.name} onPress={() => setPicked(p.name)} testID={`pk-pick-${p.name}`} />
              ))}
            </Row>
            <T variant="small" testID="pk-note" accessibilityLiveRegion="polite">
              {chosen.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every package</T>
            <MonoTable label="Package metrics" header={['Package', 'Ca', 'Ce', 'I', 'A', 'D']} rows={r.packages.map((p) => [p.name, String(p.ca), String(p.ce), f(p.i), f(p.a), f(p.d)])} testID="pk-table" />
            <T variant="small" testID="pk-sdp">
              {r.sdp.length
                ? `Stable dependencies principle broken: ${r.sdp.map((e) => `${e.from} (I = ${f(r.packages.find((p) => p.name === e.from)!.i)}) uses ${e.to} (I = ${f(r.packages.find((p) => p.name === e.to)!.i)})`).join('; ')}. The one used is less stable than its user.`
                : 'Stable dependencies principle holds: no package uses one that is less stable than itself.'}
            </T>
            <T variant="small" testID="pk-cycles">
              {r.cycles.length ? `Circular dependency: ${r.cycles.map((x) => x.join(', ')).join('; ')}. These can only be built, tested and released together.` : 'No circular dependencies.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Ca = packages that use this one\nCe = packages this one uses\nI = Ce / (Ca + Ce)\nA = abstract classes / classes\nD = |A + I − 1|'}
            </T>
            <T variant="small">I = 0 is stable: many depend on it and it depends on nobody, so it is hard to change. Stable packages should be abstract, so they can be extended without being edited.</T>
            <T variant="small">Dependencies should run towards stability, and never in a circle. Break a circle by moving an interface into its own package.</T>
            <T variant="caption" tone="faint">
              Ca and Ce count packages here, as some tools do; Martin’s original definition counts classes, which gives other numbers. The zones are drawn at D = 0.5 as a guide, not a rule. A stable concrete library that never changes, such as String, does no harm.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pkgmetrics" />
      </Stack>
    </Screen>
  );
}
