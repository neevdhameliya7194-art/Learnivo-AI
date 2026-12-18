import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseBlockOpt, showBlockInstr, solveBlockOpt, type BlockOptResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook block', code: 'a = 4\nb = a * 2\nc = b + x\nd = c\ne = d * 1\nf = e - 0\ng = a + b\ny = f + g', liveOut: 'y' },
  { label: 'Copy stops at a reassignment', code: 't1 = a\nt2 = t1 + b\na = 7\nt3 = t1 * a\nx = t2 - t3', liveOut: 'x' },
  { label: 'Identities', code: 't = x * 0\nu = t + y\nv = u / 1\nw = v - v', liveOut: 'v w' },
  { label: 'Division by zero', code: 'a = 6\nb = 0\nc = a / b\nd = a - 10\ne = d / 4', liveOut: 'c e' },
];

/** Every original line beside what it has become at this step: rewritten, removed or unchanged. */
function BlockDiagram({ r, at, width }: { r: BlockOptResult; at: number; width: number }) {
  const { c } = useTheme();
  const step = r.steps[at]!;
  const rowH = 26;
  const top = 22;
  const numW = 24;
  const colW = (width - numW - 8) / 2;
  const height = top + rowH * r.input.code.length + 6;
  return (
    <Svg width={width} height={height}>
      <G>
        <SvgText x={numW + 4} y={14} fontSize={12} fontWeight="bold" fill={c.text}>
          As written
        </SvgText>
        <SvgText x={numW + colW + 10} y={14} fontSize={12} fontWeight="bold" fill={c.text}>
          {at === 0 ? 'Now' : `After step ${at}`}
        </SvgText>
        {r.input.code.map((orig, i) => {
          const now = step.code[i] ?? null;
          const y = top + i * rowH;
          const removed = now === null;
          const changed = !removed && showBlockInstr(now) !== showBlockInstr(orig);
          const current = step.line === i || (step.kinds.includes('dead code') && removed && r.steps[at - 1]?.code[i] !== null);
          const tint = removed ? c.danger : changed ? c.accent : null;
          const text = removed ? showBlockInstr(r.steps.slice(0, at + 1).reverse().find((s) => s.code[i])?.code[i] ?? orig) : showBlockInstr(now);
          return (
            <G key={i}>
              {tint ? <Rect x={numW + colW + 6} y={y} width={colW} height={rowH - 4} rx={4} fill={tint} fillOpacity={0.16} /> : null}
              {current ? <Rect x={numW + colW + 6} y={y} width={colW} height={rowH - 4} rx={4} fill="none" stroke={removed ? c.danger : c.accent} strokeWidth={2} /> : null}
              <SvgText x={numW - 4} y={y + 16} fontSize={12} fill={c.text} textAnchor="end">
                {String(i + 1)}
              </SvgText>
              <SvgText x={numW + 4} y={y + 16} fontSize={12} fontFamily="monospace" fill={c.text}>
                {showBlockInstr(orig)}
              </SvgText>
              <SvgText x={numW + colW + 12} y={y + 16} fontSize={12} fontFamily="monospace" fill={c.text}>
                {text}
              </SvgText>
              {removed ? <Line x1={numW + colW + 10} y1={y + 11} x2={numW + colW + 12 + text.length * 7.3} y2={y + 11} stroke={c.danger} strokeWidth={1.5} /> : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function BlockOptLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [code, setCode] = useState(e0.code);
  const [liveOut, setLiveOut] = useState(e0.liveOut);
  const [width, setWidth] = useState(320);
  const parsed = parseBlockOpt({ code, liveOut });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BlockOptResult>(() => solveBlockOpt(parseBlockOpt(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBlockOpt(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Basic-block optimisation" subtitle="Local code optimisation of three-address code: constant and copy propagation, constant folding, algebraic simplification and dead-code elimination, one line at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={code === e.code && liveOut === e.liveOut}
                  onPress={() => {
                    setCode(e.code);
                    setLiveOut(e.liveOut);
                  }}
                  testID={`bo-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Basic block, one instruction per line (x = y op z)" value={code} onChangeText={setCode} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 120, fontFamily: 'monospace' }} testID="bo-code" />
            <Input label="Live at exit (variables needed after the block)" value={liveOut} onChangeText={setLiveOut} autoCapitalize="none" autoCorrect={false} testID="bo-live" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bo-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bo-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bo-rounds">{`${r.rounds} round${r.rounds === 1 ? '' : 's'} of a forward pass and a backward pass; the last round changes nothing.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${step.note} The block now: ${step.code.filter((x) => x).map((x) => showBlockInstr(x!)).join('; ') || 'empty'}.`}
            >
              <BlockDiagram r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Rewritten" />
              <LegendItem color={c.danger} mark="■" label="Removed as dead code" />
              <LegendItem color={c.accent} mark="◻" label="Line worked on in this step" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Top down: replace a variable by its known constant (constant propagation) or by the variable it copies (copy propagation), then evaluate constant operations at compile time (constant folding) and simplify x + 0, x * 1, x * 0 and x − x.'}</T>
            <T variant="small">{'Bottom up: an assignment is dead if its value is not used later in the block and is not live at the exit. Propagation often makes copies and constants dead, so the two passes work together.'}</T>
            <T variant="small">{'A copy x = y stops being valid as soon as y or x is assigned again.'}</T>
            <T variant="caption" tone="faint">
              {'One basic block of integers only: no global data flow, pointers, arrays or calls, and no common-subexpression elimination. Division truncates towards zero and a division by zero is never folded, because it must still fail when the program runs.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="blockopt" />
      </Stack>
    </Screen>
  );
}
