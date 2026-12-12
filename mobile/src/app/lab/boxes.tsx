import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseBoxes, showBig, solveBoxes, type BoxBoxes, type BoxObjects, type BoxResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; n: string; k: string; objects: BoxObjects; boxes: BoxBoxes; nonEmpty: boolean };
const EXAMPLES: Ex[] = [
  { label: '5 letters into 3 postboxes', n: '5', k: '3', objects: 'distinct', boxes: 'distinct', nonEmpty: false },
  { label: '10 chocolates, 4 children', n: '10', k: '4', objects: 'identical', boxes: 'distinct', nonEmpty: true },
  { label: '4 students, 3 teams', n: '4', k: '3', objects: 'distinct', boxes: 'identical', nonEmpty: true },
  { label: '7 as a sum of 3 parts', n: '7', k: '3', objects: 'identical', boxes: 'identical', nonEmpty: true },
];

/** Compact text for a count inside a small cell. */
const cellText = (x: bigint) => {
  const s = x.toString();
  return s.length > 9 ? `${s.slice(0, 3)}… (${s.length} digits)` : showBig(x);
};

/** The eight cases for the same n and k, with the chosen one highlighted. */
function Grid({ r, width }: { r: BoxResult; width: number }) {
  const { c } = useTheme();
  const left = 74;
  const top = 44;
  const rowH = 46;
  const colW = (width - left) / 4;
  const height = top + 2 * rowH + 4;
  const cols = [
    { boxes: 'distinct', nonEmpty: false, a: 'Different boxes', b: 'empty allowed' },
    { boxes: 'distinct', nonEmpty: true, a: 'Different boxes', b: 'none empty' },
    { boxes: 'identical', nonEmpty: false, a: 'Identical boxes', b: 'empty allowed' },
    { boxes: 'identical', nonEmpty: true, a: 'Identical boxes', b: 'none empty' },
  ] as const;
  const rows = [
    { objects: 'distinct', a: 'Different', b: 'objects' },
    { objects: 'identical', a: 'Identical', b: 'objects' },
  ] as const;
  return (
    <Svg width={width} height={height}>
      <G>
        {cols.map((col, j) => (
          <G key={j}>
            <SvgText x={left + j * colW + colW / 2} y={16} fontSize={10} fill={c.text} textAnchor="middle" fontWeight="bold">
              {col.a}
            </SvgText>
            <SvgText x={left + j * colW + colW / 2} y={30} fontSize={10} fill={c.text} textAnchor="middle">
              {col.b}
            </SvgText>
          </G>
        ))}
        {rows.map((row, i) => (
          <G key={row.objects}>
            <SvgText x={4} y={top + i * rowH + 20} fontSize={11} fill={c.text} fontWeight="bold">
              {row.a}
            </SvgText>
            <SvgText x={4} y={top + i * rowH + 34} fontSize={11} fill={c.text}>
              {row.b}
            </SvgText>
            {cols.map((col, j) => {
              const cell = r.table.find((t) => t.objects === row.objects && t.boxes === col.boxes && t.nonEmpty === col.nonEmpty)!;
              const chosen = r.input.objects === row.objects && r.input.boxes === col.boxes && r.input.nonEmpty === col.nonEmpty;
              return (
                <G key={j}>
                  <Rect x={left + j * colW + 2} y={top + i * rowH + 2} width={colW - 4} height={rowH - 4} rx={8} fill={chosen ? c.accent : c.text} fillOpacity={chosen ? 0.28 : 0.05} stroke={chosen ? c.accent : c.text} strokeOpacity={chosen ? 1 : 0.2} strokeWidth={chosen ? 2 : 1} />
                  <SvgText x={left + j * colW + colW / 2} y={top + i * rowH + rowH / 2 + 4} fontSize={cellText(cell.count).length > 10 ? 9 : 13} fill={c.text} textAnchor="middle" fontWeight={chosen ? 'bold' : 'normal'}>
                    {cellText(cell.count)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function BoxesLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [k, setK] = useState(e0.k);
  const [objects, setObjects] = useState<BoxObjects>(e0.objects);
  const [boxes, setBoxes] = useState<BoxBoxes>(e0.boxes);
  const [nonEmpty, setNonEmpty] = useState(e0.nonEmpty);
  const [width, setWidth] = useState(320);
  const parsed = parseBoxes(n, k, objects, boxes, nonEmpty);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BoxResult>(() => solveBoxes(parseBoxes(e0.n, e0.k, e0.objects, e0.boxes, e0.nonEmpty).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBoxes(parsed.values));
  const r = last;

  return (
    <Screen title="Objects into boxes" subtitle="Count the ways to put n objects into k boxes when the objects or the boxes are alike or different, with or without empty boxes: kⁿ, stars and bars, Stirling numbers and partitions." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && k === e.k && objects === e.objects && boxes === e.boxes && nonEmpty === e.nonEmpty}
                  onPress={() => {
                    setN(e.n);
                    setK(e.k);
                    setObjects(e.objects);
                    setBoxes(e.boxes);
                    setNonEmpty(e.nonEmpty);
                  }}
                  testID={`box-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Objects n" value={n} onChangeText={setN} keyboardType="number-pad" testID="box-n" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Boxes k" value={k} onChangeText={setK} keyboardType="number-pad" testID="box-k" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Different objects" selected={objects === 'distinct'} onPress={() => setObjects('distinct')} testID="box-objects-distinct" />
              <Chip label="Identical objects" selected={objects === 'identical'} onPress={() => setObjects('identical')} testID="box-objects-identical" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Different boxes" selected={boxes === 'distinct'} onPress={() => setBoxes('distinct')} testID="box-boxes-distinct" />
              <Chip label="Identical boxes" selected={boxes === 'identical'} onPress={() => setBoxes('identical')} testID="box-boxes-identical" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Empty boxes allowed" selected={!nonEmpty} onPress={() => setNonEmpty(false)} testID="box-empty-yes" />
              <Chip label="No box empty" selected={nonEmpty} onPress={() => setNonEmpty(true)} testID="box-empty-no" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="box-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="box-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="box-formula">
              {r.formula}
            </T>
            <T variant="small" testID="box-why">
              {r.why}
            </T>
            {r.listed && r.listed.length > 0 ? (
              <Stack gap={space.xs}>
                <T variant="smallStrong">{`All ${r.listed.length}:`}</T>
                <T variant="small" testID="box-listed">
                  {r.listed.join('   ·   ')}
                </T>
              </Stack>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`All eight cases for n = ${r.input.n}, k = ${r.input.k}`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Table of eight counts. Different objects: ${r.table
                .slice(0, 4)
                .map((t) => showBig(t.count))
                .join(', ')}. Identical objects: ${r.table
                .slice(4)
                .map((t) => showBig(t.count))
                .join(', ')}.`}
            >
              <Grid r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Your case" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Different objects, different boxes: kⁿ; with no box empty, k! × S(n, k). Identical objects, different boxes: stars and bars, C(n + k − 1, k − 1); with no box empty, C(n − 1, k − 1).'}</T>
            <T variant="small">{'Different objects, identical boxes: the Stirling number of the second kind S(n, k), from S(n, k) = k·S(n − 1, k) + S(n − 1, k − 1). Identical objects, identical boxes: partitions of n into k parts.'}</T>
            <T variant="small">{'When boxes are identical and may be empty, add up the counts for using 1, 2, …, k boxes.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 60 objects and 60 boxes, counted exactly. Order inside a box does not matter, and boxes have no size limit. Arrangements are listed when there are 30 or fewer.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="boxes" />
      </Stack>
    </Screen>
  );
}
