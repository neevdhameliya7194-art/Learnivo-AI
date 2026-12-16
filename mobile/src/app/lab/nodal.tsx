import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseNodal, showNodal, solveNodal, type NodalElement, type NodalResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two nodes, current source', net: 'I 0 1 3\nR 1 0 4\nR 1 2 2\nR 2 0 4' },
  { label: 'Voltage source with series R', net: 'V 1 0 12 2\nR 1 0 6\nR 1 2 3\nR 2 0 6\nI 0 2 1' },
  { label: 'Three nodes', net: 'I 0 1 5\nR 1 0 2\nR 1 2 4\nR 2 0 8\nR 2 3 4\nV 3 0 10 5' },
];

/** Element symbol on a short segment centred at (x, y): a box for a resistor, a circle with an arrow or + for sources. */
function ElementMark({ e, x, y, vertical, color, text }: { e: NodalElement; x: number; y: number; vertical: boolean; color: string; text: string }) {
  const label = `${e.name} ${showNodal(e.value)}${e.kind === 'R' ? 'Ω' : e.kind === 'I' ? 'A' : 'V'}`;
  return (
    <G>
      {e.kind === 'R' ? (
        <Rect x={vertical ? x - 6 : x - 13} y={vertical ? y - 13 : y - 6} width={vertical ? 12 : 26} height={vertical ? 26 : 12} fill={color} fillOpacity={0.15} stroke={color} strokeWidth={1.5} />
      ) : (
        <Circle cx={x} cy={y} r={11} fill={color} fillOpacity={0.15} stroke={color} strokeWidth={1.5} />
      )}
      {e.kind === 'V' ? (
        <SvgText x={x} y={y + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={text}>
          ±
        </SvgText>
      ) : null}
      {e.kind === 'I' ? (
        <SvgText x={x} y={y + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={text}>
          {vertical ? '↑' : '→'}
        </SvgText>
      ) : null}
      <SvgText x={vertical ? x + 14 : x} y={vertical ? y + 4 : y - 14} fontSize={10} fontWeight="700" textAnchor={vertical ? 'start' : 'middle'} fill={text}>
        {label}
      </SvgText>
    </G>
  );
}

/** Nodes in a row above the reference rail, grounded elements dropping to the rail and node-to-node elements as arcs. */
function Network({ r, width }: { r: NodalResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.nodes;
  const h = 250;
  const nodeY = 120;
  const railY = 220;
  const X = (k: number) => 20 + ((k - 0.5) * (width - 40)) / n;
  const colorOf = (e: NodalElement) => (e.kind === 'R' ? c.text : e.kind === 'I' ? c.accent : c.secondary);
  const grounded = r.input.elements.filter((e) => e.a === 0 || e.b === 0);
  const between = r.input.elements.filter((e) => e.a !== 0 && e.b !== 0);
  const perNode = new Map<number, number>();
  const spread = Math.min(70, (width - 40) / n / 2);
  return (
    <Svg width={width} height={h}>
      <Line x1={10} y1={railY} x2={width - 10} y2={railY} stroke={c.text} strokeWidth={2} />
      <SvgText x={12} y={railY + 16} fontSize={10} fontWeight="700" fill={c.text}>
        node 0 (reference, 0 V)
      </SvgText>
      {grounded.map((e) => {
        const node = e.a || e.b;
        const same = grounded.filter((g) => (g.a || g.b) === node);
        const j = perNode.get(node) ?? 0;
        perNode.set(node, j + 1);
        const x = X(node) + (j - (same.length - 1) / 2) * spread;
        return (
          <G key={e.name}>
            <Line x1={X(node)} y1={nodeY} x2={x} y2={nodeY + 22} stroke={c.text} strokeWidth={1.2} />
            <Line x1={x} y1={nodeY + 22} x2={x} y2={railY} stroke={c.text} strokeWidth={1.2} />
            <ElementMark e={e} x={x} y={(nodeY + 22 + railY) / 2} vertical color={colorOf(e)} text={c.text} />
          </G>
        );
      })}
      {between.map((e, i) => {
        const xa = X(e.a);
        const xb = X(e.b);
        const lift = 26 + (i % 3) * 22;
        const mx = (xa + xb) / 2;
        const top = nodeY - lift - Math.abs(e.b - e.a) * 5;
        return (
          <G key={e.name}>
            <Path d={`M${xa},${nodeY} Q${mx},${2 * top - nodeY} ${xb},${nodeY}`} fill="none" stroke={c.text} strokeWidth={1.2} />
            <ElementMark e={e} x={mx} y={top} vertical={false} color={colorOf(e)} text={c.text} />
          </G>
        );
      })}
      {Array.from({ length: n }, (_, k) => (
        <G key={k}>
          <Circle cx={X(k + 1)} cy={nodeY} r={7} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={2} />
          <Rect x={X(k + 1) + 8} y={nodeY - 20} width={`${k + 1}: ${showNodal(r.volts[k]!)} V`.length * 6.4 + 4} height={15} rx={3} fill={c.card} />
          <SvgText x={X(k + 1) + 10} y={nodeY - 8} fontSize={11} fontWeight="700" fill={c.text}>
            {`${k + 1}: ${showNodal(r.volts[k]!)} V`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function NodalLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [net, setNet] = useState(e0.net);
  const [width, setWidth] = useState(320);
  const parsed = parseNodal(net);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NodalResult>(() => solveNodal(parseNodal(e0.net).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNodal(parsed.values));
  const r = last;

  return (
    <Screen title="Nodal analysis" subtitle="KCL at every node of a DC network you type in: the node equations, the conductance matrix, node voltages, branch currents and a power check." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={net === e.net} onPress={() => setNet(e.net)} testID={`nd-example-${i}`} />
              ))}
            </Row>
            <Input label="Netlist, one element per line" value={net} onChangeText={setNet} multiline autoCapitalize="characters" autoCorrect={false} testID="nd-net" />
            <T variant="caption" tone="faint">
              {'R a b ohms: a resistor between nodes a and b. I a b amps: a current source pushing current from node a into node b. V a b volts ohms: a source with + at node a and its series resistance. Node 0 is the reference; use nodes 1 to 4.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="nd-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The network</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.nodes} nodes above the reference rail. ${r.volts.map((x, i) => `Node ${i + 1} at ${showNodal(x)} volts`).join(', ')}. ${r.input.elements.map((e) => `${e.name} between nodes ${e.a} and ${e.b}`).join(', ')}.`}
            >
              <Network r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="▭" label="Resistor" />
              <LegendItem color={c.accent} mark="◯" label="Current source (arrow: into node b)" />
              <LegendItem color={c.secondary} mark="◯" label="Voltage source with series resistance" />
              <LegendItem color={c.accent} mark="●" label="Node and its voltage" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Pick a reference node, then write KCL at every other node: the currents leaving through the branches, (Vk − Vm)/R for each resistor, add up to the source current entering. n unknown nodes give n equations.'}</T>
            <T variant="small">{'In matrix form G·V = I: each diagonal entry is the sum of conductances at that node, each off-diagonal entry is minus the conductance joining two nodes, so G is symmetric. A source E in series with R is the same as a current E/R in parallel with R.'}</T>
            <T variant="caption" tone="faint">
              {'DC resistive networks with up to 4 unknown nodes and 12 elements. An ideal voltage source with no series resistance needs a supernode or modified nodal analysis, and dependent sources are not included.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nodal" />
      </Stack>
    </Screen>
  );
}
