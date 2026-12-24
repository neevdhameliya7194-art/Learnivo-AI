import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseStateEnc, solveStateEnc, type StateEncName, type StateEncResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '101 detector', text: 'A: A B; B: C B; C: A D; D: C B' },
  { label: 'Up/down ring', text: 'S0: S1 S3; S1: S2 S0; S2: S3 S1; S3: S0 S2' },
  { label: 'Six-state chain', text: 'S0: S0 S1; S1: S2 S2; S2: S3 S3; S3: S3 S4; S4: S5 S5; S5: S0 S0' },
  { label: 'Three states', text: 'A: A B; B: A C; C: A C' },
];

const ENCODINGS: { name: StateEncName; label: string }[] = [
  { name: 'binary', label: 'Binary' },
  { name: 'gray', label: 'Gray' },
  { name: 'onehot', label: 'One-hot' },
];

function Diagram({ r, enc, width }: { r: StateEncResult; enc: StateEncName; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 460));
  const h = Math.min(w, 330);
  const n = r.input.states.length;
  const R = Math.min(w, h) / 2 - 46;
  const rad = 17;
  const cx = w / 2;
  const cy = h / 2;
  const pos = r.input.states.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), a };
  });
  const codes = r.codings.find((x) => x.name === enc)!.codes;
  const edges: { from: number; to: number; label: string }[] = [];
  r.input.next.forEach(([a, b], i) => {
    if (a === b) edges.push({ from: i, to: a, label: '0,1' });
    else {
      edges.push({ from: i, to: a, label: '0' });
      edges.push({ from: i, to: b, label: '1' });
    }
  });
  const items = edges.map((e, j) => {
    const p = pos[e.from]!;
    if (e.from === e.to) {
      const lx = p.x + Math.cos(p.a) * (rad + 9);
      const ly = p.y + Math.sin(p.a) * (rad + 9);
      const tx = p.x + Math.cos(p.a) * (rad + 26);
      const ty = p.y + Math.sin(p.a) * (rad + 26) + 4;
      return (
        <G key={`e${j}`}>
          <Circle cx={lx} cy={ly} r={10} fill="none" stroke={c.textMuted} strokeWidth={1.3} />
          <SvgText x={tx} y={ty} fontSize={10} textAnchor="middle" fill={c.text}>
            {e.label}
          </SvgText>
        </G>
      );
    }
    const q = pos[e.to]!;
    const back = edges.some((f) => f.from === e.to && f.to === e.from);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const bend = back ? 16 : 0;
    const mx = (p.x + q.x) / 2 + nx * bend * 2;
    const my = (p.y + q.y) / 2 + ny * bend * 2;
    // Start and end on the circles, aimed at the control point.
    const s0 = Math.hypot(mx - p.x, my - p.y) || 1;
    const sx = p.x + ((mx - p.x) / s0) * rad;
    const sy = p.y + ((my - p.y) / s0) * rad;
    const e0 = Math.hypot(q.x - mx, q.y - my) || 1;
    const ux = (q.x - mx) / e0;
    const uy = (q.y - my) / e0;
    const ex = q.x - ux * (rad + 1);
    const ey = q.y - uy * (rad + 1);
    const head = `${ex},${ey} ${ex - ux * 8 - uy * 4},${ey - uy * 8 + ux * 4} ${ex - ux * 8 + uy * 4},${ey - uy * 8 - ux * 4}`;
    // Label a little before the middle, so crossing edges keep their labels apart.
    const t = 0.38;
    const lx = (1 - t) ** 2 * sx + 2 * t * (1 - t) * mx + t * t * ex + nx * 8;
    const ly = (1 - t) ** 2 * sy + 2 * t * (1 - t) * my + t * t * ey + ny * 8 + 3;
    return (
      <G key={`e${j}`}>
        <Path d={`M${sx},${sy} Q${mx},${my} ${ex},${ey}`} fill="none" stroke={c.textMuted} strokeWidth={1.3} />
        <Polygon points={head} fill={c.textMuted} />
        <SvgText x={lx} y={ly} fontSize={10} textAnchor="middle" fill={c.text}>
          {e.label}
        </SvgText>
      </G>
    );
  });
  return (
    <Svg width={w} height={h}>
      <G>
        {items}
        {r.input.states.map((s, i) => (
          <G key={`s${i}`}>
            <Circle cx={pos[i]!.x} cy={pos[i]!.y} r={rad} fill={c.accent} fillOpacity={0.2} stroke={c.accent} strokeWidth={1.5} />
            <SvgText x={pos[i]!.x} y={pos[i]!.y - 1} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
            <SvgText x={pos[i]!.x} y={pos[i]!.y + 10} fontSize={codes[i]!.length > 4 ? 7 : 9} textAnchor="middle" fill={c.text}>
              {codes[i]}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function StateEncLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [enc, setEnc] = useState<StateEncName>('binary');
  const [width, setWidth] = useState(320);
  const parsed = parseStateEnc(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StateEncResult>(() => solveStateEnc(parseStateEnc(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStateEnc(parsed.values));
  const r = last;
  const coding = r.codings.find((x) => x.name === enc)!;
  const s = useStepper(coding.equations.length, `${JSON.stringify(r.input)}|${enc}`);
  const eq = coding.equations[s.index]!;

  return (
    <Screen title="State encoding: binary, Gray, one-hot" subtitle="The same state machine coded three ways: how many flip-flops, and how big the next-state logic becomes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={text === ex.text} onPress={() => setText(ex.text)} testID={`se-example-${i}`} />
              ))}
            </Row>
            <Input label="State table: state: next for X = 0, next for X = 1 (parts separated by ;)" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="characters" testID="se-table" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="se-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="se-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              {ENCODINGS.map((x) => (
                <Chip key={x.name} label={x.label} selected={enc === x.name} onPress={() => setEnc(x.name)} testID={`se-enc-${x.name}`} />
              ))}
            </Row>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="se-equations">
              {coding.equations.map((e) => `${e.lhs} = ${e.rhs}`).join('\n')}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`State diagram with ${r.input.states.length} states and their ${coding.label} codes: ${r.input.states.map((st, i) => `${st} ${coding.codes[i]}`).join(', ')}.`}
            >
              <Diagram r={r} enc={enc} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="State, with its code" />
              <LegendItem color={c.textMuted} mark="→" label="Transition, labelled with X" />
            </Row>
            <StepControls s={s} note={eq.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Codes and cost</T>
            <MonoTable
              label="Each state with its next states and its three codes"
              header={['State', 'X=0', 'X=1', 'Binary', 'Gray', 'One-hot']}
              rows={r.input.states.map((st, i) => [st, r.input.states[r.input.next[i]![0]]!, r.input.states[r.input.next[i]![1]]!, r.codings[0]!.codes[i]!, r.codings[1]!.codes[i]!, r.codings[2]!.codes[i]!])}
              testID="se-table-codes"
            />
            <MonoTable
              label="Flip-flops and literals of the next-state logic for each encoding"
              header={['Encoding', 'Flip-flops', 'Literals']}
              rows={r.codings.map((x) => [x.label + (r.best.includes(x.name) ? ' ★' : ''), String(x.flipFlops), String(x.literals)])}
              testID="se-cost"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'binary: ⌈log₂ n⌉ flip-flops, codes 0, 1, 2…\nGray: code i = i XOR (i >> 1); neighbours differ in 1 bit\none-hot: n flip-flops, D_S = Σ (previous state · input)\nunused codes = don\u2019t-cares for the next-state logic'}
            </T>
            <T variant="small">{'Fewer flip-flops usually means more logic between them. Gray codes help when the machine mostly steps to a neighbour (counters, rings); one-hot suits FPGAs, which have many flip-flops, and long chains of states; binary suits small machines in custom logic. The best code depends on the machine, as the examples show.'}</T>
            <T variant="caption" tone="faint">
              {'Binary and Gray codes follow the order the states are typed in; other assignments can do better. Cost counts literals of the minimal sum of products for D flip-flops (Quine–McCluskey: fewest products, then fewest literals), not output logic, shared gates or wiring. The one-hot form assumes exactly one flip-flop is 1 and needs a reset into the first state.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stateenc" />
      </Stack>
    </Screen>
  );
}
