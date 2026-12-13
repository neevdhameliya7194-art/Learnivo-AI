import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseSeqAnalysis, solveSeqAnalysis, type SeqAnaResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'D flip-flops, Mealy', eq: "DA = AX + BX; DB = A'X; Y = (A + B)X'", start: '00', inputs: '0 1 1 1 0' },
  { label: 'JK flip-flops', eq: "JA = B; KA = BX'; JB = X'; KB = A ^ X", start: '00', inputs: '0 0 1 1 0' },
  { label: 'T flip-flops, Moore', eq: 'TA = BX; TB = X; Y = AB', start: '00', inputs: '1 1 1 1 0' },
  { label: 'No input: mod-3 counter', eq: "DA = B; DB = A'B'", start: '00', inputs: '0 0 0 0' },
];

interface Edge {
  from: string;
  to: string;
  label: string;
}

/** Transitions grouped by (from, to), so one arrow carries "0/1, 1/0" when both inputs share it. */
function edgesOf(r: SeqAnaResult): Edge[] {
  const map = new Map<string, Edge>();
  for (const row of r.rows) {
    const label = row.x === null ? (r.machine === 'Mealy' ? `/${row.y}` : '') : r.machine === 'Mealy' ? `${row.x}/${row.y}` : String(row.x);
    const key = `${row.state}-${row.next}`;
    const e = map.get(key);
    if (e) e.label = [e.label, label].filter(Boolean).join(', ');
    else map.set(key, { from: row.state, to: row.next, label });
  }
  return [...map.values()];
}

function Head({ x, y, dx, dy, color }: { x: number; y: number; dx: number; dy: number; color: string }) {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const s = 7;
  return <Polygon points={`${x},${y} ${x - ux * s - uy * s * 0.6},${y - uy * s + ux * s * 0.6} ${x - ux * s + uy * s * 0.6},${y - uy * s - ux * s * 0.6}`} fill={color} />;
}

