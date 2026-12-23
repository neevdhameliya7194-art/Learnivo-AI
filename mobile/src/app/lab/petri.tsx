import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parsePetri, showMarking, solvePetri, type PetriResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One printer', net: 'startA: waitA free -> useA\nendA: useA -> waitA free\nstartB: waitB free -> useB\nendB: useB -> waitB free', start: 'waitA waitB free', fire: 'startA startB endA startB' },
  { label: 'Buffer of 2', net: 'make: idle -> ready\nput: ready gap -> idle item\ntake: hungry item -> eating gap\neat: eating -> hungry', start: 'idle hungry 2gap', fire: 'make put make put make put take put' },
  { label: 'Two locks', net: 'A1: a0 X -> a1\nA2: a1 Y -> a2\nA3: a2 -> a0 X Y\nB1: b0 Y -> b1\nB2: b1 X -> b2\nB3: b2 -> b0 X Y', start: 'a0 b0 X Y', fire: 'A1 B1 A2 B2' },
  { label: 'No limit', net: 'make: maker -> maker item\nuse: user item -> user', start: 'maker user', fire: 'make make use make' },
];

/** Tokens as dots, or as a number when there are many. */
function Tokens({ x, y, n }: { x: number; y: number; n: number }) {
  const { c } = useTheme();
  if (n > 4)
    return (
      <SvgText x={x} y={y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
        {n}
      </SvgText>
    );
  const spots = [[], [[0, 0]], [[-5, 0], [5, 0]], [[0, -5], [-5, 4], [5, 4]], [[-5, -5], [5, -5], [-5, 5], [5, 5]]][n]!;
  return (
    <G>
      {spots.map(([dx, dy], i) => (
        <Circle key={i} cx={x + dx!} cy={y + dy!} r={3.6} fill={c.text} />
      ))}
    </G>
  );
}

/** Every place twice: before the step on the left, after it on the right, transitions in between. */
function Net({ r, step, width }: { r: PetriResult; step: number; width: number }) {
  const { c } = useTheme();
  const { places, transitions } = r.input;
  const f = r.frames[step]!;
  const top = 26;
  const h = Math.max(places.length, transitions.length) * 46;
  const PY = (i: number) => top + ((i + 0.5) * h) / places.length;
  const TY = (i: number) => top + ((i + 0.5) * h) / transitions.length;
  const [lx, rx, mid, rad] = [74, width - 74, width / 2, 15];
  const arc = (key: string, x1: number, y1: number, x2: number, y2: number, n: number, on: boolean, colour: string) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const tip = (d: number) => `${(x2 - 8 * Math.cos(a + d)).toFixed(1)},${(y2 - 8 * Math.sin(a + d)).toFixed(1)}`;
    return (
      <G key={key}>
        <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? colour : c.textMuted} strokeWidth={on ? 3 : 1.2} />
        <Path d={`M${x2},${y2}L${tip(0.4)}L${tip(-0.4)}Z`} fill={on ? colour : c.textMuted} />
        {n > 1 ? (
          <SvgText x={x1 + (x2 - x1) * 0.4} y={y1 + (y2 - y1) * 0.4 - 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {n}
          </SvgText>
        ) : null}
      </G>
    );
  };
  const place = (i: number, x: number, m: number[], side: 'start' | 'end') => {
    const changed = side === 'end' && f.before[i] !== f.marking[i];
    return (
      <G key={`${side}${i}`}>
        <Circle cx={x} cy={PY(i)} r={rad} fill={c.card} stroke={changed ? c.accent : c.text} strokeWidth={changed ? 3 : 1.5} />
        <Tokens x={x} y={PY(i)} n={m[i]!} />
        <SvgText x={side === 'start' ? x - rad - 4 : x + rad + 4} y={PY(i) + 4} fontSize={11} textAnchor={side === 'start' ? 'end' : 'start'} fill={c.text}>
          {places[i]}
        </SvgText>
      </G>
    );
  };
  return (
    <Svg width={width} height={top + h + 4}>
      <SvgText x={lx} y={13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        before
      </SvgText>
      <SvgText x={rx} y={13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        after
      </SvgText>
      {transitions.map((t, j) => {
        const on = f.fired && f.tried === j;
        return (
          <G key={t.name}>
            {places.map((_, i) => (t.take[i] ? arc(`i${i}`, lx + rad, PY(i), mid - 6, TY(j), t.take[i]!, on, c.accent) : null))}
            {places.map((_, i) => (t.give[i] ? arc(`o${i}`, mid + 6, TY(j), rx - rad, PY(i), t.give[i]!, on, c.accent) : null))}
          </G>
        );
      })}
      {transitions.map((t, j) => {
        const tried = f.tried === j;
        const ready = f.enabled.includes(j);
        const colour = tried ? (f.fired ? c.accent : c.danger) : ready ? c.secondary : c.textMuted;
        return (
          <G key={t.name}>
            <Rect x={mid - 5} y={TY(j) - 13} width={10} height={26} rx={2} fill={tried || ready ? colour : c.card} stroke={colour} strokeWidth={2} />
            <SvgText x={mid} y={TY(j) - 17} fontSize={11} fontWeight={tried ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {`${t.name}${ready ? ' ✓' : ''}`}
            </SvgText>
          </G>
        );
      })}
      {places.map((_, i) => place(i, lx, f.before, 'start'))}
      {places.map((_, i) => place(i, rx, f.marking, 'end'))}
    </Svg>
  );
}

export default function PetriLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePetri(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PetriResult>(() => solvePetri(parsePetri(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePetri(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;

  return (
    <Screen title="Petri nets" subtitle="Model things that happen side by side, and find out whether they can get stuck." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`pn-example-${i}`} />
              ))}
            </Row>
            <Input label="Transitions, one on each line" value={f.net} onChangeText={(net) => setF({ ...f, net })} multiline autoCorrect={false} autoCapitalize="none" testID="pn-net" />
            <Input label="Tokens at the start" value={f.start} onChangeText={(start) => setF({ ...f, start })} autoCorrect={false} autoCapitalize="none" testID="pn-start" />
            <Input label="Fire in this order" value={f.fire} onChangeText={(fire) => setF({ ...f, fire })} autoCorrect={false} autoCapitalize="none" testID="pn-fire" />
            <T variant="caption" tone="faint">
              Write name: places it takes from -&gt; places it puts in. 2gap means two tokens of gap.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The net at this step. Before: ${showMarking(r.input.places, now.before)}. After: ${showMarking(r.input.places, now.marking)}. ${r.input.transitions.map((t) => `${t.name} takes ${showMarking(r.input.places, t.take)} and puts ${showMarking(r.input.places, t.give)}.`).join(' ')}`}
            >
              <Net r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▮" label="fires in this step" />
              <LegendItem color={c.secondary} mark="✓" label="can fire next" />
              <LegendItem color={c.danger} mark="×" label="tried, but cannot fire" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Everything that can happen</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pn-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A transition can fire when each of its input places holds enough tokens. Firing takes those tokens and puts new ones in the output places. The number of tokens may change.</T>
            <T variant="small">Bounded means that no place can fill up without end. Live means that no part of the system ever dies for good. A net can be free of deadlock and still not be live.</T>
            <T variant="small">Each place is drawn twice here, before and after the step, so that arrows never run both ways. Books draw each place once.</T>
            <T variant="caption" tone="faint">
              Ordinary place/transition nets, without time, colours or inhibitor arcs. One transition fires at a time. The search stops after 500 markings.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="petri" />
      </Stack>
    </Screen>
  );
}
