import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { EDGECOL_EXAMPLES, parseEdgeCol, solveEdgeCol, type EdgeColFields, type EdgeColResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const MID = W / 2;
const RING = 122;

/** People on a ring. The meetings of the chosen round are thick. */
function Graph({ r, at }: { r: EdgeColResult; at: number }) {
  const { c } = useTheme();
  const { people, meetings } = r.input;
  const spot = people.map((_, i) => {
    const a = (2 * Math.PI * i) / people.length - Math.PI / 2;
    return { x: MID + RING * Math.cos(a), y: MID + RING * Math.sin(a) };
  });
  const order = meetings.map((_, i) => i).sort((a, b) => Number(r.round[a] === at) - Number(r.round[b] === at));
  return (
    <Svg width={W} height={W}>
      <G>
        {order.map((i) => {
          const [a, b] = meetings[i]!;
          const now = r.round[i] === at;
          const done = r.round[i]! < at;
          return <Line key={i} x1={spot[a]!.x} y1={spot[a]!.y} x2={spot[b]!.x} y2={spot[b]!.y} stroke={now ? c.accent : done ? c.secondary : c.textMuted} strokeWidth={now ? 6 : 1.8} strokeOpacity={now ? 1 : 0.75} strokeDasharray={now || done ? undefined : '4 5'} />;
        })}
        {people.map((p, i) => (
          <G key={p}>
            <Circle cx={spot[i]!.x} cy={spot[i]!.y} r={19} fill={c.card} stroke={c.text} strokeWidth={1.6} />
            <SvgText x={spot[i]!.x} y={spot[i]!.y + 5} fontSize={p.length > 2 ? 12 : 14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {p}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const START = EDGECOL_EXAMPLES[0]!.fields;

export default function EdgeColLab() {
  const { c } = useTheme();
  const [t, setT] = useState<EdgeColFields>(START);
  const parsed = parseEdgeCol(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EdgeColResult>(() => solveEdgeCol(parseEdgeCol(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEdgeCol(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const note = r.steps[s.index]!.note;

  return (
    <Screen title="Edge colouring" subtitle="Put meetings into as few rounds as possible, so that nobody has two at the same time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EDGECOL_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`edc-example-${i}`} />
              ))}
            </Row>
            <Input label="Meetings, as pairs" value={t.meetings} onChangeText={(meetings) => setT({ meetings })} multiline numberOfLines={3} autoCorrect={false} autoCapitalize="characters" testID="edc-meetings" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="edc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="edc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.input.people.length} people on a ring, joined by ${r.input.meetings.length} meetings. ${note}`} style={{ alignItems: 'center' }}>
              <Graph r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="━" label="this round" />
              <LegendItem color={c.secondary} mark="─" label="earlier rounds" />
              <LegendItem color={c.textMuted} mark="┄" label="later rounds" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Why not fewer?</T>
            <T variant="body" testID="edc-reason">
              {r.reason}
            </T>
            <T variant="small" testID="edc-greedy">{`Without planning, giving each meeting in the typed order the first round that is free, you would use ${r.greedy}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"D = most meetings of one person\nfewest rounds = D or D + 1"}
            </T>
            <T variant="small">{"Meetings are edges, rounds are colours. Edges that share a vertex need different colours. The fewest colours are called the chromatic index."}</T>
            <T variant="small">{"Vizing’s theorem: for a graph without double edges the answer is always D or D + 1, never more."}</T>
            <T variant="small">{"If the people form two groups, such as teachers and classes, D rounds always do. This is König’s theorem."}</T>
            <T variant="small">{"A league of n teams needs n − 1 rounds when n is even. When n is odd, one team rests in every round and n rounds are needed."}</T>
            <T variant="caption" tone="faint">
              {"Every pair meets at most once, every meeting takes one round, and there are enough rooms. With repeated meetings Vizing’s simple rule no longer holds. Deciding between D and D + 1 is a hard problem for large graphs; this page searches all plans for up to 21 meetings."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="edgecol" />
      </Stack>
    </Screen>
  );
}
