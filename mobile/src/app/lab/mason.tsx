import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseMason, showMasonMono, showMasonPoly, solveMason, type MasonResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two non-touching loops', branches: 'R y1 1\ny1 y2 G1\ny2 y3 G2\ny3 y4 G3\ny4 C 1\ny2 y1 -H1\ny4 y3 -H2', input: 'R', output: 'C' },
  { label: 'Two forward paths', branches: 'R y1 1\ny1 y2 G1\ny2 y3 G2\ny3 C G3\ny1 y4 G4\ny4 C G5\ny3 y2 -H1\nC y1 -H2', input: 'R', output: 'C' },
  { label: 'Numbers only', branches: 'R a 1\na b 2\nb c 3\nc b -0.5\nb a -1\nc a 0.25\nc d 4\nd d -0.5', input: 'R', output: 'd' },
  { label: 'Self-loop', branches: 'R y1 1\ny1 y2 G1\ny2 C G2\ny2 y1 -H1\ny2 y2 -H2\nC y2 -H3', input: 'R', output: 'C' },
];

interface Step {
  kind: 'path' | 'loop';
  branches: number[];
  note: string;
}

function stepsOf(r: MasonResult): Step[] {
  const loopName = (i: number) => `L${i + 1}`;
  const steps: Step[] = r.paths.map((p, k) => {
    const free = r.loops.map((l, i) => (l.nodes.some((n) => p.nodes.includes(n)) ? -1 : i)).filter((i) => i >= 0);
    return {
      kind: 'path',
      branches: p.branches,
      note: `Forward path P${k + 1}: ${p.nodes.join(' → ')}, gain ${showMasonMono(p.gain)}. ${free.length ? `Loops it does not touch: ${free.map(loopName).join(', ')}, so Δ${k + 1} = ${showMasonPoly(p.delta!)}.` : `It touches every loop, so Δ${k + 1} = 1.`}`,
    };
  });
  r.loops.forEach((l, i) => {
    const apart = r.loops.map((m, j) => (j !== i && !m.nodes.some((n) => l.nodes.includes(n)) ? j : -1)).filter((j) => j >= 0);
    steps.push({
      kind: 'loop',
      branches: l.branches,
      note: `Loop ${loopName(i)}: ${[...l.nodes, l.nodes[0]].join(' → ')}, gain ${showMasonMono(l.gain)}. ${apart.length ? `It does not touch ${apart.map(loopName).join(', ')}.` : 'It touches every other loop.'}`,
    });
  });
  if (!steps.length) steps.push({ kind: 'path', branches: [], note: 'No forward path and no loop: the output cannot be reached, so the gain is 0.' });
  return steps;
}

