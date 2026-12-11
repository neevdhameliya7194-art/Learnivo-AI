import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseTwoPl, solveTwoPl, TWOPL_NAMES, type TwoPlEvent, type TwoPlMode, type TwoPlResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string; mode: TwoPlMode }[] = [
  { label: 'T2 waits for T1', text: 'R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2', mode: 'strict' },
  { label: 'Basic 2PL lets go early', text: 'R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2', mode: 'basic' },
  { label: 'Deadlock', text: 'R1(A) R2(B) W1(B) W2(A) C1 C2', mode: 'strict' },
  { label: 'Shared reads', text: 'R1(A) R2(A) R3(B) W1(B) C3 C1 C2', mode: 'basic' },
];
const MODES: TwoPlMode[] = ['basic', 'strict', 'rigorous'];

/** Arrowhead points at (x2, y2) for a line coming from (x1, y1). */
function head(x1: number, y1: number, x2: number, y2: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  return `${x2},${y2} ${x2 - 9 * ux - 4.5 * uy},${y2 - 9 * uy + 4.5 * ux} ${x2 - 9 * ux + 4.5 * uy},${y2 - 9 * uy - 4.5 * ux}`;
}

/** Lock table and wait-for graph after one event. */
function LockView({ r, e, width }: { r: TwoPlResult; e: TwoPlEvent; width: number }) {
  const { c } = useTheme();
  const items = r.schedule.items;
  const rowH = 30;
  const tableH = items.length * rowH + 8;
  const txns = r.schedule.txns;
  const gTop = tableH + 34;
  const cx = (i: number) => 30 + ((width - 60) * (i + 0.5)) / txns.length;
  const gy = gTop + 26;
  const h = gy + 40;
  const waiting = new Set(e.waitFor.map(([t]) => t));
  const arrow = (from: number, to: number, k: number) => {
    const x1 = cx(txns.indexOf(from));
    const x2 = cx(txns.indexOf(to));
    const bend = 22 + k * 6;
    const dir = x2 > x1 ? 1 : -1;
    const ya = gy - (dir === 1 ? bend : -bend);
    const tipX = x2 - dir * 10;
    return (
      <G key={`${from}-${to}`}>
        <Line x1={x1 + dir * 10} y1={gy} x2={(x1 + x2) / 2} y2={ya} stroke={c.danger} strokeWidth={1.8} />
        <Line x1={(x1 + x2) / 2} y1={ya} x2={tipX} y2={gy} stroke={c.danger} strokeWidth={1.8} />
        <Polygon points={head((x1 + x2) / 2, ya, tipX, gy)} fill={c.danger} />
      </G>
    );
  };
  return (
    <Svg width={width} height={h}>
      {items.map((item, i) => {
        const held = e.held.find((x) => x.item === item);
        const y = 4 + i * rowH;
        return (
          <G key={item}>
            <SvgText x={8} y={y + 19} fontSize={12} fontWeight="700" fill={c.text}>
              {item}
            </SvgText>
            {held ? (
              held.txns.map((t, j) => (
                <G key={t}>
                  <Rect x={36 + j * 72} y={y + 2} width={66} height={rowH - 6} rx={6} fill={held.mode === 'X' ? c.accent : c.secondary} fillOpacity={0.22} stroke={held.mode === 'X' ? c.accent : c.secondary} strokeWidth={1.5} />
                  <SvgText x={36 + j * 72 + 33} y={y + 19} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {`T${t} ${held.mode}`}
                  </SvgText>
                </G>
              ))
            ) : (
              <SvgText x={36} y={y + 19} fontSize={11} fill={c.text}>
                free
              </SvgText>
            )}
          </G>
        );
      })}
      <SvgText x={8} y={gTop} fontSize={11} fontWeight="700" fill={c.text}>
        Wait-for graph
      </SvgText>
      {e.waitFor.flatMap(([t, on], k) => on.map((h2) => arrow(t, h2, k)))}
      {txns.map((t, i) => (
        <G key={t}>
          <Circle cx={cx(i)} cy={gy} r={13} fill={waiting.has(t) ? c.danger : c.accent} fillOpacity={0.2} stroke={waiting.has(t) ? c.danger : c.accent} strokeWidth={2} />
          <SvgText x={cx(i)} y={gy + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`T${t}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function TwoPlLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [mode, setMode] = useState<TwoPlMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseTwoPl(text, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TwoPlResult>(() => solveTwoPl(parseTwoPl(e0.text, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTwoPl(parsed.values));
  const r = last;
  const s = useStepper(r.events.length, JSON.stringify(r.input));
  const ev = r.events[s.index]!;

  return (
    <Screen title="Two-phase locking" subtitle="Run a schedule under basic, strict or rigorous 2PL: shared and exclusive locks, waits, the lock point and deadlocks." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && mode === e.mode}
                  onPress={() => {
                    setText(e.text);
                    setMode(e.mode);
                  }}
                  testID={`tp-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m} label={TWOPL_NAMES[m]} selected={mode === m} onPress={() => setMode(m)} testID={`tp-mode-${m}`} />
              ))}
            </Row>
            <Input label="Schedule: R1(A) reads, W2(B) writes, C1 commits, A1 aborts" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="tp-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="tp-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Locks, step by step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After step ${ev.n}: ${ev.locks}. ${ev.waitFor.length ? ev.waitFor.map(([t, on]) => `T${t} waits for ${on.map((x) => `T${x}`).join(' and ')}`).join('. ') : 'Nobody is waiting'}.`}
            >
              <LockView r={r} e={ev} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Shared (S) lock" />
              <LegendItem color={c.accent} mark="■" label="Exclusive (X) lock" />
              <LegendItem color={c.danger} mark="→" label="Waits for" />
            </Row>
            <StepControls s={s} note={ev.text} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable label="Each locking event with the lock table after it" header={['#', 'What happens', 'Locks after']} rows={r.events.map((e) => [String(e.n), e.text, e.locks])} testID="tp-events" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Growing phase: only lock. Shrinking phase: only unlock. The lock point (last lock) orders the transactions, so every 2PL schedule is conflict serializable.'}</T>
            <T variant="small">{'Basic 2PL can let others read uncommitted data (cascading aborts). Strict 2PL keeps X locks to commit; rigorous keeps all locks. None of them prevents deadlock: that needs detection (a wait-for cycle) or a prevention scheme such as wait-die.'}</T>
            <T variant="caption" tone="faint">
              {'Each step is tried in the typed order; a waiting transaction’s later steps wait with it, and the transaction that waited longest goes first. Basic 2PL here knows each transaction’s remaining steps to find its lock point. The run stops at a deadlock instead of choosing a victim.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="twopl" />
      </Stack>
    </Screen>
  );
}
