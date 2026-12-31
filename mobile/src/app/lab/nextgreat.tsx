import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { NEXTGREAT_EXAMPLES, parseNextGreat, solveNextGreat, type NextGreatFields, type NextGreatResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const COL = 36;
const TALL = 120;

/** One bar for each number; its answer appears underneath as soon as it is known. */
function Bars({ r, at }: { r: NextGreatResult; at: number }) {
  const { c } = useTheme();
  const { list } = r.input;
  const step = r.steps[at]!;
  const most = Math.max(...list);
  const floor = TALL + 22;
  return (
    <Svg width={list.length * COL + 8} height={floor + 48}>
      <G>
        {list.map((v, i) => {
          const h = Math.max(4, (v / most) * TALL);
          const x = 4 + i * COL;
          const now = i === step.at;
          const waits = step.stack.includes(i);
          const seen = i <= step.at;
          const col = now ? c.accent : step.popped.includes(i) ? c.warning : waits ? c.secondary : c.textMuted;
          const j = r.next[i]!;
          const text = !seen ? '' : j >= 0 && j <= step.at ? String(list[j]) : at === list.length ? 'none' : '?';
          return (
            <G key={i}>
              <Rect x={x + 4} y={floor - h} width={COL - 8} height={h} rx={4} fill={col} fillOpacity={seen ? 0.3 : 0.08} stroke={col} strokeWidth={now ? 3 : 1.5} />
              <SvgText x={x + COL / 2} y={floor - h - 6} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(v)}
              </SvgText>
              <SvgText x={x + COL / 2} y={floor + 18} fontSize={12} textAnchor="middle" fill={c.textMuted}>
                {seen ? '↓' : ''}
              </SvgText>
              <SvgText x={x + COL / 2} y={floor + 36} fontSize={13} fontWeight={j >= 0 ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {text}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = NEXTGREAT_EXAMPLES[0]!.fields;

export default function NextGreatLab() {
  const { c } = useTheme();
  const [t, setT] = useState<NextGreatFields>(START);
  const parsed = parseNextGreat(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NextGreatResult>(() => solveNextGreat(parseNextGreat(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNextGreat(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const { list, find } = r.input;

  return (
    <Screen title="Next greater element" subtitle="For every number, find the first greater one to its right, in a single pass with a stack." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {NEXTGREAT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`ngr-example-${i}`} />
              ))}
            </Row>
            <Input label="Numbers (2 to 14)" value={t.list} onChangeText={(v) => setT({ ...t, list: v })} autoCorrect={false} testID="ngr-list" />
            <Row wrap gap={space.xs}>
              <Chip label="Next greater" selected={t.find === 'greater'} onPress={() => setT({ ...t, find: 'greater' })} testID="ngr-greater" />
              <Chip label="Next smaller" selected={t.find === 'smaller'} onPress={() => setT({ ...t, find: 'smaller' })} testID="ngr-smaller" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ngr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ngr-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One pass from left to right</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`Bars for ${list.join(', ')}. ${now.note} Scroll sideways if it is wider than the screen.`}>
              <Bars r={r} at={s.index} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="being read" />
              <LegendItem color={c.warning} mark="✓" label="answered now" />
              <LegendItem color={c.secondary} mark="?" label="waiting on the stack" />
              <LegendItem color={c.textMuted} mark="□" label="done, or not read yet" />
            </Row>
            <T variant="small" testID="ngr-stack">{`Stack, bottom to top: ${now.stack.map((p) => list[p]).join(', ')}. Comparisons so far: ${now.comparisons}.`}</T>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every answer</T>
            <MonoTable label={`Next ${find} element for each number`} header={['place', 'number', `next ${find}`, 'steps right']} rows={list.map((v, i) => [String(i + 1), String(v), r.next[i]! < 0 ? 'none' : String(list[r.next[i]!]), r.next[i]! < 0 ? '—' : String(r.next[i]! - i)])} testID="ngr-table" />
            <T variant="small">{`The stack was never deeper than ${r.deepest}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"for i = 0 to n − 1:\n  while stack not empty and a[top] < a[i]:\n    answer[pop()] = a[i]\n  push(i)"}
            </T>
            <T variant="small">{"A number waits on the stack until something greater arrives. Smaller numbers above it are answered first, so from bottom to top the stack never rises."}</T>
            <T variant="small">{"Each number is pushed once and popped at most once. That is why the loop inside a loop still takes O(n) time, with at most 2n − 1 comparisons."}</T>
            <T variant="small">{"For the next smaller element, turn the comparison round. Going from right to left gives the previous one."}</T>
            <T variant="small">{"The same idea solves daily temperatures, stock span and the largest rectangle under a row of bars."}</T>
            <T variant="caption" tone="faint">
              {"Equal numbers do not count as greater or smaller. Only comparisons between numbers are counted, not checks for an empty stack. On a list that rises all the time, scanning is just as quick."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nextgreat" />
      </Stack>
    </Screen>
  );
}
