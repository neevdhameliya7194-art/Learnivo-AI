import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseColumn, solveColumn, type ColMethodId, type ColResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'City names', text: 'Pune, Delhi, Pune, Pune, Surat, Delhi, Pune, Surat, Delhi, Pune, Surat, Pune, Delhi, Pune, Pune, Surat' },
  { label: 'Order numbers', text: '50012, 50013, 50014, 50016, 50017, 50018, 50020, 50021, 50022, 50023, 50025, 50026' },
  { label: 'Marks', text: '62, 71, 58, 93, 77, 64, 85, 70, 59, 88, 66, 74' },
  { label: 'Two long runs', text: [...Array<string>(22).fill('GJ'), ...Array<string>(18).fill('MH')].join(', ') },
  { label: 'All different', text: 'k7Q, x2B, m9Z, a4T, w8R, d3L' },
];

/** Size in bits of every method, for the order in use and the other order. */
function Sizes({ r, chosen, width }: { r: ColResult; chosen: ColMethodId; width: number }) {
  const { c } = useTheme();
  const max = Math.max(...r.methods.flatMap((m) => [m.bits, r.other[m.id]!]));
  const full = width - 62;
  const rowH = 50;
  return (
    <Svg width={width} height={r.methods.length * rowH}>
      {r.methods.map((m, i) => {
        const y = i * rowH;
        const w = Math.max(2, (m.bits / max) * full);
        const o = Math.max(2, (r.other[m.id]! / max) * full);
        const on = m.id === chosen;
        return (
          <G key={m.id}>
            <SvgText x={2} y={y + 13} fontSize={12} fontWeight={on ? '700' : '400'} fill={c.text}>
              {`${m.name}${m.id === r.best.id ? '  ✓ smallest' : ''}`}
            </SvgText>
            <Rect x={2} y={y + 18} width={w} height={14} rx={2} fill={c.accent} fillOpacity={on ? 1 : 0.45} />
            <SvgText x={w + 7} y={y + 30} fontSize={12} fill={c.text}>
              {String(m.bits)}
            </SvgText>
            <Rect x={2} y={y + 35} width={o} height={6} rx={2} fill={c.warning} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function ColumnStoreLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [sorted, setSorted] = useState(false);
  const [method, setMethod] = useState<ColMethodId>('dict');
  const [width, setWidth] = useState(320);
  const parsed = parseColumn(text, sorted);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveColumn(parseColumn(EXAMPLES[0]!.text, false).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveColumn(parsed.values));
  const m = r.methods.find((x) => x.id === method) ?? r.methods[1]!;

  return (
    <Screen title="Column compression" subtitle="An analytics database keeps each column on its own. Similar values lie side by side, so they shrink well." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`cs-example-${i}`} />
              ))}
            </Row>
            <Input label="Values of one column, with commas" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} testID="cs-text" />
            <Row wrap gap={space.xs}>
              <Chip label="Order as typed" selected={!sorted} onPress={() => setSorted(false)} testID="cs-typed" />
              <Chip label="Sorted" selected={sorted} onPress={() => setSorted(true)} testID="cs-sorted" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Size of each method: ${r.methods.map((x) => `${x.name} ${x.bits} bits`).join(', ')}.`}>
              <Sizes r={r} chosen={m.id} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▬" label={r.input.sorted ? 'bits, sorted' : 'bits, order as typed'} />
              <LegendItem color={c.warning} mark="–" label={r.input.sorted ? 'order as typed' : 'if it were sorted'} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What is stored</T>
            <Row wrap gap={space.xs}>
              {r.methods.map((x) => (
                <Chip key={x.id} label={x.name} selected={x.id === m.id} onPress={() => setMethod(x.id)} testID={`cs-method-${x.id}`} />
              ))}
            </Row>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="cs-stored">
              {m.stored}
            </T>
            <T variant="small" testID="cs-working">
              {m.working}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Dictionary: good when few values repeat often, in any order. A filter such as city = Pune then compares small codes, not text.</T>
            <T variant="small">Run-length: good when equal values stand together. Sorting the table by a column makes its runs long, but only one column can be sorted freely; the others must follow its order.</T>
            <T variant="small">Frame of reference: good for numbers in a narrow range. Any single value can still be read at once.</T>
            <T variant="small">Delta: good for numbers that grow slowly, such as times and ids. To read one value you must add up all the differences before it.</T>
            <T variant="caption" tone="faint">
              Up to 60 values. Whole numbers take 32 bits, text takes 8 bits × the longest value, a run length takes 16 bits. Real systems compress blocks of thousands of values, mix the methods, and also store where each block begins; that is not counted here.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="colstore" />
      </Stack>
    </Screen>
  );
}
