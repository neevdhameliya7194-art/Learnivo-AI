import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseRamsey, solveRamsey, type RamseyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Pentagon, 5 people', n: '5', red: '1-2, 2-3, 3-4, 4-5, 5-1' },
  { label: 'Six people', n: '6', red: '1-2, 2-3, 3-4, 4-5, 5-1, 1-6, 3-6' },
  { label: 'K3,3 in red', n: '6', red: '1-4, 1-5, 1-6, 2-4, 2-5, 2-6, 3-4, 3-5, 3-6' },
  { label: 'Seven people', n: '7', red: '1-2, 2-3, 3-4, 4-5, 5-6, 6-7, 7-1, 1-3, 3-5, 5-7' },
];

function Drawing({ r, width }: { r: RamseyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 400));
  const h = w * 0.9;
  const rad = Math.min(w, h) / 2 - 26;
  const n = r.input.n;
  const pos = Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: w / 2 + rad * Math.cos(a), y: h / 2 + rad * Math.sin(a) };
  });
  const hot = new Set<string>();
  for (const t of r.triangles) {
    const [a, b, d] = t.vs;
    hot.add(`${a}-${b}`).add(`${a}-${d}`).add(`${b}-${d}`);
  }
  const lines = [];
  for (let a = 1; a <= n; a++)
    for (let b = a + 1; b <= n; b++) {
      const red = r.isRed(a, b);
      const on = hot.has(`${a}-${b}`);
      lines.push(<Line key={`${a}-${b}`} x1={pos[a - 1]!.x} y1={pos[a - 1]!.y} x2={pos[b - 1]!.x} y2={pos[b - 1]!.y} stroke={red ? c.danger : c.secondary} strokeWidth={on ? 4 : 1.5} strokeDasharray={red ? undefined : '6 4'} strokeOpacity={on ? 1 : 0.7} />);
    }
  return (
    <Svg width={w} height={h}>
      <G>
        {lines}
        {pos.map((p, i) => (
          <G key={i}>
            <Circle cx={p.x} cy={p.y} r={14} fill={c.card} stroke={c.text} strokeWidth={2} />
            <SvgText x={p.x} y={p.y + 4.5} fontSize={13} fontWeight="700" fill={c.text} textAnchor="middle">
              {String(i + 1)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function RamseyLab() {
  const { c } = useTheme();
  const [n, setN] = useState(EXAMPLES[1]!.n);
  const [red, setRed] = useState(EXAMPLES[1]!.red);
  const [width, setWidth] = useState(320);
  const parsed = parseRamsey(n, red);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RamseyResult>(() => solveRamsey(parseRamsey(EXAMPLES[1]!.n, EXAMPLES[1]!.red).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRamsey(parsed.values));
  const r = last;

  return (
    <Screen title="Ramsey numbers: the party problem" subtitle="Among any six people, three are all friends or all strangers. Colour each pair red or blue and find the one-colour triangles." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && red === e.red}
                  onPress={() => {
                    setN(e.n);
                    setRed(e.red);
                  }}
                  testID={`rm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of people (3 to 8)" value={n} onChangeText={setN} keyboardType="number-pad" testID="rm-n" />
            <Input label="Red pairs (friends), such as 1-2, 2-3; every other pair is blue" value={red} onChangeText={setRed} multiline numberOfLines={2} autoCorrect={false} testID="rm-red" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`K${r.input.n} with ${r.redEdges} red and ${r.blueEdges} blue pairs. One-colour triangles: ${r.triangles.length ? r.triangles.map((t) => `${t.vs.join(', ')} ${t.colour}`).join('; ') : 'none'}.`}
              style={{ alignItems: 'center' }}
            >
              <Drawing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="━" label="Red pair (friends)" />
              <LegendItem color={c.secondary} mark="┅" label="Blue pair (strangers), dashed" />
              <LegendItem color={c.textMuted} mark="▲" label="Thick sides: a one-colour triangle" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Counting without looking at every triangle</T>
            <MonoTable label="Red and blue pairs at each person" header={['Person', 'Red', 'Blue', 'Red·blue']} rows={r.vertices.map((v) => [String(v.v), String(v.red), String(v.blue), String(v.mixed)])} testID="rm-table" />
            {r.working.map((line, i) => (
              <T key={i} variant="small" testID={`rm-working-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'R(3, 3) = 6: colour every pair of 6 people red or blue and some 3 of them are joined only by red or only by blue. Proof: person 1 has 5 pairs, so at least 3 have one colour, say red to 2, 3, 4. If any pair among 2, 3, 4 is red, that makes a red triangle; if none is, 2, 3, 4 is a blue triangle.'}</T>
            <T variant="small">{'Five people are not enough: a red pentagon with blue diagonals has no one-colour triangle. Goodman showed that K6 always has at least 2, K7 at least 4 and K8 at least 8.'}</T>
            <T variant="small">{'Counting trick: a two-coloured triangle has exactly two corners where a red side meets a blue side, so one-colour triangles = C(n, 3) − ½ Σ red·blue.'}</T>
            <T variant="caption" tone="faint">
              {'Only two colours and triangles are covered. Larger Ramsey numbers such as R(4, 4) = 18 are known, but R(5, 5) is still unknown; this lab does not search for them.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ramsey" />
      </Stack>
    </Screen>
  );
}
