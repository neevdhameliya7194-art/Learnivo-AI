import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { BACKPATCH_LIMITS, bpInstrText, parseBackpatch, solveBackpatch, type BackpatchResult, type BpStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Dragon-book condition', text: 'if (x < 100 || x > 200 && x != y)\n  x = 0;' },
  { label: 'if–else', text: 'if (a < b)\n  max = b;\nelse\n  max = a;\ny = max;' },
  { label: 'while loop', text: 'i = 1;\nwhile (i <= n && s < 50) {\n  s = s + i;\n  i = i + 1;\n}' },
  { label: 'Loop with if–else and !', text: 'while (a != b) {\n  if (!(a < b))\n    a = a - b;\n  else\n    b = b - a;\n}' },
];

const ROW = 24;

/** The code at this step, with an arc from every filled jump to its target. */
function CodePicture({ step, width }: { step: BpStep; width: number }) {
  const { c } = useTheme();
  const first = BACKPATCH_LIMITS.first;
  const n = step.code.length;
  const textEnd = Math.min(width - 60, 210);
  const Y = (i: number) => 4 + (i + 0.5) * ROW;
  const arcs = step.code.flatMap((x, i) => (x.jump && x.target !== null ? [{ i, to: x.target - first }] : []));
  // The longer the jump, the further out its arc runs.
  const lanes = [...arcs].sort((a, b) => Math.abs(a.to - a.i) - Math.abs(b.to - b.i));
  const room = width - textEnd - 14;
  return (
    <Svg width={width} height={(n + 1) * ROW + 8}>
      {step.code.map((x, i) => {
        const on = step.changed.includes(first + i);
        const blank = x.jump && x.target === null;
        return (
          <G key={i}>
            {on ? <Rect x={0} y={Y(i) - ROW / 2 + 1} width={textEnd} height={ROW - 2} rx={5} fill={c.accent} fillOpacity={0.18} stroke={c.accent} strokeWidth={1.2} /> : null}
            {blank ? <Rect x={textEnd - 9} y={Y(i) - 4} width={8} height={8} fill="none" stroke={c.danger} strokeWidth={2} /> : null}
            <SvgText x={6} y={Y(i) + 4} fontSize={12} fontFamily="monospace" fill={c.text}>
              {`${first + i}  ${bpInstrText(x)}`}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={6} y={Y(n) + 4} fontSize={12} fontFamily="monospace" fill={c.text}>
        {`${first + n}  (next)`}
      </SvgText>
      {lanes.map(({ i, to }, k) => {
        const x1 = textEnd + 4;
        const out = x1 + 12 + ((k + 1) / lanes.length) * (room - 14);
        const color = to <= i ? c.warning : c.secondary;
        const y1 = Y(i) + 3;
        const y2 = Y(to) - 3;
        return (
          <G key={i}>
            <Path d={`M ${x1} ${y1} H ${out - 6} Q ${out} ${y1} ${out} ${y1 + (y2 > y1 ? 6 : -6)} V ${y2 + (y2 > y1 ? -6 : 6)} Q ${out} ${y2} ${out - 6} ${y2} H ${x1 + 7}`} fill="none" stroke={color} strokeWidth={1.8} strokeDasharray={to <= i ? '6 3' : undefined} />
            <Polygon points={`${x1},${y2} ${x1 + 8},${y2 - 4.5} ${x1 + 8},${y2 + 4.5}`} fill={color} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function BackpatchLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseBackpatch(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BackpatchResult>(() => solveBackpatch(parseBackpatch(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBackpatch(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Backpatching" subtitle="How a compiler writes jumps in one pass, before it knows where they go." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={text === x.text} onPress={() => setText(x.text)} testID={`bp-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Program: assignments, if, else, while, { }, && || !"
              value={text}
              onChangeText={setText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 130 }}
              testID="bp-text"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View testID="bp-code">
              {r.code.map((x, i) => (
                <T key={i} variant="mono">
                  {`${BACKPATCH_LIMITS.first + i}: ${bpInstrText(x)}`}
                </T>
              ))}
            </View>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="bp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Watch the targets fill in</T>
            <StepControls s={s} note={step.note} />
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Code after step ${s.index + 1}: ${step.code.map((x, i) => `${BACKPATCH_LIMITS.first + i}, ${x.jump && x.target === null ? `${x.text} with an empty target` : bpInstrText(x)}`).join('; ')}.`}
            >
              <CodePicture step={step} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▭" label="Written or filled in now" />
              <LegendItem color={c.danger} mark="□" label="Target still empty" />
              <LegendItem color={c.secondary} mark="━" label="Jump forward" />
              <LegendItem color={c.warning} mark="┅" label="Jump back" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'makelist(i): a new list holding jump i\nmerge(p, q): join two lists\nbackpatch(p, m): put m in every jump on p'}
            </T>
            <T variant="small">{'A condition carries a truelist and a falselist; a statement carries a nextlist. For || the left falselist is patched to the right side; for && the left truelist is. That is short-circuit evaluation.'}</T>
            <T variant="small">{'Without backpatching a compiler needs a second pass, or labels that something else resolves later.'}</T>
            <T variant="caption" tone="faint">
              {'The code follows the textbook scheme, so it contains jumps to the very next instruction; a peephole pass would remove them. Conditions must be comparisons, and an assignment has at most one operator. Your program is translated, not run.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="backpatch" />
      </Stack>
    </Screen>
  );
}
