import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseCuckoo, solveCuckoo, type CuckooResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Seven keys', size: '11', keys: '20 50 53 75 100 67 105', find: '75' },
  { label: 'No pushing', size: '7', keys: '10 25 33 41 58', find: '26' },
  { label: 'Endless circle', size: '5', keys: '6 12 31 56', find: '12' },
  { label: 'Fuller tables', size: '7', keys: '14 22 36 43 50 8 71 29', find: '50' },
];

/** The two tables side by side, with the slot of this step and the slots of the search marked. */
function Tables({ r, step, width }: { r: CuckooResult; step: number; width: number }) {
  const { c } = useTheme();
  const frame = r.frames[step]!;
  const end = step === r.frames.length - 1;
  const row = 28;
  const gap = 28;
  const w = (width - gap) / 2;
  const height = 26 + r.input.size * row + 40;
  return (
    <Svg width={width} height={height}>
      {([0, 1] as const).map((t) => {
        const x = t * (w + gap);
        return (
          <G key={t}>
            <SvgText x={x + 26 + (w - 26) / 2} y={15} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`Table ${t + 1}`}
            </SvgText>
            {frame.tables[t].map((key, i) => {
              const written = frame.table === t && frame.slot === i;
              const seen = end && r.looked.some((l) => l.table === t && l.slot === i);
              const colour = written ? c.accent : key === null ? c.textMuted : c.secondary;
              return (
                <G key={i}>
                  <SvgText x={x + 18} y={26 + i * row + 18} fontSize={12} textAnchor="end" fill={c.text}>
                    {i}
                  </SvgText>
                  <Rect x={x + 26} y={26 + i * row + 2} width={w - 28} height={row - 4} rx={5} fill={colour} fillOpacity={key === null ? 0.04 : 0.18} stroke={seen ? c.warning : colour} strokeWidth={seen || written ? 3 : 1.2} />
                  <SvgText x={x + 26 + (w - 28) / 2} y={26 + i * row + 19} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {key ?? ''}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
      <SvgText x={width / 2} y={height - 14} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {frame.homeless === null ? 'No key is waiting' : `${frame.homeless} is waiting for a home`}
      </SvgText>
    </Svg>
  );
}

export default function CuckooLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCuckoo(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CuckooResult>(() => solveCuckoo(parseCuckoo(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCuckoo(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const list = (t: (number | null)[]) => t.map((k, i) => (k === null ? '' : `${k} in slot ${i}`)).filter(Boolean).join(', ') || 'empty';

  return (
    <Screen title="Cuckoo hashing" subtitle="Every key has two homes, and a new key may push an old one out." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`cu-example-${i}`} />
              ))}
            </Row>
            <Input label="Keys, in the order they arrive" value={f.keys} onChangeText={(keys) => setF({ ...f, keys })} keyboardType="numbers-and-punctuation" testID="cu-keys" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Slots in each table" value={f.size} onChangeText={(size) => setF({ ...f, size })} keyboardType="number-pad" testID="cu-size" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Key to find" value={f.find} onChangeText={(find) => setF({ ...f, find })} keyboardType="number-pad" testID="cu-find" />
              </View>
            </Row>
            <T variant="caption" tone="faint">
              With n slots, a key k lives in slot k mod n of table 1 or in slot ⌊k ÷ n⌋ mod n of table 2.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cu-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Table 1: ${list(now.tables[0])}. Table 2: ${list(now.tables[1])}. ${now.homeless === null ? 'No key is waiting.' : `${now.homeless} is waiting for a home.`}`}
            >
              <Tables r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="written in this step" />
              <LegendItem color={c.secondary} mark="■" label="stored earlier" />
              <LegendItem color={c.warning} mark="□" label="looked at by the search, last step" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cu-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'search: slot h₁(k) in table 1,\n        slot h₂(k) in table 2, and no more'}
            </T>
            <T variant="small">A search never takes more than two looks, however unlucky the keys are. Chaining and open addressing cannot promise that.</T>
            <T variant="small">Inserting pays for it: one new key may set off a chain of moves. On average the chain is short while the tables are less than half full.</T>
            <T variant="small">If three keys share the same two homes, no order of moves can help. Then both tables are built again with other hash functions.</T>
            <T variant="caption" tone="faint">
              Two tables with one key in each slot, and simple hash functions that can be worked out by hand. Real programs use stronger ones, stop after a fixed number of moves instead of looking for a repeat, and often keep several keys in one slot, which allows a load of more than 90%.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cuckoo" />
      </Stack>
    </Screen>
  );
}
