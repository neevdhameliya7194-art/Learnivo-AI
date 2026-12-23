import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseTsp, showPlate, solveTsp, type TspResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Five towns', text: 'A 0 0\nB 6 1\nC 2 5\nD 7 6\nE 3 2' },
  { label: 'Nearest goes wrong', text: 'A 0 0\nB 1 0\nC −2 0\nD 4 0\nE −7 1\nF 11 1' },
  { label: 'Rectangle', text: 'A 0 0\nB 4 3\nC 4 0\nD 0 3' },
  { label: 'Eight towns', text: 'A 1 1\nB 8 2\nC 3 7\nD 9 8\nE 5 4\nF 1 5\nG 6 9\nH 7 5' },
];

/** The map: the best trip built up to this step, and the nearest-city trip as a dashed line. */
function MapDrawing({ r, step, width }: { r: TspResult; step: number; width: number }) {
  const { c } = useTheme();
  const { points, names } = r.input;
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  const [w, h] = [Math.max(...xs) - Math.min(...xs) || 1, Math.max(...ys) - Math.min(...ys) || 1];
  const pad = 26;
  const scale = Math.min((width - 2 * pad) / w, 250 / h);
  const height = h * scale + 2 * pad;
  const X = (i: number) => pad + (width - 2 * pad - w * scale) / 2 + (points[i]!.x - Math.min(...xs)) * scale;
  const Y = (i: number) => height - pad - (points[i]!.y - Math.min(...ys)) * scale;
  const path = r.steps[step]!.path;
  return (
    <Svg width={width} height={height}>
      {r.greedy.map((a, i) => {
        const b = r.greedy[(i + 1) % r.greedy.length]!;
        return <Line key={`g${i}`} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke={c.warning} strokeWidth={2} strokeDasharray="4 5" />;
      })}
      {path.slice(1).map((b, i) => (
        <Line key={`p${i}`} x1={X(path[i]!)} y1={Y(path[i]!)} x2={X(b)} y2={Y(b)} stroke={c.accent} strokeWidth={5} strokeOpacity={0.75} />
      ))}
      {names.map((name, i) => {
        const on = path.includes(i);
        return (
          <G key={name}>
            <Circle cx={X(i)} cy={Y(i)} r={14} fill={c.card} stroke={on ? c.accent : c.textMuted} strokeWidth={on ? 3 : 1.5} />
            <SvgText x={X(i)} y={Y(i) + 4} fontSize={name.length > 3 ? 9 : 12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {name.slice(0, 4)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function TspLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseTsp(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TspResult>(() => solveTsp(parseTsp(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTsp(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const name = (i: number) => r.input.names[i]!;

  return (
    <Screen title="Travelling salesman problem" subtitle="The shortest round trip through every city, without trying them all." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, text: t }, i) => (
                <Chip key={label} label={label} selected={t === text} onPress={() => setText(t)} testID={`ts-example-${i}`} />
              ))}
            </Row>
            <Input label="Cities: name, x and y, one on each line" value={text} onChangeText={setText} multiline autoCorrect={false} testID="ts-cities" />
            <T variant="caption" tone="faint">
              3 to 9 cities. The trip starts and ends in the first one, and distances are straight lines.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ts-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ts-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Map of ${r.input.names.length} cities. Path so far: ${step.path.map(name).join(', ')}, length ${showPlate(step.length)}. Nearest-city trip: ${r.greedy.map(name).join(', ')}, and back.`}
            >
              <MapDrawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="━" label={`shortest trip so far: ${showPlate(step.length)}`} />
              <LegendItem color={c.warning} mark="- -" label="always to the nearest city" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ts-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'C(S, j) = min over i in S − {j}\n          of C(S − {j}, i) + d(i, j)\ntime n² · 2ⁿ, memory n · 2ⁿ'}
            </T>
            <T variant="small">If the best trip goes through a set of cities and ends in j, then the part before j is itself the shortest way through that set. Only the set matters, not the order inside it.</T>
            <T variant="small">On a flat map the shortest trip never crosses itself: two crossing roads can always be swapped for two shorter ones.</T>
            <T variant="caption" tone="faint">
              The table still doubles with every new city, so this works up to about 20 to 25 cities. No fast exact method is known (the problem is NP-hard). Large maps use good guesses such as 2-opt, or cutting planes. If two trips are equally short, one of them is shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tsp" />
      </Stack>
    </Screen>
  );
}
