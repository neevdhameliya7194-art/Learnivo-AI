import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtFuzzy, parseFuzzy, solveFuzzy, type FuzzyResult, type FuzzySet } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; x: string; ins: string; outs: string; rules: string }[] = [
  { label: 'Fan speed from temperature', x: '27', ins: 'cold 0/0/15, warm 10/20/30, hot 25/40/40', outs: 'slow 0/0/50, medium 20/50/80, fast 50/100/100', rules: 'cold>slow, warm>medium, hot>fast' },
  { label: 'Tip from service', x: '7', ins: 'poor 0/0/5, good 0/5/10, excellent 5/10/10', outs: 'cheap 0/5/10, average 10/15/20, generous 20/25/30', rules: 'poor>cheap, good>average, excellent>generous' },
  { label: 'Braking from distance', x: '25', ins: 'near 0/0/10/30, medium 20/40/60, far 50/70/100/100', outs: 'none 0/0/20, gentle 20/40/60, hard 60/80/100/100', rules: 'near>hard, medium>gentle, far>none' },
  { label: 'Washing time from dirt', x: '70', ins: 'low 0/0/40, medium 20/50/80, high 60/100/100', outs: 'short 10/10/30, medium 20/40/60, long 50/70/70', rules: 'low>short, medium>medium, high>long' },
  { label: 'A gap in the rules', x: '15', ins: 'cold 0/0/10, hot 20/40/40', outs: 'slow 0/0/50, fast 50/100/100', rules: 'cold>slow, hot>fast' },
];

const f = fmtFuzzy;

/** Membership functions on one axis, with optional clipped outline, crisp marker and defuzzified outputs. */
function SetsChart({ sets, lo, hi, width, colors, x, mu, shape, centroid, mom }: { sets: FuzzySet[]; lo: number; hi: number; width: number; colors: string[]; x?: number; mu?: number[]; shape?: [number, number][]; centroid?: number | null; mom?: number | null }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 170;
  const left = 30;
  const right = w - 12;
  const top = 22;
  const bottom = h - 32;
  const X = (v: number) => left + ((v - lo) / (hi - lo || 1)) * (right - left);
  const Y = (m: number) => bottom - m * (bottom - top);
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.border} strokeWidth={1.5} />
      <SvgText x={left - 4} y={top + 4} fontSize={9} textAnchor="end" fill={c.text}>
        1
      </SvgText>
      <SvgText x={left - 4} y={bottom + 3} fontSize={9} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      {shape && shape.length > 1 ? <Polygon points={[[shape[0]![0], 0] as [number, number], ...shape, [shape[shape.length - 1]![0], 0] as [number, number]].map(([a, b]) => `${X(a)},${Y(b)}`).join(' ')} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={2} /> : null}
      {sets.map((s, i) => {
        const [a, b, cc, d] = s.pts;
        const col = colors[i % colors.length]!;
        return (
          <G key={s.name}>
            <Polyline points={[[a, 0], [b, 1], [cc, 1], [d, 0]].map(([p, q]) => `${X(p!)},${Y(q!)}`).join(' ')} fill="none" stroke={col} strokeWidth={shape ? 1.2 : 2} strokeDasharray={shape ? '4 3' : undefined} />
            <SvgText x={X((b + cc) / 2)} y={top - 6} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {s.name}
            </SvgText>
          </G>
        );
      })}
      {x !== undefined ? (
        <G>
          <Line x1={X(x)} y1={top} x2={X(x)} y2={bottom} stroke={c.text} strokeWidth={1.5} strokeDasharray="3 3" />
          {mu?.map((m, i) => (m > 0 ? <Circle key={`mu-${i}`} cx={X(x)} cy={Y(m)} r={4} fill={colors[i % colors.length]} stroke={c.text} strokeWidth={1} /> : null))}
          <SvgText x={X(x)} y={bottom + 24} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {`x = ${f(x)}`}
          </SvgText>
        </G>
      ) : null}
      {centroid != null ? (
        <G>
          <Line x1={X(centroid)} y1={top} x2={X(centroid)} y2={bottom} stroke={c.secondary} strokeWidth={2.5} />
          <SvgText x={X(centroid)} y={bottom + 24} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {`centroid ${f(centroid)}`}
          </SvgText>
        </G>
      ) : null}
      {mom != null ? <Line x1={X(mom)} y1={top + 10} x2={X(mom)} y2={bottom} stroke={c.warning} strokeWidth={2} strokeDasharray="5 3" /> : null}
      <SvgText x={left} y={bottom + 12} fontSize={9} fill={c.text}>
        {f(lo)}
      </SvgText>
      <SvgText x={right} y={bottom + 12} fontSize={9} textAnchor="end" fill={c.text}>
        {f(hi)}
      </SvgText>
    </Svg>
  );
}

