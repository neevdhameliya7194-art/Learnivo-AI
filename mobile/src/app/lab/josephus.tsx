import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { parseJosephus, solveJosephus, type JosephusResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; n: string; k: string }[] = [
  { label: '7 people, every 3rd', n: '7', k: '3' },
  { label: '10 people, every 2nd', n: '10', k: '2' },
  { label: '41 people, every 3rd (the legend)', n: '41', k: '3' },
  { label: '16 people, every 2nd', n: '16', k: '2' },
  { label: '12 people, every 5th', n: '12', k: '5' },
];

/** The circle after `done` people have left: who is out (with the order), who just left, and where counting goes on. */
function CircleView({ r, done, width }: { r: JosephusResult; done: number; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const w = Math.min(Math.max(width, 280), 400);
  const h = w;
  const R = w / 2 - 26;
  const seat = Math.max(7, Math.min(16, (Math.PI * R) / n - 1));
  const outAt = new Map(r.order.slice(0, done).map((p, i) => [p, i + 1]));
  const just = done > 0 ? r.order[done - 1] : null;
  const next = done === 0 ? 1 : r.steps[done - 1]!.next;
  const finished = done === r.order.length;
  return (
    <Svg width={w} height={h}>
      {Array.from({ length: n }, (_, i) => {
        const p = i + 1;
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
        const x = w / 2 + R * Math.cos(ang);
        const y = h / 2 + R * Math.sin(ang);
        const out = outAt.get(p);
        const col = p === just ? c.danger : finished && p === r.survivor ? c.success : out ? c.border : p === next ? c.accent : c.secondary;
        return (
          <G key={`s-${p}`}>
            <Circle cx={x} cy={y} r={seat} fill={col} fillOpacity={out && p !== just ? 0.15 : 0.3} stroke={col} strokeWidth={p === just || p === next || (finished && p === r.survivor) ? 3 : 1.5} strokeDasharray={out && p !== just ? '2 2' : undefined} />
            <SvgText x={x} y={y + 3.5} fontSize={seat > 11 ? 10 : 8} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {String(p)}
            </SvgText>
            {out && n <= 24 ? (
              <SvgText x={w / 2 + (R + seat + 8) * Math.cos(ang)} y={h / 2 + (R + seat + 8) * Math.sin(ang) + 3} fontSize={8} textAnchor="middle" fill={c.text}>
                {`#${out}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      <SvgText x={w / 2} y={h / 2 - 4} fontSize={13} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {finished ? `survivor ${r.survivor}` : `${n - done} left`}
      </SvgText>
      <SvgText x={w / 2} y={h / 2 + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {`k = ${r.input.k}`}
      </SvgText>
    </Svg>
  );
}

export default function JosephusLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseJosephus(n, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JosephusResult>(() => solveJosephus(parseJosephus(e0.n, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJosephus(parsed.values));
  const r = last;
  const st = useStepper(r.order.length + 1, JSON.stringify(r.input));
  const done = st.index;
  const note =
    done === 0
      ? `Start: ${r.input.n} people in a circle; counting starts at person 1.`
      : `Person ${r.order[done - 1]} leaves (#${done}).` + (r.steps[done - 1]!.next !== null ? ` Counting goes on from person ${r.steps[done - 1]!.next}.` : ` Person ${r.survivor} is the survivor.`);

  return (
    <Screen title="Josephus problem" subtitle="People stand in a circle and every k-th one leaves until one is left. Watch the circle shrink, then get the survivor from a recurrence, and for k = 2 from a closed form." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && k === e.k}
                  onPress={() => {
                    setN(e.n);
                    setK(e.k);
                  }}
                  testID={`jo-example-${i}`}
                />
              ))}
            </Row>
            <Input label="People in the circle n (1 to 60)" value={n} onChangeText={setN} keyboardType="number-pad" testID="jo-n" />
            <Input label="Every k-th person leaves (1 to 100)" value={k} onChangeText={setK} keyboardType="number-pad" testID="jo-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jo-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="jo-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circle</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.n} people in a circle. ${done === 0 ? 'Nobody has left yet.' : `Left so far, in order: ${r.order.slice(0, done).join(', ')}.`}`}
              style={{ alignItems: 'center' }}
            >
              <CircleView r={r} done={done} width={width} />
            </View>
            <StepControls s={st} note={note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="●" label="leaves now" />
              <LegendItem color={c.accent} mark="●" label="count starts here" />
              <LegendItem color={c.border} mark="○" label="already out (#order)" />
              <LegendItem color={c.success} mark="●" label="survivor" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The recurrence</T>
            <T variant="small">{`J(1) = 0 and J(m) = (J(m − 1) + k) mod m, counting places from 0. When one person leaves, the circle of m becomes a circle of m − 1 that starts k places further on.`}</T>
            <T variant="small" testID="jo-table">
              {`Survivor for m = 1 … ${r.input.n} (k = ${r.input.k}): ${r.table.join(', ')}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Simulating takes about n·k steps with a list; the recurrence needs only n steps and no list at all.'}</T>
            <T variant="small">{'For k = 2 every power of two n = 2^p gives survivor 1; each extra person moves the survivor two places on, so n = 2^p + L gives 2L + 1 (rotate n one bit to the left in binary).'}</T>
            <T variant="small">{'The same counting-out idea appears in round-robin elimination and in circular linked list exercises.'}</T>
            <T variant="caption" tone="faint">{'Counting starts at person 1, and the person who starts the count is counted as 1. People are numbered 1 to n; n is at most 60 here.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="josephus" />
      </Stack>
    </Screen>
  );
}
