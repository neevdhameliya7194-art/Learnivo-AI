import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { describeRelation, parseClocks, showVector, solveClocks, type ClockResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string; a: string; b: string }[] = [
  { label: 'A message chain', text: 'P1 a\nP1 b send m1\nP2 c\nP2 d recv m1\nP2 e send m2\nP3 f recv m2\nP1 g', a: 'g', b: 'f' },
  { label: 'Crossing messages', text: 'P1 a send x\nP2 b send y\nP1 c recv y\nP2 d recv x\nP1 e', a: 'a', b: 'b' },
  { label: 'Four processes', text: 'P1 a send x\nP2 b\nP2 c recv x\nP3 d send y\nP2 e recv y\nP2 f send z\nP1 g recv z\nP4 h\nP1 i send w\nP4 j recv w', a: 'd', b: 'j' },
];

/** A space-time diagram: one line per process, events left to right in the order given, arrows for messages. */
function Diagram({ r, width }: { r: ClockResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.processes;
  const rowH = 52;
  const h = n * rowH + 10;
  const left = 34;
  const step = (width - left - 16) / Math.max(1, r.rows.length - 1);
  const x = (i: number) => left + i * step;
  const y = (p: number) => 24 + p * rowH;
  const sendAt = new Map<string, number>();
  r.rows.forEach((e, i) => e.kind === 'send' && sendAt.set(e.message!, i));
  return (
    <Svg width={width} height={h}>
      {Array.from({ length: n }, (_, p) => (
        <Line key={`p${p}`} x1={left - 6} y1={y(p)} x2={width - 8} y2={y(p)} stroke={c.textFaint} strokeWidth={1.5} />
      ))}
      {Array.from({ length: n }, (_, p) => (
        <SvgText key={`l${p}`} x={4} y={y(p) + 4} fontSize={12} fontWeight="700" fill={c.textMuted}>
          {`P${p + 1}`}
        </SvgText>
      ))}
      {r.rows.map((e, i) => {
        if (e.kind !== 'recv') return null;
        const s = sendAt.get(e.message!)!;
        const from = r.rows[s]!;
        const x1 = x(s);
        const y1 = y(from.process);
        const x2 = x(i);
        const y2 = y(e.process);
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const tip = (d: number, a: number) => `${x2 - 7 * Math.cos(ang) - d * Math.cos(ang + a)},${y2 - 7 * Math.sin(ang) - d * Math.sin(ang + a)}`;
        return (
          <G key={`m${e.name}`}>
            <Line x1={x1} y1={y1} x2={x2 - 7 * Math.cos(ang)} y2={y2 - 7 * Math.sin(ang)} stroke={c.secondary} strokeWidth={1.5} />
            <Polygon points={`${x2 - 6 * Math.cos(ang)},${y2 - 6 * Math.sin(ang)} ${tip(8, 0.45)} ${tip(8, -0.45)}`} fill={c.secondary} />
          </G>
        );
      })}
      {r.rows.map((e, i) => (
        <G key={e.name}>
          <Circle cx={x(i)} cy={y(e.process)} r={6} fill={e.kind === 'local' ? c.card : c.accent} stroke={c.accent} strokeWidth={2} />
          <SvgText x={x(i)} y={y(e.process) - 11} fontSize={11} fontWeight="600" fill={c.text} textAnchor="middle">
            {`${e.name}:${e.lamport}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function ClocksLab() {
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [width, setWidth] = useState(320);
  const parsed = parseClocks(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ClockResult>(() => solveClocks(parseClocks(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveClocks(parsed.values));
  const r = last;
  const ea = r.rows.find((e) => e.name === a.trim());
  const eb = r.rows.find((e) => e.name === b.trim());

  return (
    <Screen title="Lamport and vector clocks" subtitle="Logical time in a distributed system: timestamps for every event, and which events happened before others." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text}
                  onPress={() => {
                    setText(e.text);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`lc-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label='Events in order, one per line: "P1 a", "P1 b send m1", "P2 c recv m1"'
              value={text}
              onChangeText={setText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 140 }}
              testID="lc-events"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3">Space-time diagram</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.input.processes} processes, ${r.rows.length} events, ${r.rows.filter((e) => e.kind === 'recv').length} messages. Each event's timestamps are listed in the table below.`}>
              <Diagram r={r} width={width} />
            </View>
            <MonoTable label="Timestamps of every event" header={['event', 'process', 'Lamport', 'vector']} rows={r.rows.map((e) => [e.name, `P${e.process + 1}`, String(e.lamport), showVector(e.vector)])} testID="lc-table" />
            {r.rows.map((e) => (
              <T key={e.name} variant="small" testID="lc-why">
                {`${e.name} (P${e.process + 1}): ${e.why}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Did one happen before the other?</T>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="First event" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="lc-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Second event" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="lc-b" />
              </View>
            </Row>
            <T variant="small" testID="lc-relation" accessibilityLiveRegion="polite">
              {ea && eb ? describeRelation(ea, eb) : `Type two event names from the list (${r.rows.map((e) => e.name).join(', ')}).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Lamport clock: add 1 before every event; a message carries the sender’s time, and the receiver takes max(own, received) + 1. If a happened before b then L(a) < L(b), but not the other way round.'}</T>
            <T variant="small">{'Vector clock: one counter per process. Receiving takes the entry-by-entry maximum, then adds 1 to your own entry. a happened before b exactly when V(a) ≤ V(b) in every entry; otherwise they are concurrent.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 4 processes and 30 events, typed in an order that respects every message (each send before its receive). Messages are point to point and each is received once. Clocks start at 0 and add 1 per event.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="clocks" />
      </Stack>
    </Screen>
  );
}
