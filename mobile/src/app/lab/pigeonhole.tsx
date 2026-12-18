import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePigeonhole, PIGEONHOLE_LIMITS, solvePigeonhole, type PigeonholeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '13 people, 12 months', n: '13', k: '12', r: '2' },
  { label: 'Cards: 3 of one suit', n: '9', k: '4', r: '3' },
  { label: '100 students, 7 days', n: '100', k: '7', r: '15' },
  { label: 'Socks: a pair from 3 colours', n: '4', k: '3', r: '2' },
];

const fmt = (v: number) => v.toLocaleString('en-US');

/** The even spread as one bar per box, with the wanted count r as a dashed line. */
function Boxes({ r, width }: { r: PigeonholeResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const h = 200;
  const top = 18;
  const base = h - 24;
  const left = 8;
  const n = r.spread.length;
  const slot = (w - 2 * left) / n;
  const bw = Math.max(6, slot * 0.7);
  const scale = Math.max(r.guaranteed, r.input.r, 1);
  const y = (v: number) => base - (v / scale) * (base - top);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={w - left} y2={base} stroke={c.text} strokeWidth={1} />
        {r.spread.map((v, i) => {
          const x = left + i * slot + (slot - bw) / 2;
          const high = v === r.guaranteed;
          return (
            <G key={i}>
              <Rect x={x} y={y(v)} width={bw} height={Math.max(0, base - y(v))} fill={high ? c.accent : c.secondary} fillOpacity={0.45} stroke={high ? c.accent : c.secondary} strokeWidth={1.5} />
              {n <= 12 || i % 2 === 0 ? (
                <SvgText x={x + bw / 2} y={y(v) - 4} fontSize={10} fill={c.text} textAnchor="middle">
                  {fmt(v)}
                </SvgText>
              ) : null}
              {n <= 12 ? (
                <SvgText x={x + bw / 2} y={base + 14} fontSize={10} fill={c.text} textAnchor="middle">
                  {`B${i + 1}`}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <Line x1={left} y1={y(r.input.r)} x2={w - left} y2={y(r.input.r)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <SvgText x={w - left} y={y(r.input.r) - 4} fontSize={10} fill={c.text} textAnchor="end">
          {`r = ${fmt(r.input.r)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PigeonholeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [k, setK] = useState(e0.k);
  const [want, setWant] = useState(e0.r);
  const [width, setWidth] = useState(320);
  const parsed = parsePigeonhole(n, k, want);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PigeonholeResult>(() => solvePigeonhole(parsePigeonhole(e0.n, e0.k, e0.r).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePigeonhole(parsed.values));
  const r = last;
  const drawnAll = r.spread.length === r.input.k;

  return (
    <Screen title="Pigeonhole principle" subtitle="Put n items into k boxes: the most that is certain to share one box, why, and how many items force r into one box." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && k === e.k && want === e.r}
                  onPress={() => {
                    setN(e.n);
                    setK(e.k);
                    setWant(e.r);
                  }}
                  testID={`pgh-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Items n (pigeons)" value={n} onChangeText={setN} keyboardType="number-pad" testID="pgh-n" />
            <Input label="Boxes k (pigeonholes)" value={k} onChangeText={setK} keyboardType="number-pad" testID="pgh-k" />
            <Input label="Wanted in one box r" value={want} onChangeText={setWant} keyboardType="number-pad" testID="pgh-r" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pgh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pgh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pgh-verdict">
              {r.verdict}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The most even spread</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${fmt(r.input.n)} items spread as evenly as possible over ${fmt(r.input.k)} boxes: ${fmt(r.highBoxes)} hold ${fmt(r.guaranteed)}${r.highBoxes === r.input.k ? '' : ` and the rest hold ${fmt(r.low)}`}. The wanted count is ${fmt(r.input.r)}.`}
            >
              <Boxes r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label={`Boxes with ⌈n/k⌉ = ${fmt(r.guaranteed)}`} />
              {r.highBoxes !== r.input.k ? <LegendItem color={c.secondary} mark="■" label={`Boxes with ⌊n/k⌋ = ${fmt(r.low)}`} /> : null}
              <LegendItem color={c.warning} mark="┅" label={`Wanted r = ${fmt(r.input.r)}`} />
            </Row>
            {drawnAll ? null : (
              <T variant="caption" tone="faint" testID="pgh-drawn">
                {`Showing the first ${PIGEONHOLE_LIMITS.maxDrawn} of ${fmt(r.input.k)} boxes.`}
              </T>
            )}
            <T variant="small" testID="pgh-proof">
              {r.proof}
            </T>
            <T variant="small" testID="pgh-tight">
              {r.tight}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'n items in k boxes force some box to hold at least ⌈n/k⌉. The proof is by contradiction: if every box held ⌈n/k⌉ − 1 or fewer, all the boxes together would hold fewer than n.'}</T>
            <T variant="small">{'To force r into one box you need k(r − 1) + 1 items: with one fewer, every box can hold exactly r − 1. The simple form is r = 2: k + 1 items in k boxes put two together.'}</T>
            <T variant="small">{'The hard part of a pigeonhole problem is choosing the boxes: months for birthdays, suits for cards, remainders mod k for numbers, hash slots for keys.'}</T>
            <T variant="caption" tone="faint">
              {'It says some box is that full, not which one, and it promises nothing about the other boxes. Every item goes into exactly one box.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pigeonhole" />
      </Stack>
    </Screen>
  );
}