/** Nodes on a line; forward branches arc above, feedback branches arc below, self-loops as rings. */
function FlowGraph({ r, step, width }: { r: MasonResult; step: Step; width: number }) {
  const { c } = useTheme();
  const n = r.nodes.length;
  const w = Math.max(280, Math.min(width, 640));
  const pad = 22;
  const gap = (w - 2 * pad) / Math.max(1, n - 1);
  const idx = new Map(r.nodes.map((v, i) => [v, i]));
  const X = (v: string) => pad + idx.get(v)! * gap;
  const depth = (span: number, extra: number) => Math.min(84, 14 + 20 * (span - 1) + 12 * extra);
  const bs = r.input.branches;
  const seen = new Map<string, number>();
  const shapes = bs.map((b, i) => {
    const key = `${b.from}>${b.to}`;
    const extra = seen.get(key) ?? 0;
    seen.set(key, extra + 1);
    const a = idx.get(b.from)!;
    const z = idx.get(b.to)!;
    return { i, b, a, z, extra };
  });
  const maxUp = Math.max(22, ...shapes.filter((s) => s.z > s.a && (s.z - s.a > 1 || s.extra)).map((s) => depth(s.z - s.a, s.extra)), ...shapes.filter((s) => s.a === s.z).map(() => 40));
  const maxDown = Math.max(22, ...shapes.filter((s) => s.z < s.a).map((s) => depth(s.a - s.z, s.extra)));
  const y = maxUp + 18;
  const h = y + maxDown + 22;
  const on = new Set(step.branches);
  const hi = step.kind === 'path' ? c.accent : c.secondary;
  return (
    <Svg width={w} height={h}>
      <G>
        {shapes.map(({ i, b, a, z, extra }) => {
          const lit = on.has(i);
          const stroke = lit ? hi : c.textFaint;
          const sw = lit ? 3 : 1.5;
          if (a === z) {
            const cx = X(b.from);
            const rr = 10 + 6 * extra;
            return (
              <G key={`b${i}`}>
                <Circle cx={cx} cy={y - 12 - rr} r={rr} fill="none" stroke={stroke} strokeWidth={sw} />
                <Polygon points={`${cx + 5},${y - 12 - 2 * rr} ${cx - 4},${y - 16 - 2 * rr} ${cx - 4},${y - 8 - 2 * rr}`} fill={stroke} />
                <SvgText x={cx} y={y - 18 - 2 * rr} fontSize={11} fill={c.text} textAnchor="middle">
                  {b.text}
                </SvgText>
              </G>
            );
          }
          const x1 = X(b.from);
          const x2 = X(b.to);
          const dir = x2 > x1 ? 1 : -1;
          const up = z > a;
          const d = up && z - a === 1 && !extra ? 0 : depth(Math.abs(z - a), extra);
          const cy = up ? y - 2 * d : y + 2 * d;
          const sx = x1 + dir * 12;
          const ex = x2 - dir * 12;
          const mx = (sx + ex) / 2;
          const my = (y + cy) / 2;
          return (
            <G key={`b${i}`}>
              <Path d={`M ${sx} ${y} Q ${mx} ${cy} ${ex} ${y}`} fill="none" stroke={stroke} strokeWidth={sw} />
              <Polygon points={`${mx + 6 * dir},${my} ${mx - 4 * dir},${my - 4.5} ${mx - 4 * dir},${my + 4.5}`} fill={stroke} />
              <SvgText x={mx} y={up ? my - 7 : my + 15} fontSize={11} fill={c.text} textAnchor="middle">
                {b.text}
              </SvgText>
            </G>
          );
        })}
        {r.nodes.map((v) => (
          <G key={`n${v}`}>
            <Circle cx={X(v)} cy={y} r={11} fill={c.card} stroke={v === r.input.input || v === r.input.output ? c.accent : c.text} strokeWidth={v === r.input.input || v === r.input.output ? 2.5 : 1.5} />
            <SvgText x={X(v)} y={y + 4} fontSize={v.length > 2 ? 8 : 10} fill={c.text} textAnchor="middle">
              {v}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function MasonLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [branches, setBranches] = useState(e0.branches);
  const [input, setInput] = useState(e0.input);
  const [output, setOutput] = useState(e0.output);
  const [width, setWidth] = useState(320);
  const parsed = parseMason(branches, input, output);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MasonResult>(() => solveMason(parseMason(e0.branches, e0.input, e0.output).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMason(parsed.values));
  const r = last;
  const steps = stepsOf(r);
  const s = useStepper(steps.length, JSON.stringify(r.input));
  const step = steps[s.index]!;

  return (
    <Screen title="Mason's gain formula" subtitle="Find the overall gain of a signal flow graph: forward paths, loops, non-touching loops, Δ and each path's Δk." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={branches === e.branches && input === e.input && output === e.output}
                  onPress={() => {
                    setBranches(e.branches);
                    setInput(e.input);
                    setOutput(e.output);
                  }}
                  testID={`mg-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Branches, one per line: from-node to-node gain"
              value={branches}
              onChangeText={setBranches}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              style={{ minHeight: 150 }}
              testID="mg-branches"
            />
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Input node" value={input} onChangeText={setInput} autoCorrect={false} autoCapitalize="none" testID="mg-input" />
              </View>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Output node" value={output} onChangeText={setOutput} autoCorrect={false} autoCapitalize="none" testID="mg-output" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="mg-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The signal flow graph</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Signal flow graph with nodes ${r.nodes.join(', ')}. ${step.note}`}
            >
              <FlowGraph r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Forward path being shown" />
              <LegendItem color={c.secondary} mark="━" label="Loop being shown" />
              <LegendItem color={c.textFaint} mark="─" label="Other branches (forward above, feedback below)" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'T = ΣPkΔk / Δ. A forward path goes from input to output and visits no node twice; a loop starts and ends at the same node and visits no other node twice.'}</T>
            <T variant="small">{'Δ = 1 − (sum of all loop gains) + (sum of gain products of every two non-touching loops) − (every three) + …. Two loops are non-touching when they share no node.'}</T>
            <T variant="small">{'Δk is Δ worked out again with only the loops that do not touch forward path k; it is 1 when the path touches every loop, which is common.'}</T>
            <T variant="small">{'From a block diagram: every summing point and take-off point becomes a node, every block a branch; a minus sign at a summer goes into the feedback branch gain (−H).'}</T>
            <T variant="caption" tone="faint">
              {'Up to 10 nodes and 20 branches. Gains are numbers or products of symbols such as G1 or H2 (one letter and optional digits). The input must be a source node. Symbolic answers are not simplified beyond collecting like terms; numbers are rounded to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mason" />
      </Stack>
    </Screen>
  );
}
