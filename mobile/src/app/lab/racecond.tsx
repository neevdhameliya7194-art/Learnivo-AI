import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRace, raceOpText, showRace, solveRace, type RaceResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Lost update', start: '5', ops: '+1 -1', schedule: 'T1 T1 T2 T2 T1 T2', lock: false },
  { label: 'Same, with a lock', start: '5', ops: '+1 -1', schedule: 'T1 T1 T2 T2 T1 T2', lock: true },
  { label: 'Two deposits', start: '100', ops: '+50 *2', schedule: 'T2 T1 T1 T1 T2 T2', lock: false },
  { label: 'Three counters', start: '0', ops: '+1 +1 +1', schedule: 'T1 T2 T3 T1 T2 T3 T1 T2 T3', lock: false },
];

/** One column per thread, time running down, and the shared value on the right. */
function Timeline({ r, width, at }: { r: RaceResult; width: number; at: number }) {
  const { c } = useTheme();
  const n = r.input.ops.length;
  const rowH = 26;
  const top = 26;
  const xCol = 52;
  const colW = (width - xCol - 22) / n;
  const small = n > 3 ? 9 : 11;
  return (
    <Svg width={width} height={top + r.rows.length * rowH + 6}>
      {r.input.ops.map((_, i) => (
        <SvgText key={i} x={22 + colW * (i + 0.5)} y={16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`T${i + 1}`}
        </SvgText>
      ))}
      <SvgText x={width - xCol / 2} y={16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        x
      </SvgText>
      {r.rows.map((row, i) => {
        const y = top + i * rowH;
        const color = row.overwrites ? c.danger : row.action === 'store' ? c.accent : row.action === 'load' ? c.secondary : row.action === 'wait' ? c.warning : c.textFaint;
        return (
          <G key={i} opacity={i <= at ? 1 : 0.35}>
            <Line x1={0} y1={y} x2={width} y2={y} stroke={c.text} strokeOpacity={0.12} />
            <SvgText x={4} y={y + 17} fontSize={10} fill={c.text}>
              {String(row.step)}
            </SvgText>
            <Rect x={24 + colW * row.thread} y={y + 3} width={colW - 4} height={rowH - 6} rx={5} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={i === at ? 2.4 : 1} />
            <SvgText x={22 + colW * (row.thread + 0.5)} y={y + 17} fontSize={small} textAnchor="middle" fill={c.text}>
              {row.action === 'wait' ? 'waits' : `${row.code}${row.overwrites ? ' !' : ''}`}
            </SvgText>
            <SvgText x={width - xCol / 2} y={y + 17} fontSize={12} fontWeight={row.action === 'store' ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {showRace(row.x)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function RaceLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRace(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RaceResult>(() => solveRace(parseRace(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRace(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const most = Math.max(...r.outcomes.map((o) => o.ways));

  return (
    <Screen title="Race condition" subtitle="Two threads change one variable at the same time. Whose change survives?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.start === x.start && f.ops === x.ops && f.schedule === x.schedule && f.lock === x.lock} onPress={() => setF(x)} testID={`rc-example-${i}`} />
              ))}
            </Row>
            <Input label="Shared x starts as" value={f.start} onChangeText={(start) => setF({ ...f, start })} autoCorrect={false} testID="rc-start" />
            <Input label="What each thread does to x (2 to 4 threads)" value={f.ops} onChangeText={(ops) => setF({ ...f, ops })} autoCapitalize="none" autoCorrect={false} testID="rc-ops" />
            <Input label="Whose turn it is, step by step" value={f.schedule} onChangeText={(schedule) => setF({ ...f, schedule })} autoCapitalize="characters" autoCorrect={false} testID="rc-schedule" />
            <Row wrap gap={space.xs}>
              <Chip label="No lock" selected={!f.lock} onPress={() => setF({ ...f, lock: false })} testID="rc-nolock" />
              <Chip label="Use a lock" selected={f.lock} onPress={() => setF({ ...f, lock: true })} testID="rc-lock" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted">
              {r.input.ops.map((o, i) => `T${i + 1}: ${raceOpText(o)}`).join('   ')}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline of ${r.rows.length} steps. ${r.rows.map((q) => `${q.step}: T${q.thread + 1} ${q.action}, x is ${showRace(q.x)}`).join('. ')}.`}
            >
              <Timeline r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="r" label="Load" />
              <LegendItem color={c.accent} mark="x" label="Store" />
              <LegendItem color={c.danger} mark="!" label="Store that loses an update" />
              {r.input.lock ? <LegendItem color={c.warning} mark="…" label="Waits for the lock" /> : null}
            </Row>
            <T variant="small" testID="rc-regs">
              {`After step ${row.step}: x = ${showRace(row.x)}, ${row.regs.map((v, i) => `r${i + 1} = ${v === null ? '—' : showRace(v)}`).join(', ')}.`}
            </T>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every way it could end without a lock</T>
            <T variant="small" testID="rc-total">
              {`The steps can be interleaved in ${r.total} ways. ${r.wrong} of them (${Number(((r.wrong / r.total) * 100).toPrecision(3))}%) give a wrong value.`}
            </T>
            {r.outcomes.map((o) => (
              <View key={o.value} style={{ gap: 2 }}>
                <T variant="small" testID="rc-outcome">
                  {`x = ${showRace(o.value)}: ${o.ways} way${o.ways === 1 ? '' : 's'}, ${o.serial ? 'correct' : 'wrong'}`}
                </T>
                <View style={{ height: 8, borderRadius: 4, width: `${Math.max(1.5, (o.ways / most) * 100)}%`, backgroundColor: o.serial ? c.accent : c.danger }} />
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x = x + 1  is really\n  r ← x\n  r ← r + 1\n  x ← r'}
            </T>
            <T variant="small">An update is lost when another thread stores between your load and your store. A lock (or one atomic instruction) makes the three steps behave as one, so nobody can get in between.</T>
            <T variant="small">A program that is right most of the time can still have a race. Tests may pass for months before the unlucky order turns up.</T>
            <T variant="caption" tone="faint">
              Each thread changes x once. Turns you do not type run at the end, in thread order. The count treats every interleaving alike; a real scheduler does not, so it is not the chance of a wrong result. Caches and compiler reordering are left out.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="racecond" />
      </Stack>
    </Screen>
  );
}
