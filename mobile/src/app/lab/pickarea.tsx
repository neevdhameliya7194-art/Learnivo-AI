import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parsePick, PICK_EXAMPLES, PICK_MAX, solvePick, type PickResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The shape on its grid: round dots inside, square ones on the edge. */
function Board({ r, width }: { r: PickResult; width: number }) {
  const { c } = useTheme();
  const right = Math.max(4, ...r.corners.map((p) => p.x));
  const top = Math.max(4, ...r.corners.map((p) => p.y));
  const w = Math.min(Math.max(width, 260), 380);
  const g = Math.min((w - 40) / right, 280 / top);
  const X = (x: number) => 26 + x * g;
  const Y = (y: number) => 12 + (top - y) * g;
  const has = (list: { x: number; y: number }[], x: number, y: number) => list.some((p) => p.x === x && p.y === y);
  const dots = Array.from({ length: (right + 1) * (top + 1) }, (_, i) => ({ x: i % (right + 1), y: Math.floor(i / (right + 1)) }));
  return (
    <Svg width={X(right) + 14} height={Y(0) + 26}>
      <G>
        <Polygon points={r.corners.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2.2} />
        {dots.map(({ x, y }) =>
          has(r.border, x, y) ? (
            <Rect key={`${x} ${y}`} x={X(x) - 5} y={Y(y) - 5} width={10} height={10} fill={c.warning} stroke={c.text} strokeWidth={1} />
          ) : has(r.inside, x, y) ? (
            <Circle key={`${x} ${y}`} cx={X(x)} cy={Y(y)} r={5} fill={c.secondary} stroke={c.text} strokeWidth={1} />
          ) : (
            <Circle key={`${x} ${y}`} cx={X(x)} cy={Y(y)} r={1.6} fill={c.textMuted} />
          ),
        )}
        {Array.from({ length: right + 1 }, (_, x) => (
          <SvgText key={`x${x}`} x={X(x)} y={Y(0) + 21} fontSize={11} textAnchor="middle" fill={c.text}>
            {x}
          </SvgText>
        ))}
        {Array.from({ length: top + 1 }, (_, y) => (
          <SvgText key={`y${y}`} x={15} y={Y(y) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {y}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

const START = PICK_EXAMPLES[0]!.text;

export default function PickAreaLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const [width, setWidth] = useState(320);
  const parsed = parsePick(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PickResult>(() => solvePick(parsePick(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.corners)) setLast(solvePick(parsed.values));
  const r = last;
  const num = (v: number) => String(v).replace('-', '−');
  const steps = r.edges.map((e) => e.steps).join(' + ');

  return (
    <Screen title="Pick’s theorem" subtitle="Find the area of a shape on a grid by counting dots." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PICK_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`pk-example-${i}`} />
              ))}
            </Row>
            <Input label={`Corners x,y in order round the shape (0 to ${PICK_MAX})`} value={text} onChangeText={setText} autoCorrect={false} testID="pk-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pk-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Count the dots</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`A shape with ${r.corners.length} corners on a grid. ${r.inside.length} grid points are inside and ${r.border.length} are on the edge.`} style={{ alignItems: 'center' }}>
              <Board r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label={`inside: I = ${r.inside.length}`} />
              <LegendItem color={c.warning} mark="■" label={`on the edge: B = ${r.border.length}`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Checked another way</T>
            <MonoTable label="Edges of the shape" header={['from', 'to', 'gcd', 'x₁y₂ − x₂y₁']} rows={r.edges.map((e) => [`${e.from.x},${e.from.y}`, `${e.to.x},${e.to.y}`, String(e.steps), num(e.cross)])} testID="pk-table" />
            <T variant="small" testID="pk-border">{`Dots on the edge: an edge passes gcd(|Δx|, |Δy|) dots, so B = ${steps} = ${r.border.length}.`}</T>
            <T variant="small" testID="pk-shoelace">{`Shoelace rule: the last column adds up to ${num(r.twice)}. Half of its size is ${r.area}, the same area.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Area = I + B ÷ 2 − 1'}
            </T>
            <T variant="small">{'Turned round, it counts the dots inside without looking at them: I = area − B ÷ 2 + 1. Programming contests often ask for this.'}</T>
            <T variant="small">{'A triangle with no dots except its three corners always has area ½, however long and thin it is. Try “Empty triangle”.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: every corner on a grid point, no holes, and edges that do not cross. Each hole adds 1 to the formula. There is no such simple rule in three dimensions.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pickarea" />
      </Stack>
    </Screen>
  );
}
