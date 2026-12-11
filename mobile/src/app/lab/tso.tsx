import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseTso, solveTso, type TsoMode, type TsoOutcome, type TsoResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string; order: string; mode: TsoMode }[] = [
  { label: 'Late write rolled back', text: 'R1(A) R2(A) W1(A) W2(A) C2', order: '', mode: 'basic' },
  { label: 'Thomas write rule', text: 'R1(A) W2(A) C2 W1(A) C1', order: '', mode: 'thomas' },
  { label: 'Late read', text: 'W2(A) R1(A) W1(B) C1 R2(B) C2', order: '', mode: 'basic' },
  { label: 'Three transactions', text: 'R1(A) R2(B) W3(A) W2(A) R3(B) W1(B) C3', order: '', mode: 'basic' },
];
const MODES: { id: TsoMode; label: string }[] = [
  { id: 'basic', label: 'Basic timestamp ordering' },
  { id: 'thomas', label: 'Thomas write rule' },
];
const OUTCOME_NAME: Record<TsoOutcome, string> = {
  run: 'runs',
  ignored: 'ignored',
  rejected: 'rolled back',
  skipped: 'skipped',
  commit: 'commits',
  'no-commit': 'cannot commit',
};

/** Operations as a strip of boxes coloured by outcome, and the item timestamps after the chosen step. */
function TsoView({ r, index, width }: { r: TsoResult; index: number; width: number }) {
  const { c } = useTheme();
  const colour = (o: TsoOutcome) => (o === 'run' || o === 'commit' ? c.accent : o === 'ignored' ? c.secondary : c.danger);
  const boxW = 64;
  const boxH = 30;
  const perRow = Math.max(1, Math.floor((width - 8) / (boxW + 6)));
  const opRows = Math.ceil(r.rows.length / perRow);
  const top = opRows * (boxH + 8) + 26;
  const maxTs = r.input.order.length;
  const barX = 56;
  const barW = Math.max(60, width - barX - 40);
  const rowH = 46;
  const now = r.rows[index]!;
  const h = top + r.items.length * rowH + 8;
  return (
    <Svg width={width} height={h}>
      {r.rows.map((row, i) => {
        const x = 4 + (i % perRow) * (boxW + 6);
        const y = 4 + Math.floor(i / perRow) * (boxH + 8);
        const col = colour(row.outcome);
        const future = i > index;
        return (
          <G key={i}>
            <Rect x={x} y={y} width={boxW} height={boxH} rx={6} fill={col} fillOpacity={future ? 0.05 : 0.2} stroke={i === index ? c.text : col} strokeWidth={i === index ? 2.5 : 1.2} strokeDasharray={future ? '4 3' : undefined} />
            <SvgText x={x + boxW / 2} y={y + 19} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {row.op.text}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={4} y={top - 8} fontSize={11} fontWeight="700" fill={c.text}>
        {`Item timestamps after step ${now.step}`}
      </SvgText>
      {r.items.map((item, i) => {
        const y = top + i * rowH;
        const bars: [string, number, string][] = [
          ['R-TS', now.rts[item]!, c.secondary],
          ['W-TS', now.wts[item]!, c.accent],
        ];
        return (
          <G key={item}>
            <SvgText x={4} y={y + 26} fontSize={13} fontWeight="700" fill={c.text}>
              {item}
            </SvgText>
            {bars.map(([label, v, col], k) => {
              const by = y + 4 + k * 19;
              return (
                <G key={label}>
                  <SvgText x={barX - 4} y={by + 12} fontSize={10} textAnchor="end" fill={c.text}>
                    {label}
                  </SvgText>
                  <Rect x={barX} y={by} width={barW} height={15} rx={4} fill={col} fillOpacity={0.07} stroke={col} strokeWidth={0.8} />
                  {v > 0 ? <Rect x={barX} y={by} width={(barW * v) / maxTs} height={15} rx={4} fill={col} fillOpacity={0.35} /> : null}
                  <SvgText x={barX + barW + 6} y={by + 12} fontSize={11} fontWeight="700" fill={c.text}>
                    {String(v)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
      <Line x1={0} y1={top - 22} x2={width} y2={top - 22} stroke={c.border} strokeWidth={1} />
    </Svg>
  );
}

export default function TsoLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [order, setOrder] = useState(e0.order);
  const [mode, setMode] = useState<TsoMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseTso(text, order, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TsoResult>(() => solveTso(parseTso(e0.text, e0.order, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTso(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const tsLine = r.input.order.map((t) => `TS(T${t}) = ${r.ts[t]}`).join(', ');

  return (
    <Screen title="Timestamp ordering" subtitle="Concurrency control without locks: each read and write checks the item's read and write timestamps, and a transaction that arrives too late is rolled back." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && order === e.order && mode === e.mode}
                  onPress={() => {
                    setText(e.text);
                    setOrder(e.order);
                    setMode(e.mode);
                  }}
                  testID={`ts-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`ts-mode-${m.id}`} />
              ))}
            </Row>
            <Input label="Schedule: R1(A) reads, W2(B) writes, C1 commits" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="ts-text" />
            <Input label="Timestamp order, oldest first (blank: T1, T2, T3 …)" value={order} onChangeText={setOrder} autoCapitalize="characters" autoCorrect={false} placeholder="T1 T2" testID="ts-order" />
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
            <T variant="small" testID="ts-stamps">
              {tsLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${row.step}: ${row.op.text} ${OUTCOME_NAME[row.outcome]}. ${r.items.map((x) => `${x}: R-TS ${row.rts[x]}, W-TS ${row.wts[x]}`).join('; ')}.`}
            >
              <TsoView r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Runs or commits" />
              <LegendItem color={c.secondary} mark="■" label="Ignored (Thomas rule)" />
              <LegendItem color={c.danger} mark="■" label="Rolled back or skipped" />
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Each operation, what happens and the item timestamps after it"
              header={['#', 'Op', 'Result', ...r.items.map((x) => `${x} R/W`)]}
              rows={r.rows.map((x) => [String(x.step), x.op.text, OUTCOME_NAME[x.outcome], ...r.items.map((it) => `${x.rts[it]}/${x.wts[it]}`)])}
              testID="ts-rows"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Read by T: allowed if TS(T) ≥ W-TS(X), then R-TS(X) = max(R-TS(X), TS(T)). Otherwise T is rolled back.'}</T>
            <T variant="small">{'Write by T: rolled back if TS(T) < R-TS(X). If TS(T) < W-TS(X), basic ordering rolls T back but the Thomas write rule just ignores the obsolete write. Otherwise the write runs and W-TS(X) = TS(T).'}</T>
            <T variant="small">{'No locks means no waiting and no deadlock, but rollbacks can repeat (starvation). Basic ordering gives conflict-serializable schedules in timestamp order; the Thomas rule gives view-serializable ones.'}</T>
            <T variant="caption" tone="faint">
              {'Each transaction keeps its timestamp; a rolled-back transaction’s later operations are skipped here (a real system restarts it with a new timestamp). Commits do not change timestamps, and this basic protocol does not stop reads of uncommitted data (no recoverability check).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tso" />
      </Stack>
    </Screen>
  );
}
