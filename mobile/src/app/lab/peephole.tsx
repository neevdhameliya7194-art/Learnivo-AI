import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePeephole, peepText, solvePeephole, type PeepholeResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; code: string }[] = [
  { label: 'Every kind of change', code: 'MOV a, R0\nMOV R0, a\nADD #0, R0\nMUL #8, R0\nJMP L1\nMOV b, R1\nL1: JMP L2\nL2: MOV R0, R0\nHALT' },
  { label: 'A loop with a jump chain', code: 'MOV n, R1\nMOV #1, R0\nL1: JZ R1, L2\nMUL #2, R0\nSUB #1, R1\nJMP L1\nL2: JMP L3\nL3: MOV R0, p\nMOV p, R0\nHALT' },
  { label: 'Dead code after HALT', code: 'MOV x, R0\nMUL #1, R0\nMOV R0, y\nHALT\nMOV y, R0\nADD #4, R0\nL9: HALT' },
  { label: 'Already optimal', code: 'MOV a, R0\nADD b, R0\nMOV R0, c\nHALT' },
];

const ROW = 18;

/** The code before and after side by side: deleted lines struck through, rewritten lines marked. */
function BeforeAfter({ r, upto, width }: { r: PeepholeResult; upto: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 520);
  const half = w / 2;
  const shown = r.changes.slice(0, upto);
  const original = r.input.map(peepText);
  // Mark original lines touched by the shown changes (first matching unmarked line, in order).
  const marks = original.map(() => '' as '' | 'deleted' | 'changed');
  for (const ch of shown) {
    if (ch.pass !== 1) continue;
    const i = original.findIndex((t, k) => t === ch.before && !marks[k]);
    if (i >= 0) marks[i] = ch.after ? 'changed' : 'deleted';
  }
  const after = upto ? (r.passes.find((p) => p.pass === shown[shown.length - 1]!.pass)?.code ?? []) : original;
  const h = Math.max(original.length, after.length) * ROW + 28;
  return (
    <Svg width={w} height={h}>
      <SvgText x={4} y={14} fontSize={11} fontWeight="bold" fill={c.text}>
        Before
      </SvgText>
      <SvgText x={half + 8} y={14} fontSize={11} fontWeight="bold" fill={c.text}>
        {upto ? `After pass ${shown[shown.length - 1]!.pass}` : 'After'}
      </SvgText>
      <Line x1={half} y1={0} x2={half} y2={h} stroke={c.textFaint} strokeWidth={1} />
      {original.map((t, i) => {
        const y = 24 + i * ROW;
        const m = marks[i];
        const colour = m === 'deleted' ? c.danger : c.warning;
        return (
          <G key={`b${i}`}>
            {m ? <Rect x={2} y={y} width={half - 6} height={ROW - 2} fill={colour} fillOpacity={0.18} /> : null}
            <SvgText x={6} y={y + 12} fontSize={11} fontFamily="monospace" fill={c.text}>
              {t}
            </SvgText>
            {m === 'deleted' ? <Line x1={6} y1={y + 8} x2={6 + t.length * 6.6} y2={y + 8} stroke={c.danger} strokeWidth={1.2} /> : null}
          </G>
        );
      })}
      {after.map((t, i) => (
        <SvgText key={`a${i}`} x={half + 8} y={24 + i * ROW + 12} fontSize={11} fontFamily="monospace" fill={c.text}>
          {t}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function PeepholeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [code, setCode] = useState(e0.code);
  const [width, setWidth] = useState(320);
  const parsed = parsePeephole(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PeepholeResult>(() => solvePeephole(parsePeephole(e0.code).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePeephole(parsed.values));
  const r = last;
  const s = useStepper(r.changes.length + 1, JSON.stringify(r.input));
  const change = s.index ? r.changes[s.index - 1]! : undefined;
  const note = change ? `Pass ${change.pass}, ${change.ruleName}: ${change.before}${change.after ? ` → ${change.after}` : ' deleted'}. ${change.note}` : r.changes.length ? 'The code as typed. Step through each change.' : 'The code as typed: no rule applies.';

  return (
    <Screen title="Peephole optimisation" subtitle="Look at a few neighbouring instructions at a time and replace them with fewer or cheaper ones, again and again until nothing changes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`ph-example-${k}`} />
              ))}
            </Row>
            <Input label="Target code, one instruction per line" value={code} onChangeText={setCode} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140, fontFamily: 'monospace' }} testID="ph-code" />
            <T variant="caption" tone="muted">{'MOV s, d copies s into d; ADD, SUB and MUL s, d do d = d op s; JMP L; JZ x, L and JNZ x, L jump if x is or is not 0; HALT. Operands: R0 to R7, a variable, or a number such as #4. Labels end in a colon.'}</T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ph-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ph-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Change by change</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The code before and after: ${r.output.map(peepText).join('; ')}.`}
              style={{ alignItems: 'center' }}
            >
              <BeforeAfter r={r} upto={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="—" label="deleted in pass 1" />
              <LegendItem color={c.warning} mark="~" label="rewritten in pass 1" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">After each pass</T>
            {r.passes.length ? (
              r.passes.map((p) => (
                <T key={p.pass} variant="small" testID={`ph-pass-${p.pass}`}>{`Pass ${p.pass} (${p.changes} change${p.changes === 1 ? '' : 's'}): ${p.code.join('; ')}`}</T>
              ))
            ) : (
              <T variant="small" testID="ph-pass-1">
                No pass changes anything.
              </T>
            )}
            <T variant="small" testID="ph-final">{`Final code: ${r.output.map(peepText).join('; ')}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Peephole optimisation works on target code through a small sliding window, so it is cheap and catches what code generation leaves behind: redundant loads and stores, jumps over jumps, dead code and needless arithmetic.'}</T>
            <T variant="small">{'One change often exposes another (a removed jump leaves a label unused, which leaves code unreachable), so the passes repeat until nothing changes.'}</T>
            <T variant="small">{'A load after a store to the same place is only redundant when no jump lands between them, which is why a label in between blocks the rule.'}</T>
            <T variant="caption" tone="faint">{'A teaching machine with one instruction format; real peephole optimisers work on the target’s own instructions, track flags and memory aliasing, and use many more patterns.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="peephole" />
      </Stack>
    </Screen>
  );
}