/** The state diagram with the states on a circle; the state and transition of the current clock are highlighted. */
function Diagram({ r, step, width }: { r: SeqAnaResult; step: number; width: number }) {
  const { c } = useTheme();
  const states = [...new Set(r.rows.map((x) => x.state))];
  const count = states.length;
  const rad = 20;
  const h = count <= 2 ? 200 : 330;
  const cx = width / 2;
  const cy = h / 2;
  const R = count <= 2 ? Math.min(90, width / 2 - 72) : Math.min(105, width / 2 - 72, h / 2 - 72);
  const pos = (s: string) => {
    const k = states.indexOf(s);
    const a = count <= 2 ? Math.PI + k * Math.PI : -Math.PI / 2 + (2 * Math.PI * k) / count;
    return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), a };
  };
  const now = r.steps[step];
  const moore = r.machine === 'Moore';
  const yOf = (s: string) => r.rows.find((x) => x.state === s)!.y;
  return (
    <Svg width={width} height={h}>
      {edgesOf(r).map((e) => {
        const hot = !!now && now.state === e.from && now.next === e.to;
        const color = hot ? c.accent : c.textMuted;
        const sw = hot ? 2.5 : 1.3;
        const p = pos(e.from);
        if (e.from === e.to) {
          // A loop on the outside of the circle.
          const ux = Math.cos(p.a);
          const uy = Math.sin(p.a);
          const bx = p.x + ux * rad;
          const by = p.y + uy * rad;
          const s1 = { x: bx - uy * 9, y: by + ux * 9 };
          const s2 = { x: bx + uy * 9, y: by - ux * 9 };
          const c1 = { x: s1.x + ux * 38 - uy * 16, y: s1.y + uy * 38 + ux * 16 };
          const c2 = { x: s2.x + ux * 38 + uy * 16, y: s2.y + uy * 38 - ux * 16 };
          return (
            <G key={`${e.from}-${e.to}`}>
              <Path d={`M ${s1.x} ${s1.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${s2.x} ${s2.y}`} stroke={color} strokeWidth={sw} fill="none" />
              <Head x={s2.x} y={s2.y} dx={s2.x - c2.x} dy={s2.y - c2.y} color={color} />
              <SvgText x={p.x + ux * (rad + 40)} y={p.y + uy * (rad + 40) + 4} fontSize={10} textAnchor="middle" fill={c.text}>
                {e.label}
              </SvgText>
            </G>
          );
        }
        const q = pos(e.to);
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const len = Math.hypot(dx, dy);
        // Bend every arrow to its left, so A → B and B → A do not overlap.
        const nx = dy / len;
        const ny = -dx / len;
        const bend = 0.2 * len;
        const kx = (p.x + q.x) / 2 + nx * bend;
        const ky = (p.y + q.y) / 2 + ny * bend;
        const toward = (from: { x: number; y: number }) => {
          const vx = kx - from.x;
          const vy = ky - from.y;
          const l = Math.hypot(vx, vy) || 1;
          return { x: from.x + (vx / l) * rad, y: from.y + (vy / l) * rad };
        };
        const s = toward(p);
        const t = toward(q);
        const mx = 0.25 * s.x + 0.5 * kx + 0.25 * t.x;
        const my = 0.25 * s.y + 0.5 * ky + 0.25 * t.y;
        return (
          <G key={`${e.from}-${e.to}`}>
            <Path d={`M ${s.x} ${s.y} Q ${kx} ${ky} ${t.x} ${t.y}`} stroke={color} strokeWidth={sw} fill="none" />
            <Head x={t.x} y={t.y} dx={t.x - kx} dy={t.y - ky} color={color} />
            {e.label ? (
              <SvgText x={mx + nx * 9} y={my + ny * 9 + 4} fontSize={10} textAnchor="middle" fill={c.text}>
                {e.label}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      {states.map((s) => {
        const p = pos(s);
        const on = now ? now.state === s : false;
        return (
          <G key={s}>
            <Circle cx={p.x} cy={p.y} r={rad} fill={on ? c.accent : c.card} fillOpacity={on ? 0.3 : 1} stroke={on ? c.accent : c.textMuted} strokeWidth={on ? 2.5 : 1.3} />
            <SvgText x={p.x} y={moore ? p.y - 1 : p.y + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
            {moore ? (
              <SvgText x={p.x} y={p.y + 11} fontSize={9} textAnchor="middle" fill={c.text}>
                {`${r.outputName} = ${yOf(s)}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SeqAnalysisLab() {
  const { c } = useTheme();
  const [eq, setEq] = useState(EXAMPLES[0]!.eq);
  const [start, setStart] = useState(EXAMPLES[0]!.start);
  const [inputs, setInputs] = useState(EXAMPLES[0]!.inputs);
  const [width, setWidth] = useState(320);
  const parsed = parseSeqAnalysis(eq, start, inputs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SeqAnaResult>(() => solveSeqAnalysis(parseSeqAnalysis(EXAMPLES[0]!.eq, EXAMPLES[0]!.start, EXAMPLES[0]!.inputs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSeqAnalysis(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const names = r.flipFlops.map((f) => f.name).join('');
  const ffCols = Object.keys(r.rows[0]!.ffInputs);
  const header = [names, ...(r.hasX ? ['x'] : []), ffCols.join(' '), 'Next', ...(r.outputName ? [r.outputName] : [])];
  const rows = r.rows.map((x) => [x.state, ...(x.x === null ? [] : [String(x.x)]), ffCols.map((k) => x.ffInputs[k]).join('  '), x.next, ...(x.y === null ? [] : [String(x.y)])]);
  const kinds = r.flipFlops.map((f) => `${f.name}: ${f.kind}`).join(', ');

  return (
    <Screen title="Sequential circuit analysis" subtitle="From the flip-flop input equations to the state table and state diagram, then clock an input through the circuit." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={eq === e.eq && start === e.start && inputs === e.inputs}
                  onPress={() => {
                    setEq(e.eq);
                    setStart(e.start);
                    setInputs(e.inputs);
                  }}
                  testID={`sa-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Equations, separated by ; (DA, TA, JA and KA for flip-flops A, B, C; input X; output Y)" value={eq} onChangeText={setEq} autoCapitalize="characters" autoCorrect={false} testID="sa-equations" />
            <Input label={`Start state ${names}`} value={start} onChangeText={setStart} keyboardType="number-pad" testID="sa-start" />
            <Input label="Input x, one bit per clock" value={inputs} onChangeText={setInputs} keyboardType="number-pad" testID="sa-inputs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="sa-kinds">
              {`Flip-flops ${kinds}. ${r.hasX ? 'Input x is used.' : 'The circuit has no input, so the x bits only count the clocks.'}`}
            </T>
            <T variant="small" testID="sa-unreachable">
              {r.unreachable.length ? `Never reached from ${r.input.start}: ${r.unreachable.join(', ')}.` : `Every state can be reached from ${r.input.start}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.machine === 'No output' ? 'A' : `A ${r.machine}`} machine with ${1 << r.flipFlops.length} states. Clock ${step.clock} goes from ${step.state} to ${step.next}.`}
            >
              <Diagram r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Present state" />
              <LegendItem color={c.accent} mark="→" label="Transition on this clock" />
            </Row>
            <T variant="caption" tone="faint">
              {r.machine === 'Mealy' ? 'Arrows show x / output.' : r.machine === 'Moore' ? (r.hasX ? 'Arrows show x; each state shows its output.' : 'Each state shows its output; the circuit moves on every clock.') : r.hasX ? 'Arrows show x.' : 'The circuit moves on every clock.'}
            </T>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State table</T>
            <MonoTable label="State table with the flip-flop inputs" header={header} rows={rows} testID="sa-table" />
            <T variant="h3">Clock by clock</T>
            <MonoTable
              label="Clock by clock"
              header={['Clock', names, ...(r.hasX ? ['x'] : []), 'Next', ...(r.outputName ? [r.outputName] : [])]}
              rows={r.steps.map((t) => [String(t.clock), t.state, ...(t.x === null ? [] : [String(t.x)]), t.next, ...(t.y === null ? [] : [String(t.y)])])}
              testID="sa-trace"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"D:  Q+ = D\nT:  Q+ = T ⊕ Q\nJK: Q+ = JQ' + K'Q"}
            </T>
            <T variant="small">{'Analysis goes one way: for every present state and input, evaluate the flip-flop input equations, apply the characteristic equation to get the next state, and evaluate the output. That gives the state table, and the state table gives the diagram.'}</T>
            <T variant="small">{'If the output equation uses x, the output can change between clock edges and the circuit is a Mealy machine. If it uses only the flip-flops, it is a Moore machine.'}</T>
            <T variant="caption" tone="faint">
              {'One to three flip-flops named A, B and C, one input X and one output, ideal edge-triggered flip-flops with no timing delays. The flip-flops are listed in letter order, A as the most significant bit.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="seqana" />
      </Stack>
    </Screen>
  );
}
