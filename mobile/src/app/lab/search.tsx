import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { binarySearchFrames, parseNumberList } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const START = '3, 9, 14, 21, 27, 35, 42, 50, 61, 77';

export default function SearchLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const [targetText, setTargetText] = useState('42');
  const parsed = useMemo(() => parseNumberList(text), [text]);
  const target = Number(targetText);
  const targetError = targetText.trim() === '' || !Number.isInteger(target) ? 'Type a whole number to look for.' : null;
  const [input, setInput] = useState({ values: parseNumberList(START).values, target: 42 });
  if (!parsed.error && !targetError && (parsed.values.join(',') !== input.values.join(',') || target !== input.target)) setInput({ values: parsed.values, target });
  const frames = useMemo(() => binarySearchFrames(input.values, input.target), [input]);
  const s = useStepper(frames.length, input);
  const f = frames[s.index]!;

  return (
    <Screen title="Binary search" subtitle="Halve the range each step: at most ⌈log₂(n+1)⌉ checks" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Input label="Numbers (sorted for you)" value={text} onChangeText={setText} error={parsed.error} testID="search-input" />
            <Input label="Look for" value={targetText} onChangeText={setTargetText} keyboardType="numbers-and-punctuation" error={targetError} testID="search-target" />
          </Stack>
        </Card>
        <Card>
          <Stack gap={space.md}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} testID="search-cells">
              {f.array.map((v, i) => {
                const out = i < f.lo || i > f.hi;
                const isMid = f.mid === i;
                const found = f.found === i;
                const tag = found ? 'Found' : isMid ? 'Mid' : i === f.lo && i === f.hi ? 'L=H' : i === f.lo ? 'Low' : i === f.hi ? 'High' : out ? 'out' : '';
                return (
                  <View
                    key={i}
                    accessible
                    accessibilityLabel={`Position ${i}: ${v}${tag && tag !== 'out' ? `, ${tag}` : ''}${out && !found ? ', ruled out' : ''}`}
                    style={{ alignItems: 'center', gap: 2 }}>
                    <T variant="caption" tone="muted" style={{ minHeight: 16 }}>
                      {tag}
                    </T>
                    <View
                      style={{
                        minWidth: 44,
                        height: 44,
                        paddingHorizontal: 6,
                        borderRadius: radius.sm,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 2,
                        borderStyle: out && !found ? 'dashed' : 'solid',
                        borderColor: found ? c.accent : isMid ? c.warning : c.border,
                        backgroundColor: found ? c.accentSoft : isMid ? c.warningSoft : out ? c.cardAlt : c.card,
                      }}>
                      <T variant="bodyStrong" tone={out && !found ? 'muted' : 'default'}>
                        {v}
                      </T>
                    </View>
                    <T variant="caption" tone="faint">
                      {i}
                    </T>
                  </View>
                );
              })}
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="M" label="Middle being checked" />
              <LegendItem color={c.accent} mark="✓" label="Found" />
              <T variant="small" tone="muted">
                Dashed “out” = ruled out
              </T>
            </Row>
            <StepControls s={s} note={f.note} />
          </Stack>
        </Card>
        <T variant="small" tone="muted">
          Binary search needs a sorted list. Linear search would check up to {f.array.length} items; binary search checks at most {Math.ceil(Math.log2(f.array.length + 1))}.
        </T>
      </Stack>
    </Screen>
  );
}
