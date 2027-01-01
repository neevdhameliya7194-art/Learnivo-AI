import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { TREAP_EXAMPLES, parseTreap, solveTreap, type TreapFrame, type TreapResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Keys from left to right in order, so a rotation only moves nodes up and down. */
function Tree({ frame, levels }: { frame: TreapFrame; levels: number }) {
  const { c } = useTheme();
  const n = Math.max(1, frame.spots.length);
  const gap = Math.min(44, 272 / n);
  const R = Math.min(16, Math.max(11, gap / 2 + 1));
  const X = (order: number) => 150 + (order - (n - 1) / 2) * gap;
  const Y = (level: number) => 22 + level * 48;
  const by = new Map(frame.spots.map((s) => [s.key, s]));
  return (
    <Svg width={300} height={Y(Math.max(1, levels) - 1) + 40}>
      <G>
        {frame.spots.map((s) => {
          const up = s.parent === null ? undefined : by.get(s.parent);
          return up ? <Line key={s.key} x1={X(s.order)} y1={Y(s.level)} x2={X(up.order)} y2={Y(up.level)} stroke={c.textMuted} strokeWidth={1.8} /> : null;
        })}
        {frame.spots.map((s) => {
          const on = s.key === frame.focus;
          return (
            <G key={s.key}>
              <Circle cx={X(s.order)} cy={Y(s.level)} r={R} fill={on ? c.accent : c.cardAlt} stroke={on ? c.accent : c.secondary} strokeWidth={2} />
              <SvgText x={X(s.order)} y={Y(s.level) + 4} fontSize={R < 14 ? 10 : 12} fontWeight="700" textAnchor="middle" fill={on ? c.accentText : c.text}>
                {String(s.key)}
              </SvgText>
              <SvgText x={X(s.order)} y={Y(s.level) + R + 12} fontSize={11} textAnchor="middle" fill={c.text}>
                {String(s.priority)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = TREAP_EXAMPLES[0]!.text;

export default function TreapLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const parsed = parseTreap(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TreapResult>(() => solveTreap(parseTreap(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.ops)) setLast(solveTreap(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.ops));
  const frame = r.frames[s.index]!;
  const levels = Math.max(...r.frames.map((f) => Math.max(0, ...f.spots.map((x) => x.level)) + 1));
  const lv = (k: number) => `${k} ${k === 1 ? 'level' : 'levels'}`;

  return (
    <Screen title="Treap" subtitle="A search tree by key and a heap by priority, both at once." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TREAP_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`trp-example-${i}`} />
              ))}
            </Row>
            <Input label="Insert with key:priority, delete with -key" value={text} onChangeText={setText} autoCorrect={false} testID="trp-ops" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="trp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="trp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="trp-plain">{`A plain search tree after the same steps has ${lv(r.plainLevels)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{frame.op}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Tree: ${frame.spots.map((x) => `${x.key} with priority ${x.priority} ${x.parent === null ? 'at the root' : `under ${x.parent}`}`).join(', ') || 'empty'}.`} style={{ alignItems: 'center' }}>
              <Tree frame={frame} levels={levels} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="the key being moved" />
              <LegendItem color={c.secondary} mark="○" label="other keys, with the priority below each" />
            </Row>
            <StepControls s={s} note={frame.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Keys follow the search-tree rule: smaller on the left, larger on the right. Priorities follow the heap rule: a parent beats its children.'}</T>
            <T variant="small">{'With different priorities only one shape fits both rules. The order of insertion does not matter.'}</T>
            <T variant="small">{'A real treap draws each priority at random. Its shape is then like that of a search tree filled in random order, so search, insert and delete take O(log n) time on average, even when the keys arrive sorted.'}</T>
            <T variant="small">{'A rotation keeps the keys in order from left to right. One node moves up, its parent moves down, and their subtrees go with them.'}</T>
            <T variant="caption" tone="faint">
              {'You type the priorities here so that you can follow and repeat each step. A bad set of priorities still makes a deep tree; with random ones that is very unlikely for many keys. The plain tree deletes by taking the next larger key.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="treap" />
      </Stack>
    </Screen>
  );
}
