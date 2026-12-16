import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { FORKTREE_EXAMPLES, parseForkTree, solveForkTree, type FtProcess, type FtResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Leaves get the next free column; a parent sits above its first child, so the tree reads like the fork order. */
function layout(ps: FtProcess[]) {
  const col = new Map<number, number>();
  let next = 0;
  const place = (id: number) => {
    const p = ps[id]!;
    // The parent continues after each fork, so it is drawn as the leftmost branch of its own subtree.
    col.set(id, next);
    if (!p.children.length) next++;
    else for (const c of p.children) place(c);
  };
  place(0);
  return { col, cols: Math.max(next, 1) };
}

function Tree({ r, pick, width }: { r: FtResult; pick: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 640);
  const { col, cols } = layout(r.processes);
  const depth = Math.max(...r.processes.map((p) => p.depth));
  const dx = (w - 30) / Math.max(cols, 1);
  const dy = 56;
  const h = depth * dy + 48;
  const rad = Math.max(5, Math.min(14, dx / 2 - 2));
  const x = (id: number) => 15 + col.get(id)! * dx + dx / 2;
  const y = (id: number) => 22 + r.processes[id]!.depth * dy;
  const sel = r.processes[pick]!;
  return (
    <Svg width={w} height={h}>
      {r.processes.map((p) =>
        p.parent === null ? null : (
          <G key={`e${p.id}`}>
            <Line x1={x(p.parent)} y1={y(p.parent)} x2={x(p.id)} y2={y(p.id)} stroke={p.id === pick ? c.secondary : c.textFaint} strokeWidth={p.id === pick ? 2.5 : 1.2} />
            {dx >= 26 ? (
              <SvgText x={(x(p.parent) + x(p.id)) / 2 + 4} y={(y(p.parent) + y(p.id)) / 2} fontSize={10} fill={c.text}>
                {`f${p.site}`}
              </SvgText>
            ) : null}
          </G>
        ),
      )}
      {r.processes.map((p) => {
        const on = p.id === pick;
        const kin = p.id === sel.parent || sel.children.includes(p.id);
        return (
          <G key={`n${p.id}`}>
            <Circle cx={x(p.id)} cy={y(p.id)} r={rad} fill={c.card} />
            <Circle cx={x(p.id)} cy={y(p.id)} r={rad} fill={c.accent} fillOpacity={on ? 0.5 : kin ? 0.25 : 0.1} stroke={on ? c.accent : c.border} strokeWidth={on ? 2.5 : 1} />
            {rad >= 10 ? (
              <SvgText x={x(p.id)} y={y(p.id) + 4} fontSize={10} fontWeight={on ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
                {`P${p.id}`}
              </SvgText>
            ) : null}
            {p.prints.length && dx >= 22 ? (
              <SvgText x={x(p.id)} y={y(p.id) + rad + 12} fontSize={9} textAnchor="middle" fill={c.text}>
                {`${p.prints.length}×`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

const first = FORKTREE_EXAMPLES[0]!.code;
const solve = (code: string) => {
  const p = parseForkTree(code);
  return p.values ? { r: solveForkTree(p.values) } : { error: p.error };
};

export default function ForkTreeLab() {
  const { c } = useTheme();
  const [code, setCode] = useState(first);
  const [width, setWidth] = useState(320);
  const now = solve(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FtResult>(() => solve(first).r!);
  if (now.r && now.r.input.code !== last.input.code) setLast(now.r);
  const r = last;
  const s = useStepper(r.processes.length, r.input.code);
  const note = r.steps[s.index] ?? r.steps[0]!;

  return (
    <Screen title="fork() process trees" subtitle="Run a small C program with fork() process by process: how many processes there are, who created whom, and how many times each line is printed." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FORKTREE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`ft-example-${i}`} />
              ))}
            </Row>
            <Input label='Program: fork(); printf("…"); for (i = 0; i < n; i++); if (…) … else …; exit(0); && || !' value={code} onChangeText={setCode} multiline autoCapitalize="none" autoCorrect={false} testID="ft-code" />
            {now.error ? (
              <T variant="small" tone="danger" testID="ft-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ft-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Process tree with ${r.processes.length} processes. ${note}`}>
              <Tree r={r} pick={Math.min(s.index, r.processes.length - 1)} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="process (P0 is the original)" />
              <LegendItem color={c.secondary} mark="—" label="made by fork number f1, f2 … in the code" />
              <LegendItem color={c.text} mark="n×" label="lines it prints" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every process</T>
            <MonoTable
              label="Processes"
              header={['Process', 'Parent', 'Made at', 'Prints']}
              rows={r.processes.map((p) => [`P${p.id}`, p.parent === null ? '—' : `P${p.parent}`, p.site === null ? 'start' : `fork ${p.site}`, p.prints.join(', ') || '—'])}
              testID="ft-table"
            />
            {r.printCounts.length ? (
              <MonoTable label="Lines printed" header={['Line', 'Times']} rows={r.printCounts.map((x) => [x.text, String(x.count)])} testID="ft-counts" />
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'fork() makes a copy of the calling process. Both carry on from the same point: the child gets 0, the parent gets the child’s pid (> 0). n fork() calls in a row give 2ⁿ processes; a printf after them runs 2ⁿ times.'}</T>
            <T variant="small">{'for (i = 0; i < n; i++) { fork(); printf(…); } prints 2 + 4 + … + 2ⁿ = 2ⁿ⁺¹ − 2 lines. With A && B the child (A = 0) skips B; with A || B the parent (A ≠ 0) skips B, so fork() && fork() || fork() gives 5 processes.'}</T>
            <T variant="caption" tone="faint">
              {'Output is treated as unbuffered. In real C, printf without \\n before a fork() can leave text in the buffer that both copies print later, giving extra lines. Processes are run one after another in order of creation; a real scheduler interleaves them, which changes the order of output, not the counts. fork() never fails here; at most 64 processes and loops of up to 6 rounds.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="forktree" />
      </Stack>
    </Screen>
  );
}
