import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { mvtoOpText, parseMvto, solveMvto, type MvtoResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Late read', schedule: 'R1(A) W1(A) R3(A) W3(A) R2(A) R4(A)' },
  { label: 'Late write', schedule: 'R1(A) R3(A) W2(A) R2(B) W3(B)' },
  { label: 'Chain reaction', schedule: 'W1(A) R2(A) W2(B) R3(B) R3(C) W1(C) R4(A)' },
  { label: 'One long reader', schedule: 'R1(A) W2(A) W2(B) W3(A) W4(B) R1(B) R1(A)' },
];

/** The schedule, and for each item its versions laid along the timestamps for which they are valid. */
function Drawing({ r, step, width }: { r: MvtoResult; step: number; width: number }) {
  const { c } = useTheme();
  const { ops } = r.input;
  const now = r.frames[step]!;
  const per = 6;
  const cw = width / per;
  const opRows = Math.ceil(ops.length / per);
  const top = 22 + opRows * 34 + 16;
  // One column for time 0 and one for each transaction.
  const times = [0, ...r.transactions];
  const label = 22;
  const tw = (width - label - 2) / times.length;
  const X = (t: number) => label + times.indexOf(t) * tw;
  const rowTop = top + 26;
  return (
    <Svg width={width} height={rowTop + r.items.length * 52 + 20}>
      <SvgText x={2} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        The schedule
      </SvgText>
      {ops.map((o, i) => {
        const [x, y] = [(i % per) * cw, 20 + Math.floor(i / per) * 34];
        const here = i === now.done - 1;
        const f = r.frames[i + 1]!;
        const bad = i < now.done && (f.event === 'rollback' || f.event === 'skip');
        const colour = bad ? c.danger : i < now.done ? c.accent : c.textMuted;
        return (
          <G key={i}>
            <Rect x={x + 2} y={y} width={cw - 4} height={28} rx={5} fill={i < now.done ? colour : c.card} fillOpacity={i < now.done ? 0.16 : 1} stroke={colour} strokeWidth={here ? 3 : 1.2} />
            <SvgText x={x + cw / 2} y={y + 18} fontSize={12} fontWeight={here ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {`${bad ? '✕ ' : ''}${mvtoOpText(o)}`}
            </SvgText>
          </G>
        );
      })}
      {times.map((t) => (
        <G key={t}>
          <SvgText x={X(t) + tw / 2} y={top + 12} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {t ? `${now.dead.includes(t) ? '✕ ' : ''}T${t}` : 'before'}
          </SvgText>
          <Line x1={X(t)} y1={top + 18} x2={X(t)} y2={rowTop + r.items.length * 52 - 6} stroke={c.textMuted} strokeWidth={0.8} strokeDasharray="3 4" />
        </G>
      ))}
      {r.items.map((x, i) => {
        const y = rowTop + i * 52;
        const vs = now.versions[x]!;
        return (
          <G key={x}>
            <SvgText x={4} y={y + 25} fontSize={14} fontWeight="700" fill={c.text}>
              {x}
            </SvgText>
            {vs.map((v, k) => {
              const end = k + 1 < vs.length ? X(vs[k + 1]!.w) : width - 2;
              const on = now.focus?.item === x && now.focus.w === v.w;
              return (
                <G key={v.w}>
                  <Rect x={X(v.w) + 2} y={y} width={end - X(v.w) - 4} height={42} rx={6} fill={on ? c.accent : c.secondary} fillOpacity={on ? 0.28 : 0.12} stroke={on ? c.accent : c.secondary} strokeWidth={on ? 3 : 1.2} />
                  <SvgText x={X(v.w) + 8} y={y + 17} fontSize={12} fontWeight="700" fill={c.text}>
                    {`W ${v.w}`}
                  </SvgText>
                  <SvgText x={X(v.w) + 8} y={y + 34} fontSize={12} fill={c.text}>
                    {`R ${v.r}`}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
      <SvgText x={2} y={rowTop + r.items.length * 52 + 12} fontSize={11} fill={c.text}>
        A box covers the transactions that would read that version.
      </SvgText>
    </Svg>
  );
}

export default function MvtoLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseMvto(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MvtoResult>(() => solveMvto(parseMvto(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMvto(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;

  return (
    <Screen title="Multiversion timestamp ordering" subtitle="Old versions stay, so a reader never has to wait or give up." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`mv-example-${i}`} />
              ))}
            </Row>
            <Input label="Schedule" value={f.schedule} onChangeText={(schedule) => setF({ ...f, schedule })} multiline autoCorrect={false} autoCapitalize="none" testID="mv-schedule" />
            <T variant="caption" tone="faint">
              R1(A) is a read of A by T1, and W2(B) a write of B by T2. A smaller number means an earlier start.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${now.note} ${r.items.map((x) => `${x} has ${now.versions[x]!.map((v) => `a version written at ${v.w} and last read at ${v.r}`).join(', ')}`).join('. ')}.`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="version used in this step" />
              <LegendItem color={c.secondary} mark="■" label="other versions" />
              <LegendItem color={c.danger} mark="✕" label="rolled back" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="mv-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'read:  newest version with W ≤ my time\nwrite: refused if its R > my time'}
            </T>
            <T variant="small">Reads are never refused. A report that runs for an hour sees the data as it was when the report began.</T>
            <T variant="small">A write is refused only when a younger transaction has already read the version just before it. That reader should have seen the new value.</T>
            <T variant="small">The price is space: old versions must be kept until no running transaction can need them, and then cleaned away.</T>
            <T variant="caption" tone="faint">
              No transaction commits before the end of the schedule, so a rollback can still reach everybody who read from it. Rolled-back transactions are not started again. Real systems often mix versions with locks or snapshots instead of using timestamps alone.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mvto" />
      </Stack>
    </Screen>
  );
}