export default function FuzzyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [x, setX] = useState(e0.x);
  const [ins, setIns] = useState(e0.ins);
  const [outs, setOuts] = useState(e0.outs);
  const [rules, setRules] = useState(e0.rules);
  const [width, setWidth] = useState(320);
  const parsed = parseFuzzy(x, ins, outs, rules);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FuzzyResult>(() => solveFuzzy(parseFuzzy(e0.x, e0.ins, e0.outs, e0.rules).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFuzzy(parsed.values));
  const r = last;
  const colors = [c.accent, c.secondary, c.warning, c.danger, c.success, c.text, c.textFaint];
  const inLo = Math.min(...r.input.inputs.map((s) => s.pts[0]));
  const inHi = Math.max(...r.input.inputs.map((s) => s.pts[3]));

  return (
    <Screen title="Fuzzy logic inference" subtitle="A Mamdani fuzzy controller step by step: fuzzify a crisp input, fire the rules, clip and join the output sets, and defuzzify by centroid." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={x === e.x && ins === e.ins && outs === e.outs && rules === e.rules}
                  onPress={() => {
                    setX(e.x);
                    setIns(e.ins);
                    setOuts(e.outs);
                    setRules(e.rules);
                  }}
                  testID={`fz-example-${k}`}
                />
              ))}
            </Row>
            <Input label="Crisp input x" value={x} onChangeText={setX} keyboardType="numbers-and-punctuation" testID="fz-x" />
            <Input label="Input sets: name a/b/c (triangle) or a/b/c/d (trapezoid)" value={ins} onChangeText={setIns} autoCapitalize="none" autoCorrect={false} testID="fz-inputs" />
            <Input label="Output sets, the same way" value={outs} onChangeText={setOuts} autoCapitalize="none" autoCorrect={false} testID="fz-outputs" />
            <Input label="Rules, input>output (if x is A then y is B)" value={rules} onChangeText={setRules} autoCapitalize="none" autoCorrect={false} testID="fz-rules" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fz-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">1. Fuzzify the input</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Input sets from ${f(inLo)} to ${f(inHi)}. At x = ${f(r.input.x)}: ${r.mu.map((m) => `${m.name} ${f(m.mu)}`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <SetsChart sets={r.input.inputs} lo={inLo} hi={inHi} width={width} colors={colors} x={r.input.x} mu={r.mu.map((m) => m.mu)} />
            </View>
            <T variant="h3">2. Fire the rules</T>
            <MonoTable label="Rule strengths" header={['Rule', 'Strength']} rows={r.fired.map((q) => [`if ${q.from} then ${q.to}`, f(q.strength)])} testID="fz-rules-table" />
            <T variant="h3">3. Clip, join and defuzzify</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Output sets clipped at ${r.clip.map((q) => `${q.name} ${f(q.h)}`).join(', ')}. ${r.centroid === null ? 'Nothing fires, so the joined shape is empty.' : `Centroid ${f(r.centroid)}, mean of maximum ${f(r.mom!)}.`}`}
              style={{ alignItems: 'center' }}
            >
              <SetsChart sets={r.input.outputs} lo={r.lo} hi={r.hi} width={width} colors={colors} shape={r.centroid === null ? undefined : r.shape} centroid={r.centroid} mom={r.mom} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▬" label="joined clipped shape" />
              <LegendItem color={c.secondary} mark="│" label="centroid" />
              <LegendItem color={c.warning} mark="┆" label="mean of maximum" />
            </Row>
            <T variant="small" testID="fz-area">
              {r.centroid === null ? 'Area under the joined shape = 0: no output set is switched on.' : `Area under the joined shape = ${f(r.area)}, height ${f(r.height)}; centroid = ∫y·μ(y) dy ÷ ∫μ(y) dy = ${f(r.centroid)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A fuzzy set gives every value a membership between 0 and 1, so 27 °C can be partly warm and partly hot at once. A rule fires as strongly as its condition is true.'}</T>
            <T variant="small">{'Mamdani inference clips each output set at its rule strength (min), joins the clipped sets (max), and turns the shape back into one number. With several conditions in one rule, AND takes the min and OR the max.'}</T>
            <T variant="small">{'The centroid uses the whole shape and moves smoothly as x changes; the mean of maximum only looks at the highest flat top, so it can jump. A rule base with gaps gives no output for some inputs.'}</T>
            <T variant="caption" tone="faint">{'One input and one output only; the centroid is integrated exactly over the straight pieces of the shape. Sugeno (weighted-average) inference and other defuzzifiers are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="fuzzy" />
      </Stack>
    </Screen>
  );
}
