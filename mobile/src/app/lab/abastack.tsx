import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { ABA_EXAMPLES, parseAba, solveAba, type AbaResult, type AbaStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { stack: string; ops: string; tagged: boolean };

/** The nodes reached from the top pointer, and below them the nodes taken out. */
function Nodes({ step, tagged, width }: { step: AbaStep; tagged: boolean; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const left = 44;
  const slot = (w - left - 8) / 6;
  const box = slot * 0.66;
  const node = (name: string, i: number, y: number, bad: boolean) => (
    <G key={name}>
      <Rect x={left + i * slot} y={y} width={box} height={32} rx={5} fill={bad ? c.danger : c.accent} fillOpacity={0.16} stroke={bad ? c.danger : c.accent} strokeWidth={2} strokeDasharray={bad ? '4 3' : undefined} />
      <SvgText x={left + i * slot + box / 2} y={y + 21} fontSize={15} fontWeight="700" textAnchor="middle" fill={c.text}>
        {name}
      </SvgText>
    </G>
  );
  const arrow = (i: number) => {
    const x = left + i * slot;
    return (
      <G key={i}>
        <Line x1={x - slot + box + 1} x2={x - 5} y1={36} y2={36} stroke={c.textMuted} strokeWidth={1.8} />
        <Path d={`M${x - 1},36 l-6,-4 v8 z`} fill={c.textMuted} />
      </G>
    );
  };
  const freed = step.freed.filter((n) => !step.chain.includes(n));
  return (
    <Svg width={w} height={112}>
      <G>
        <SvgText x={4} y={40} fontSize={12} fontWeight="700" fill={c.text}>
          top
        </SvgText>
        {tagged ? (
          <SvgText x={4} y={14} fontSize={12} fill={c.text}>
            {`tag ${step.tag}`}
          </SvgText>
        ) : null}
        {step.chain.length ? <Path d="M42,36 l-7,-4 v8 z" fill={c.textMuted} /> : null}
        {step.chain.map((n, i) => (
          <G key={n}>
            {i ? arrow(i) : null}
            {node(n, i, 20, step.freed.includes(n))}
          </G>
        ))}
        {step.chain.length ? null : (
          <SvgText x={left} y={40} fontSize={12} fill={c.textMuted}>
            empty
          </SvgText>
        )}
        <SvgText x={4} y={94} fontSize={12} fill={c.text}>
          freed
        </SvgText>
        {freed.length ? (
          freed.map((n, i) => node(n, i, 74, true))
        ) : (
          <SvgText x={left} y={94} fontSize={12} fill={c.textMuted}>
            {step.freed.length ? 'only nodes the stack still points to' : 'none'}
          </SvgText>
        )}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ stack: e.stack, ops: e.ops, tagged: e.tagged });
const START = pickFields(ABA_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseAba(f.stack, f.ops, f.tagged);
  return v.values ? { r: solveAba(v.values) } : { error: v.error };
};

export default function AbaLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AbaResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="ABA problem" subtitle="Compare-and-swap sees the same node on top and thinks nothing happened. Watch that break a lock-free stack." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ABA_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`ab-example-${i}`} />
              ))}
            </Row>
            <Input label="Stack at the start, top first" value={f.stack} onChangeText={(t) => setF({ ...f, stack: t })} autoCapitalize="characters" autoCorrect={false} testID="ab-stack" />
            <Input label="What thread 2 does while thread 1 is paused" value={f.ops} onChangeText={(t) => setF({ ...f, ops: t })} autoCapitalize="none" autoCorrect={false} testID="ab-ops" />
            <Row wrap gap={space.xs}>
              <Chip label="Plain CAS" selected={!f.tagged} onPress={() => setF({ ...f, tagged: false })} testID="ab-plain" />
              <Chip label="CAS with a version tag" selected={f.tagged} onPress={() => setF({ ...f, tagged: true })} testID="ab-tagged" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ab-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ab-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`From the top pointer: ${step.chain.join(', ') || 'empty'}. Freed nodes: ${step.freed.join(', ') || 'none'}.`}
              style={{ alignItems: 'center' }}
            >
              <Nodes step={step} tagged={r.input.tagged} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="□" label="node in the stack" />
              <LegendItem color={c.danger} mark="□" label="freed node (dashed)" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">At the end</T>
            <T variant="small" testID="ab-expected">{`The stack should hold: ${r.expected.join(', ') || 'nothing'}.`}</T>
            <T variant="small" testID="ab-actual">{`Following the pointers gives: ${r.steps.at(-1)!.chain.join(', ') || 'nothing'}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'pop():\n  do { old = top; next = old.next }\n  while (!CAS(&top, old, next))'}
            </T>
            <T variant="small">{'CAS compares values, not history. If the top goes from A to B and back to A, it cannot tell, and it writes a next pointer that is out of date.'}</T>
            <T variant="small">{'Cures: a version tag that changes with every update and is compared together with the pointer, hazard pointers or a garbage collector (a node is not reused while someone still holds it), or load-linked and store-conditional instructions.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: thread 1 is paused once, between reading and its CAS, and freed nodes keep their old next pointer. In a real program freed memory may hold anything, so the program can crash. A real tag has a fixed number of bits and can wrap around.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="abastack" />
      </Stack>
    </Screen>
  );
}
