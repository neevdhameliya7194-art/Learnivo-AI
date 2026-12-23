import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { ASYNC_KIND_NAME, asyncState, parseAsync, solveAsync, type AsyncCase, type AsyncResult, type AsyncTable } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Critical', text: '00: 00 11\n01: 00 01\n11: 00 11\n10: 00 10' },
  { label: 'Noncritical', text: '00: 00 11\n01: 01 11\n11: 01 11\n10: 00 11' },
  { label: 'Never settles', text: '00: 00 01\n01: 00 11\n11: 11 10\n10: 11 00' },
  { label: 'Made safe', text: '00: 00 01\n01: 00 11\n11: 10 11\n10: 00 11' },
  { label: 'Three variables', text: '000: 000 011\n001: 000 001\n010: 000 110\n011: 000 011\n100: 000 100\n101: 001 101\n110: 010 110\n111: 011 111' },
];

/** Places of the states: a square for two variables, a cube for three. Neighbours differ in one digit. */
function place(t: AsyncTable, s: number, width: number) {
  const bit = (i: number) => (s >> (t.bits - 1 - i)) & 1;
  const w = Math.min(width, 380);
  const left = (width - w) / 2;
  if (t.bits === 2) return { x: left + (bit(1) ? w - 60 : 60), y: bit(0) ? 190 : 40 };
  // The back is shifted so that no slanted arrow of the front runs through a state.
  return { x: left + (bit(2) ? w - 82 : 30) + (bit(0) ? 54 : 0), y: (bit(1) ? 210 : 100) - (bit(0) ? 55 : 0) };
}

function States({ t, k, width }: { t: AsyncTable; k: AsyncCase; width: number }) {
  const { c } = useTheme();
  const R = 21;
  return (
    <Svg width={width} height={t.bits === 2 ? 230 : 246}>
      {k.moves.map((m, i) => {
        const [a, b] = [place(t, m.from, width), place(t, m.to, width)];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
        // Moves in both directions lie side by side.
        const side = k.moves.some((q) => q.from === m.to && q.to === m.from) ? 6 : 0;
        const [ox, oy] = [-uy * side, ux * side];
        const [x1, y1, x2, y2] = [a.x + ux * R + ox, a.y + uy * R + oy, b.x - ux * (R + 2) + ox, b.y - uy * (R + 2) + oy];
        const color = k.races.includes(m.from) ? c.danger : c.textMuted;
        return (
          <G key={i}>
            <Line x1={x1} y1={y1} x2={x2 - ux * 7} y2={y2 - uy * 7} stroke={color} strokeWidth={2} strokeDasharray={m.changed.length > 1 ? '5 4' : undefined} />
            <Polygon points={`${x2},${y2} ${x2 - ux * 10 - uy * 5},${y2 - uy * 10 + ux * 5} ${x2 - ux * 10 + uy * 5},${y2 - uy * 10 - ux * 5}`} fill={color} />
          </G>
        );
      })}
      {t.next.map((_, s) => {
        const { x, y } = place(t, s, width);
        const used = k.reach.includes(s);
        const end = k.ends.includes(s);
        const color = end ? c.accent : k.loop.includes(s) ? c.warning : s === k.start ? c.secondary : c.textMuted;
        return (
          <G key={s} opacity={used ? 1 : 0.55}>
            <Circle cx={x} cy={y} r={R} fill={c.card} />
            <Circle cx={x} cy={y} r={R} fill={color} fillOpacity={used ? 0.18 : 0} stroke={color} strokeWidth={used ? 2.5 : 1} />
            {end ? <Circle cx={x} cy={y} r={R - 4} fill="none" stroke={color} strokeWidth={1.5} /> : null}
            <SvgText x={x} y={y + 4} textAnchor="middle" fontSize={t.bits === 2 ? 14 : 12} fontWeight="700" fill={c.text}>
              {asyncState(t, s)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function AsyncRaceLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [at, setAt] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseAsync(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AsyncResult>(() => solveAsync(parseAsync(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.table)) {
    setLast(solveAsync(parsed.values));
    setAt(0);
  }
  const r = last;
  const t = r.table;
  const k = r.cases[Math.min(at, r.cases.length - 1)]!;
  const nm = (s: number) => asyncState(t, s);

  return (
    <Screen title="Races in asynchronous circuits" subtitle="Two variables must change. Which one is first?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={x.text === text} onPress={() => setText(x.text)} testID={`ar-example-${i}`} />
              ))}
            </Row>
            <Input label="Next state for every state" value={text} onChangeText={setText} multiline autoCorrect={false} testID="ar-text" />
            <T variant="caption" tone="faint">
              Each row: the state y1 y2, a colon, then the next state for x = 0 and for x = 1. For two inputs give four next states, for x = 00, 01, 11 and 10.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ar-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ar-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted">
              Choose a stable state and the change of the input
            </T>
            <Row wrap gap={space.xs}>
              {r.cases.map((x, i) => (
                <Chip key={i} label={`${nm(x.start)}, x ${t.columns[x.from]} → ${t.columns[x.to]}`} selected={x === k} onPress={() => setAt(i)} testID={`ar-case-${i}`} />
              ))}
            </Row>
            <T variant="bodyStrong" testID="ar-case" accessibilityLiveRegion="polite">
              {k.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              testID="ar-graph"
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Possible changes: ${k.moves.map((m) => `${nm(m.from)} to ${nm(m.to)}`).join(', ') || 'none'}. Stable at the end: ${k.ends.map(nm).join(', ') || 'none'}.`}
            >
              <States t={t} k={k} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="○" label="start" />
              <LegendItem color={c.accent} mark="◎" label="stable: can end here" />
              <LegendItem color={c.danger} mark="→" label="race" />
              <LegendItem color={c.warning} mark="↻" label="endless changes" />
            </Row>
            <T variant="caption" tone="faint">
              A dashed arrow means that the variables change at the same moment.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            {k.lines.map((line, i) => (
              <T key={i} variant="small" testID="ar-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All input changes</T>
            <MonoTable
              label="Every stable state, every input change, the kind of race and where the circuit can end"
              testID="ar-table"
              header={['from', 'x', 'ends in', 'kind']}
              rows={r.cases.map((x) => [nm(x.start), `${t.columns[x.from]}→${t.columns[x.to]}`, x.ends.map(nm).join(' ') || '–', ASYNC_KIND_NAME[x.kind]])}
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">An asynchronous circuit has no clock. When two state variables must change together, one is always a little faster, and nobody knows which one.</T>
            <T variant="small">The race is noncritical if every order ends in the same stable state. It is critical if the last state depends on which variable is faster. A critical race is a design fault.</T>
            <T variant="small">The cure is a better state assignment: number the states so that every change alters one digit only, if needed by way of an extra state, as in the example “Made safe”.</T>
            <T variant="caption" tone="faint">
              Every order of changes is followed, also two at the same moment. The input changes one bit at a time and waits until the circuit is stable (fundamental mode). Hazards inside the gates and essential hazards are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="asyncrace" />
      </Stack>
    </Screen>
  );
}
