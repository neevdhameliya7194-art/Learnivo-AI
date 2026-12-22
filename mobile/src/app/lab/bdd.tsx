import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseBdd, solveBdd, walkBdd, type BddResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Majority of three', text: 'AB + BC + CA', order: 'A B C' },
  { label: 'Good order', text: 'AB + CD + EF', order: 'A B C D E F' },
  { label: 'Bad order', text: 'AB + CD + EF', order: 'A C E B D F' },
  { label: 'Parity', text: 'A ^ B ^ C ^ D', order: 'A B C D' },
];

/** The diagram, one row per variable, with the path of the chosen inputs drawn thick. */
function Diagram({ r, path, width }: { r: BddResult; path: number[]; width: number }) {
  const { c } = useTheme();
  const levels = r.input.order.map((_, k) => r.nodes.filter((x) => x.level === k));
  const used = levels.map((row, k) => ({ row, k })).filter((x) => x.row.length);
  const rowH = 62;
  const left = 22;
  const rad = Math.min(15, (width - left) / (Math.max(1, ...levels.map((x) => x.length)) * 2.5));
  const pos = new Map<number, { x: number; y: number }>();
  used.forEach(({ row }, i) => row.forEach((x, j) => pos.set(x.id, { x: left + ((width - left) * (j + 0.5)) / row.length, y: 22 + i * rowH })));
  const bottom = 22 + used.length * rowH;
  const ends = [0, 1].filter((t) => r.root === t || r.nodes.some((x) => x.low === t || x.high === t));
  ends.forEach((t) => pos.set(t, { x: left + (width - left) * (ends.length === 1 ? 0.5 : t ? 0.7 : 0.3), y: bottom }));
  const taken = new Set(path.slice(1).map((to, i) => `${path[i]}-${to}`));
  const edge = (from: number, to: number, high: boolean) => {
    const a = pos.get(from)!;
    const b = pos.get(to)!;
    const on = taken.has(`${from}-${to}`);
    // The two branches leave on their own side and bend, so they do not lie on each other.
    const side = high ? 1 : -1;
    const midX = (a.x + b.x) / 2 + side * (12 + Math.abs(b.y - a.y) * 0.06);
    return (
      <Path
        key={`${from}${high ? 'h' : 'l'}`}
        d={`M ${a.x + side * rad * 0.6} ${a.y + rad * 0.8} Q ${midX} ${(a.y + b.y) / 2} ${b.x + side * 3} ${b.y - (to < 2 ? 13 : rad)}`}
        fill="none"
        stroke={high ? c.accent : c.secondary}
        strokeWidth={on ? 4 : 1.6}
        strokeDasharray={high ? undefined : '5 4'}
      />
    );
  };
  return (
    <Svg width={width} height={bottom + 24}>
      {used.map(({ k }, i) => (
        <SvgText key={k} x={4} y={26 + i * rowH} fontSize={12} fontWeight="700" fill={c.text}>
          {r.input.order[k]}
        </SvgText>
      ))}
      <G>{r.nodes.flatMap((x) => [edge(x.id, x.low, false), edge(x.id, x.high, true)])}</G>
      {r.nodes.map((x) => {
        const p = pos.get(x.id)!;
        return (
          <G key={x.id}>
            <Circle cx={p.x} cy={p.y} r={rad} fill={c.card} stroke={path.includes(x.id) ? c.warning : c.text} strokeWidth={path.includes(x.id) ? 3 : 1.4} />
            <SvgText x={p.x} y={p.y + 4} fontSize={Math.min(12, rad)} fontWeight="700" textAnchor="middle" fill={c.text}>
              {r.input.order[x.level]}
            </SvgText>
          </G>
        );
      })}
      {ends.map((t) => {
        const p = pos.get(t)!;
        const on = path[path.length - 1] === t;
        return (
          <G key={t}>
            <Rect x={p.x - 14} y={p.y - 13} width={28} height={26} rx={4} fill={c.card} stroke={on ? c.warning : c.text} strokeWidth={on ? 3 : 1.4} />
            <SvgText x={p.x} y={p.y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(t)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function BddLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [order, setOrder] = useState(e0.order);
  const [on, setOn] = useState<string[]>(['A', 'C']);
  const [width, setWidth] = useState(320);
  const parsed = parseBdd(text, order);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BddResult>(() => solveBdd(parseBdd(e0.text, e0.order).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBdd(parsed.values));
  const r = last;
  const vars = r.input.order;
  const walk = walkBdd(r, vars.map((v) => (on.includes(v) ? '1' : '0')).join(''));
  const tested = walk.path.filter((x) => x > 1).map((x) => vars[r.nodes[x - 2]!.level]!);
  const name = (id: number) => (id < 2 ? `box ${id}` : `n${id - 1}`);
  const walkText = `${vars.map((v) => `${v} = ${on.includes(v) ? 1 : 0}`).join(', ')}: ${tested.length ? `test ${tested.join(', then ')}; ` : ''}output ${walk.value}.${tested.length < vars.length ? ` Only ${tested.length} of ${vars.length} variables had to be tested.` : ''}`;

  return (
    <Screen title="Binary decision diagrams" subtitle="A whole truth table as a small graph: test one variable at a time and share what repeats." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={text === x.text && order === x.order}
                  onPress={() => {
                    setText(x.text);
                    setOrder(x.order);
                  }}
                  testID={`bdd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Function of up to 6 variables (A' is NOT, + is OR, AB is AND, ^ is XOR)" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="bdd-text" />
            <Input label="Order in which variables are tested" value={order} onChangeText={setOrder} autoCapitalize="characters" autoCorrect={false} testID="bdd-order" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bdd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            {r.best.size < r.nodes.length ? <Chip label={`Use the best order: ${r.best.order.join(' ')}`} onPress={() => setOrder(r.best.order.join(' '))} testID="bdd-best" /> : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bdd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="bdd-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The diagram</T>
            <T variant="small">Tap a variable to switch it between 0 and 1, and follow the thick path from the top.</T>
            <Row wrap gap={space.xs}>
              {vars.map((v) => (
                <Chip key={v} label={`${v} = ${on.includes(v) ? 1 : 0}`} selected={on.includes(v)} onPress={() => setOn(on.includes(v) ? on.filter((x) => x !== v) : [...on, v])} testID={`bdd-var-${v}`} />
              ))}
            </Row>
            <T variant="smallStrong" testID="bdd-walk" accessibilityLiveRegion="polite">
              {walkText}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Decision diagram with ${r.nodes.length} decision nodes, tested in the order ${vars.join(', ')}. ${walkText} Every node is listed in the table below.`}
            >
              <Diagram r={r} path={walk.path} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="┅" label="Variable is 0" />
              <LegendItem color={c.accent} mark="━" label="Variable is 1" />
              <LegendItem color={c.warning} mark="○" label="On the path" />
            </Row>
            {r.nodes.length ? (
              <MonoTable
                label="Nodes of the diagram"
                header={['Node', 'Tests', 'If 0', 'If 1']}
                rows={r.nodes.map((x) => [name(x.id), vars[x.level]!, name(x.low), name(x.high)])}
                testID="bdd-table"
              />
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Shannon: F = x′·F(x=0) + x·F(x=1)'}
            </T>
            <T variant="small">{'Two rules reduce the tree: merge nodes that test the same variable and lead to the same places, and remove a node whose two branches go to the same place.'}</T>
            <T variant="small">{'For one fixed order the reduced diagram is unique, so two circuits are equal exactly when their diagrams are equal. That is how chip-design tools check logic.'}</T>
            <T variant="caption" tone="faint">
              {'The variable order matters a great deal. This lab tries every order because there are at most 6 variables; for large functions finding the best order is itself a hard problem, and some functions, such as multiplication, are large in every order.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bdd" />
      </Stack>
    </Screen>
  );
}
