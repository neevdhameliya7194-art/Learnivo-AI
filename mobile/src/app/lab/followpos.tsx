import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseFollowpos, showPositions, solveFollowpos, type FollowposResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = ['(a|b)*abb', '(a|b)*a(a|b)', 'a*b*', 'aa|ba', '(ab|c)*'];

/** The syntax tree: leaves in reading order, each node under its operator. */
function Tree({ r, at, width }: { r: FollowposResult; at: number; width: number }) {
  const { c } = useTheme();
  const { nodes } = r;
  const x: number[] = [];
  let leaf = 0;
  // Children come before parents, so one pass places every node.
  nodes.forEach((n) => x.push(n.children.length ? n.children.reduce((s, k) => s + x[k]!, 0) / n.children.length : leaf++));
  const w = Math.max(width, leaf * 46);
  const X = (i: number) => ((x[i]! + 0.5) / leaf) * w;
  const Y = (i: number) => 22 + nodes[i]!.depth * 46;
  const height = 22 + Math.max(...nodes.map((n) => n.depth)) * 46 + 36;
  return (
    <Svg width={w} height={height}>
      {nodes.flatMap((n) => n.children.map((k) => <Line key={k} x1={X(n.id)} y1={Y(n.id)} x2={X(k)} y2={Y(k)} stroke={c.textMuted} strokeWidth={1.4} />))}
      {nodes.map((n) => {
        const colour = n.nullable ? c.warning : c.secondary;
        return (
          <G key={n.id}>
            <Circle cx={X(n.id)} cy={Y(n.id)} r={15} fill={c.bgElevated} />
            <Circle cx={X(n.id)} cy={Y(n.id)} r={15} fill={n.id === at ? c.accent : colour} fillOpacity={n.id > at ? 0 : 0.22} stroke={n.id > at ? c.textMuted : n.id === at ? c.accent : colour} strokeWidth={n.id === at ? 3 : 1.6} />
            <SvgText x={X(n.id)} y={Y(n.id) + 5} fontSize={15} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.label}
            </SvgText>
            {n.position === null ? null : (
              <SvgText x={X(n.id)} y={Y(n.id) + 29} fontSize={11} textAnchor="middle" fill={c.text}>
                {String(n.position)}
              </SvgText>
            )}
          </G>
        );
      })}
    </Svg>
  );
}

export default function FollowposLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!);
  const [width, setWidth] = useState(320);
  const parsed = useMemo(() => parseFollowpos(text), [text]);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FollowposResult>(() => solveFollowpos(parseFollowpos(EXAMPLES[0]!).values!));
  if (parsed.values && parsed.values.regex !== last.regex) setLast(solveFollowpos(parsed.values));
  const r = last;
  const s = useStepper(r.nodes.length, r.regex);
  const node = r.nodes[Math.min(s.index, r.nodes.length - 1)]!;

  return (
    <Screen title="Regular expression straight to a DFA" subtitle="Skip the NFA: number the letters, find which can follow which, and read off the states." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x} label={x} selected={text === x} onPress={() => setText(x)} testID={`fw-example-${i}`} />
              ))}
            </Row>
            <Input label="Regular expression" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="fw-regex" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Write | or + for or, * for repetition, and ε for the empty string.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">{`Syntax tree of (${r.regex})#`}</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <ScrollView horizontal tabIndex={0}>
                <View accessible accessibilityRole="image" accessibilityLabel={`Syntax tree with ${r.nodes.length} nodes. Now at ${node.label}. ${node.note}`}>
                  <Tree r={r} at={node.id} width={width} />
                </View>
              </ScrollView>
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="○" label="This step" />
              <LegendItem color={c.warning} mark="○" label="Nullable" />
              <LegendItem color={c.secondary} mark="○" label="Not nullable" />
            </Row>
            <StepControls s={s} note={node.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">followpos</T>
            <MonoTable label="followpos of every position" header={['position', 'symbol', 'followpos']} rows={r.follow.map((f, i) => [String(i + 1), r.symbols[i]!, showPositions(f)])} testID="fw-follow" />
            <T variant="h3">The DFA</T>
            <MonoTable
              label="Transition table of the DFA"
              header={['state', ...r.alphabet, 'positions']}
              rows={r.states.map((x, i) => [`${i === 0 ? '→' : ''}${x.accepting ? '*' : ''}${x.name}`, ...x.moves, showPositions(x.positions)])}
              testID="fw-dfa"
            />
            <T variant="caption" tone="faint">
              → marks the start state and * an accepting state. ∅ is the dead state.
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="fw-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Only two rules fill followpos. At a concatenation, firstpos of the right side joins followpos of every position in lastpos of the left side. At a star, firstpos of the inside joins followpos of every position in its lastpos.</T>
            <T variant="small">The start state is firstpos of the root. From a state, reading a goes to the union of followpos over its positions that hold a. A state accepts when it holds the position of #.</T>
            <T variant="caption" tone="faint">
              {'The method does not promise the smallest DFA, so minimise afterwards. This page takes up to 11 symbols, 4 different ones, and 16 states.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="followpos" />
      </Stack>
    </Screen>
  );
}
