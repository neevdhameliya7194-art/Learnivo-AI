import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { PHIL_STRATEGY_LABEL, parsePhilosophers, philOrder, solvePhilosophers, type PhilResult, type PhilRow, type PhilStrategy } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const STRATEGIES: PhilStrategy[] = ['naive', 'ordered', 'oddeven', 'waiter'];

const EXAMPLES: { label: string; n: string; strategy: PhilStrategy; steps: string }[] = [
  { label: 'Everyone grabs the left fork', n: '5', strategy: 'naive', steps: 'P1 P2 P3 P4 P5 P1 P2' },
  { label: 'Lower-numbered fork first', n: '5', strategy: 'ordered', steps: 'P1 P2 P3 P4 P5 P4 P4 P3 P3 P2 P2' },
  { label: 'Odd left, even right', n: '4', strategy: 'oddeven', steps: 'P1 P2 P3 P4 P1 P3 P1 P3 P2 P4' },
  { label: 'Waiter, 4 seats for 5', n: '5', strategy: 'waiter', steps: 'P1 P2 P3 P4 P5 P4 P4 P5' },
];

const deg = (a: number) => (a * Math.PI) / 180;

/** The round table at one step: philosophers, forks next to whoever holds them, and wait-for arrows. */
function Table({ row, n, width }: { row: PhilRow; n: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 300);
  const h = 250;
  const cx = w / 2;
  const cy = h / 2;
  const R = 92;
  const at = (angle: number, rad: number) => ({ x: cx + rad * Math.cos(deg(angle)), y: cy + rad * Math.sin(deg(angle)) });
  const pAngle = (p: number) => -90 + ((p - 1) * 360) / n;
  const gap = 360 / n;
  const held = (p: number) => row.holder.filter((x) => x === p).length;
  return (
    <Svg width={w} height={h}>
      <G>
        <Circle cx={cx} cy={cy} r={R - 32} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
        {row.holder.map((by, i) => {
          const f = i + 1;
          // Fork f lies between P(f − 1) and Pf; a held fork slides towards its holder.
          const mid = pAngle(f) - gap / 2;
          const angle = by === 0 ? mid : by === f ? mid + gap * 0.3 : mid - gap * 0.3;
          const rad = by ? R - 22 : R - 40;
          const a = at(angle, rad - 9);
          const b = at(angle, rad + 9);
          const t = at(angle, rad - 20);
          return (
            <G key={`f${f}`}>
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={by ? c.text : c.textMuted} strokeWidth={by ? 3.5 : 2.5} strokeLinecap="round" />
              <SvgText x={t.x} y={t.y + 3} fontSize={9} fill={c.text} textAnchor="middle">
                {`F${f}`}
              </SvgText>
            </G>
          );
        })}
        {row.waits.map((fork, i) => {
          const p = i + 1;
          const by = fork ? row.holder[fork - 1]! : 0;
          if (!by || by === p) return null;
          const a = at(pAngle(p), R);
          const b = at(pAngle(by), R);
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ex = b.x - (dx / len) * 18;
          const ey = b.y - (dy / len) * 18;
          const nx = -dy / len;
          const ny = dx / len;
          return (
            <G key={`w${p}`}>
              <Line x1={a.x + (dx / len) * 18} y1={a.y + (dy / len) * 18} x2={ex} y2={ey} stroke={c.danger} strokeWidth={2} strokeDasharray="4 3" />
              <Line x1={ex} y1={ey} x2={ex - (dx / len) * 7 + nx * 4} y2={ey - (dy / len) * 7 + ny * 4} stroke={c.danger} strokeWidth={2} />
              <Line x1={ex} y1={ey} x2={ex - (dx / len) * 7 - nx * 4} y2={ey - (dy / len) * 7 - ny * 4} stroke={c.danger} strokeWidth={2} />
            </G>
          );
        })}
        {Array.from({ length: n }, (_, i) => {
          const p = i + 1;
          const k = held(p);
          const pos = at(pAngle(p), R);
          const fill = k === 2 ? c.accent : k === 1 ? c.warning : c.cardAlt;
          return (
            <G key={`p${p}`}>
              <Circle cx={pos.x} cy={pos.y} r={17} fill={fill} fillOpacity={k ? 0.3 : 1} stroke={p === row.who ? c.text : c.border} strokeWidth={p === row.who ? 2.5 : 1} />
              <SvgText x={pos.x} y={pos.y + 4} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {`P${p}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function PhilosophersLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [strategy, setStrategy] = useState<PhilStrategy>(e0.strategy);
  const [steps, setSteps] = useState(e0.steps);
  const [width, setWidth] = useState(300);
  const parsed = parsePhilosophers(n, strategy, steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PhilResult>(() => solvePhilosophers(parsePhilosophers(e0.n, e0.strategy, e0.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePhilosophers(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const count = r.input.n;

  return (
    <Screen title="Dining philosophers" subtitle="Philosophers share forks round a table: replay who acts when, watch a deadlock form, and see how ordering the forks or a waiter prevents it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && strategy === e.strategy && steps === e.steps}
                  onPress={() => {
                    setN(e.n);
                    setStrategy(e.strategy);
                    setSteps(e.steps);
                  }}
                  testID={`ph-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Which fork first</T>
            <Row wrap gap={space.xs}>
              {STRATEGIES.map((k) => (
                <Chip key={k} label={PHIL_STRATEGY_LABEL[k]} selected={strategy === k} onPress={() => setStrategy(k)} testID={`ph-strategy-${k}`} />
              ))}
            </Row>
            <Input label="Philosophers (2 to 8)" value={n} onChangeText={setN} keyboardType="number-pad" testID="ph-n" />
            <Input label="Order they act in, such as P1 P2 P3" value={steps} onChangeText={setSteps} autoCapitalize="characters" autoCorrect={false} testID="ph-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ph-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ph-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ph-order">
              {`First → second fork: ${Array.from({ length: count }, (_, i) => `P${i + 1} F${philOrder(count, r.input.strategy, i + 1).join('→F')}`).join(', ')}.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Table after step ${row.step}: ${row.holder.map((p, f) => `F${f + 1} ${p ? `held by P${p}` : 'on the table'}`).join(', ')}.`}
            >
              <Table row={row} n={count} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Eating (2 forks)" />
              <LegendItem color={c.warning} mark="●" label="Holds 1 fork" />
              <LegendItem color={c.danger} mark="┅" label="Waits for" />
            </Row>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Forks and meals after each step"
              header={['#', 'Who', 'Forks held', 'Meals']}
              rows={r.rows.map((x) => [String(x.step), `P${x.who}`, x.holder.map((p, f) => (p ? `F${f + 1}:P${p}` : '')).filter(Boolean).join(' ') || '—', String(x.meals.reduce((a, b) => a + b, 0))])}
              testID="ph-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Deadlock needs all four Coffman conditions: mutual exclusion (a fork has one holder), hold and wait (keep one fork while waiting for the other), no preemption, and circular wait. If everyone takes the left fork first, the circle of waits closes.'}</T>
            <T variant="small">{'Numbering the forks and always taking the lower one first breaks circular wait: the last philosopher reaches for F1 first and cannot close the circle. Odd–even ordering does the same. A waiter that seats at most N − 1 breaks it by counting: one fork is always free for someone.'}</T>
            <T variant="small">{'These prevent deadlock but not starvation: an unlucky philosopher can still wait for ever if its neighbours keep eating. Fair queues or ageing fix that.'}</T>
            <T variant="caption" tone="faint">
              {'Each step is one whole action by the philosopher you name, and a blocked philosopher simply tries again on its next turn. Real threads interleave finer and block in a semaphore queue instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="philosophers" />
      </Stack>
    </Screen>
  );
}
