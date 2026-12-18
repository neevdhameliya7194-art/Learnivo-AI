import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseBully, solveBully, type BullyResult, type BullyStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: P8 crashed, P5 notices', n: '8', crashed: '8', initiator: '5' },
  { label: 'Lowest process starts', n: '6', crashed: '6', initiator: '1' },
  { label: 'Two crashes', n: '7', crashed: '7, 5', initiator: '2' },
  { label: 'The next in line notices', n: '6', crashed: '6', initiator: '5' },
];

interface Arrow {
  from: number;
  to: number;
  color: string;
  dashed: boolean;
  /** Draw on the left of the line so a reply sits beside its message. */
  shift: number;
}

/** Processes on a ring with the messages of one step as arrows. */
function Ring({ r, step, width }: { r: BullyResult; step: BullyStep; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const h = 260;
  const w = Math.min(width, 380);
  const cx = w / 2;
  const cy = h / 2;
  const ring = Math.min(w / 2 - 30, h / 2 - 28);
  const rad = 17;
  const dead = new Set(r.input.crashed);
  const pos = (p: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (p - 1)) / n;
    return { x: cx + ring * Math.cos(a), y: cy + ring * Math.sin(a) };
  };
  const arrows: Arrow[] = [];
  if (step.kind === 'election') {
    for (const t of step.to) arrows.push({ from: step.from, to: t, color: c.accent, dashed: dead.has(t), shift: 4 });
    for (const o of step.ok) arrows.push({ from: o, to: step.from, color: c.secondary, dashed: false, shift: 4 });
  } else for (const t of step.to) arrows.push({ from: step.from, to: t, color: c.warning, dashed: dead.has(t), shift: 0 });
  const fill = (p: number) => (dead.has(p) ? c.danger : p === step.from ? c.accent : p === r.winner && step.kind === 'coordinator' ? c.warning : c.textMuted);
  return (
    <Svg width={w} height={h}>
      <G>
        {arrows.map((e) => {
          const a = pos(e.from);
          const b = pos(e.to);
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / len;
          const uy = (b.y - a.y) / len;
          const ox = -uy * e.shift;
          const oy = ux * e.shift;
          const x1 = a.x + ux * rad + ox;
          const y1 = a.y + uy * rad + oy;
          const x2 = b.x - ux * (rad + 2) + ox;
          const y2 = b.y - uy * (rad + 2) + oy;
          const head = `${x2},${y2} ${x2 - 9 * ux - 4.5 * uy},${y2 - 9 * uy + 4.5 * ux} ${x2 - 9 * ux + 4.5 * uy},${y2 - 9 * uy - 4.5 * ux}`;
          return (
            <G key={`${e.from}-${e.to}-${e.color}`}>
              <Line x1={x1} y1={y1} x2={x2 - 6 * ux} y2={y2 - 6 * uy} stroke={e.color} strokeWidth={2} strokeDasharray={e.dashed ? '4 4' : undefined} />
              <Polygon points={head} fill={e.color} />
            </G>
          );
        })}
        {Array.from({ length: n }, (_, i) => i + 1).map((p) => {
          const { x, y } = pos(p);
          return (
            <G key={p}>
              <Circle cx={x} cy={y} r={rad} fill={fill(p)} fillOpacity={0.25} stroke={fill(p)} strokeWidth={2} strokeDasharray={dead.has(p) ? '3 3' : undefined} />
              <SvgText x={x} y={y + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {dead.has(p) ? `P${p}✕` : `P${p}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function BullyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [crashed, setCrashed] = useState(e0.crashed);
  const [initiator, setInitiator] = useState(e0.initiator);
  const [width, setWidth] = useState(320);
  const parsed = parseBully(n, crashed, initiator);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BullyResult>(() => solveBully(parseBully(e0.n, e0.crashed, e0.initiator).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBully(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Bully election" subtitle="Choosing a new coordinator when the old one crashes: the highest live process wins. Watch every ELECTION, OK and COORDINATOR message." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && crashed === e.crashed && initiator === e.initiator}
                  onPress={() => {
                    setN(e.n);
                    setCrashed(e.crashed);
                    setInitiator(e.initiator);
                  }}
                  testID={`bu-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of processes, P1 to Pn (2 to 12)" value={n} onChangeText={setN} keyboardType="number-pad" testID="bu-n" />
            <Input label="Crashed processes (may be empty), such as 8 or 7, 5" value={crashed} onChangeText={setCrashed} autoCapitalize="characters" autoCorrect={false} testID="bu-crashed" />
            <Input label="Process that notices and starts the election" value={initiator} onChangeText={setInitiator} autoCapitalize="characters" autoCorrect={false} testID="bu-initiator" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bu-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bu-ring">
              {`The ring algorithm with the same ${r.alive.length} live processes would send ${r.ring} messages (ELECTION once round the ring, then COORDINATOR once round).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The messages, one step at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${s.index + 1}. ${step.note}`}
            >
              <Ring r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="ELECTION (dashed: to a crashed process)" />
              <LegendItem color={c.secondary} mark="→" label="OK reply" />
              <LegendItem color={c.warning} mark="→" label="COORDINATOR" />
              <LegendItem color={c.danger} mark="✕" label="Crashed" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Messages in each step"
              header={['#', 'From', 'Sends', 'To', 'OK from']}
              rows={r.steps.map((x, i) => [String(i + 1), `P${x.from}`, x.kind === 'election' ? 'ELECTION' : 'COORDINATOR', x.to.map((p) => `P${p}`).join(' ') || '—', x.kind === 'election' ? x.ok.map((p) => `P${p}`).join(' ') || 'none' : '—'])}
              testID="bu-table"
            />
            <T variant="small" testID="bu-counts">
              {`Totals: ${r.election} ELECTION + ${r.ok} OK + ${r.coordinator} COORDINATOR = ${r.total} messages.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The process with the highest number among those still alive always wins: a higher live process "bullies" every lower one out of the election with an OK.'}</T>
            <T variant="small">{'Worst case (of n processes only the top one has crashed and P1 notices): n(n − 1)/2 ELECTION and (n − 1)(n − 2)/2 OK messages, so O(n²). Best case (the next in line notices): one ELECTION to the dead coordinator, no OK, and n − 2 COORDINATOR messages.'}</T>
            <T variant="small">{'It assumes reliable messages and a known timeout to decide that a process has crashed. A crashed process that recovers holds an election and, if it has the highest number, takes over again.'}</T>
            <T variant="caption" tone="faint">
              {'Messages are counted as sent, including those to crashed processes, since a sender cannot know who has crashed. Real elections overlap in time; here each elector is shown in turn, lowest first, which gives the same counts. The ring figure is the simple version where one election runs alone.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bully" />
      </Stack>
    </Screen>
  );
}
