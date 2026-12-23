import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseHc, showHc, solveHc, type HcResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One loop', text: 'AB 2 60, BC 1 60, CD 3 -40, DA 1 -40' },
  { label: 'Two loops', text: 'AB 1 60, BC 2 25, CD 1 5, DE 2 -15, EF 1 -20, FA 2 -40, BE 4 15' },
  { label: 'Poor first guess', text: 'AB 5 100, BC 5 100, CD 1 0, DA 1 0' },
];

/** The network with the flows of one round; arrows show the direction, thickness the size. */
function Network({ r, q, width }: { r: HcResult; q: number[]; width: number }) {
  const { c } = useTheme();
  const h = 270;
  const [rx, ry] = [Math.min(width / 2 - 44, 150), h / 2 - 34];
  // Names round the edge in order; a square stands on its side.
  const place = Object.fromEntries(
    r.nodes.map((name, i) => {
      const a = -Math.PI / 2 + ((i - 0.5) * 2 * Math.PI) / r.nodes.length;
      return [name, { x: width / 2 + rx * Math.cos(a), y: h / 2 + ry * Math.sin(a), ux: Math.cos(a), uy: Math.sin(a) }];
    }),
  );
  const big = Math.max(...q.map(Math.abs), 1e-9);
  return (
    <Svg width={width} height={h}>
      {r.input.pipes.map((p, i) => {
        const back = q[i]! < 0;
        const [a, b] = back ? [place[p.to]!, place[p.from]!] : [place[p.from]!, place[p.to]!];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const [dx, dy] = [(b.x - a.x) / len, (b.y - a.y) / len];
        const [tx, ty] = [a.x + (b.x - a.x) * 0.72, a.y + (b.y - a.y) * 0.72];
        const [mx, my] = [a.x + (b.x - a.x) * 0.4, a.y + (b.y - a.y) * 0.4];
        const label = showHc(Math.abs(q[i]!), 3);
        const wide = label.length * 7.5 + 8;
        return (
          <G key={i}>
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={back ? c.warning : c.accent} strokeWidth={1.5 + (6 * Math.abs(q[i]!)) / big} />
            {Math.abs(q[i]!) > 1e-6 ? <Polygon points={`${tx + dx * 9},${ty + dy * 9} ${tx - dy * 8 - dx * 5},${ty + dx * 8 - dy * 5} ${tx + dy * 8 - dx * 5},${ty - dx * 8 - dy * 5}`} fill={back ? c.warning : c.accent} /> : null}
            <Polygon points={`${mx - wide / 2},${my - 10} ${mx + wide / 2},${my - 10} ${mx + wide / 2},${my + 10} ${mx - wide / 2},${my + 10}`} fill={c.card} stroke={c.border} strokeWidth={1} />
            <SvgText x={mx} y={my + 4.5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {label}
            </SvgText>
          </G>
        );
      })}
      {r.nodes.map((name, i) => {
        const p = place[name]!;
        const s = r.supply[i]!;
        return (
          <G key={name}>
            <Circle cx={p.x} cy={p.y} r={13} fill={c.card} stroke={c.text} strokeWidth={2} />
            <SvgText x={p.x} y={p.y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {name}
            </SvgText>
            {Math.abs(s) > 1e-6 ? (
              <SvgText x={p.x + p.ux * 14} y={p.y + (p.uy < 0 ? -18 : 28)} fontSize={12} textAnchor="middle" fill={c.text}>
                {`${showHc(Math.abs(s), 3)} ${s > 0 ? 'in' : 'out'}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function HardyCrossLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [n, setN] = useState(2);
  const [width, setWidth] = useState(320);
  const parsed = parseHc(text, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<HcResult>(() => solveHc(parseHc(EXAMPLES[0]!.text, 2).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveHc(parsed.values));
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const round = r.rounds[s.index]!;
  const last = s.index === r.rounds.length - 1;
  const note = `${s.index === 0 ? 'Assumed flows' : `Flows after round ${s.index}`}. ${round.loops.map((l, j) => `Loop ${r.loops[j]!.nodes.join('')}: Σh = ${showHc(l.sumH)}, ΔQ = −(${showHc(l.sumH)}) ÷ ${showHc(l.sumD)} = ${showHc(l.dq)}`).join('. ')}.${last && r.settled ? ' Small enough: stop.' : ''}`;

  return (
    <Screen title="Water network: Hardy Cross" subtitle="How does water split in a network with loops? Guess, then correct." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`hc-example-${i}`} />
              ))}
            </Row>
            <Input label="Pipes: from, to, K and assumed flow" value={text} onChangeText={setText} multiline autoCapitalize="characters" autoCorrect={false} testID="hc-pipes" />
            <T variant="caption" tone="muted">
              AB 2 60 means 60 from A to B with K = 2; −60 means from B to A. Name the nodes in order round the edge of the network. The assumed flows also fix what goes in and out at each node.
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="h = K·Q²" selected={n === 2} onPress={() => setN(2)} testID="hc-n2" />
              <Chip label="h = K·Q^1.85" selected={n === 1.85} onPress={() => setN(1.85)} testID="hc-n185" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Pipe network. ${r.input.pipes.map((p, i) => `${p.from} to ${p.to}: ${showHc(round.q[i]!)}`).join('; ')}.`}>
              <Network r={r} q={round.q} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="→" label="as typed" />
              <LegendItem color={c.warning} mark="→" label="other way (negative)" />
            </Row>
            <StepControls s={s} note={note} />
            <MonoTable label="Pipes in this round" header={['pipe', 'K', 'Q', 'h']} rows={r.input.pipes.map((p, i) => [p.from + p.to, showHc(p.k), showHc(round.q[i]!), showHc(round.h[i]!)])} testID="hc-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'h = K·Q·|Q|ⁿ⁻¹\nΔQ = −Σh ÷ Σ(n·K·|Q|ⁿ⁻¹)'}
            </T>
            <T variant="small">Two rules fix the flows: what enters a node leaves it, and the head losses round a loop add up to 0.</T>
            <T variant="small">The first guess obeys the first rule. Adding the same ΔQ all the way round a loop keeps it true, so only the second rule has to be repaired.</T>
            <T variant="small">Go round every loop in the same sense. Below the line n·K·|Q|ⁿ⁻¹ is always positive. A pipe in two loops gets both corrections, each with the sign it has in that loop.</T>
            <T variant="caption" tone="faint">
              K stays constant, so the friction factor does not change with the flow. No pumps, valves or tanks. K must fit the unit of Q. Computer programs correct all loops at once and need fewer rounds.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hardycross" />
      </Stack>
    </Screen>
  );
}
