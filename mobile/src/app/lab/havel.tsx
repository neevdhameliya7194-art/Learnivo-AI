import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { havelName, parseHavel, solveHavel, type HavelResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Graphic', degrees: '3 3 2 2 1 1' },
  { label: 'Runs out', degrees: '4 4 4 1 1' },
  { label: 'Odd total', degrees: '3 3 3' },
  { label: 'Cubic, 10 vertices', degrees: '3 3 3 3 3 3 3 3 3 3' },
  { label: 'Star', degrees: '5 1 1 1 1 1' },
];

function GraphPicture({ r, upto, width }: { r: HavelResult; upto: number; width: number }) {
  const { c } = useTheme();
  const n = r.input.degrees.length;
  const size = Math.min(width, 320);
  const cx = size / 2;
  const cy = size / 2;
  const rad = size / 2 - 26;
  const pos = (i: number) => ({ x: cx + rad * Math.sin((2 * Math.PI * i) / n), y: cy - rad * Math.cos((2 * Math.PI * i) / n) });
  const done = r.steps.slice(0, upto);
  const current = upto > 0 ? r.steps[upto - 1] : undefined;
  const rem = current ? current.after : r.input.degrees;
  return (
    <Svg width={size} height={size}>
      {done.flatMap((s, k) =>
        s.joined.map((j) => {
          const a = pos(s.vertex);
          const b = pos(j);
          const fresh = k === upto - 1;
          return <Line key={`${s.vertex}-${j}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={fresh ? c.accent : c.textMuted} strokeWidth={fresh ? 3 : 1.5} />;
        }),
      )}
      {r.input.degrees.map((d, i) => {
        const p = pos(i);
        const isCur = current?.vertex === i;
        return (
          <G key={i}>
            <Circle cx={p.x} cy={p.y} r={18} fill={isCur ? c.accent : c.secondary} fillOpacity={isCur ? 0.35 : 0.15} stroke={isCur ? c.accent : c.border} strokeWidth={isCur ? 3 : 1} />
            <SvgText x={p.x} y={p.y + 4} fontSize={12} fill={c.text} textAnchor="middle" fontWeight="bold">
              {havelName(i)}
            </SvgText>
            <SvgText x={p.x} y={p.y + (p.y < cy ? -23 : 33)} fontSize={11} fill={c.text} textAnchor="middle">
              {`${rem[i]} of ${d}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function HavelLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.degrees);
  const [width, setWidth] = useState(300);
  const parsed = parseHavel(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HavelResult>(() => solveHavel(parseHavel(EXAMPLES[0]!.degrees).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHavel(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length + 1, JSON.stringify(r.input));
  const sorted = [...r.input.degrees].sort((a, b) => b - a).join(', ');
  const ending = s.index === r.steps.length && r.graphic ? ' All degrees are used up: graphic.' : '';
  const note =
    s.index === 0
      ? r.reason && !r.steps.length
        ? `Start: ${r.reason} Not graphic.`
        : `Start: sorted, the degrees are ${sorted}.${ending}`
      : `${s.index}. ${r.steps[s.index - 1]!.note}${ending}`;

  return (
    <Screen title="Graphic sequences: Havel–Hakimi" subtitle="Can a simple graph have exactly these degrees? Build one edge by edge, or find out why not." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.degrees} onPress={() => setText(e.degrees)} testID={`hh-example-${i}`} />
              ))}
            </Row>
            <Input label="Degrees of the vertices, up to 10 of them (0 to 9)" value={text} onChangeText={setText} autoCorrect={false} testID="hh-degrees" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hh-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The graph, one step at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph after step ${s.index}: ${r.steps
                .slice(0, s.index)
                .flatMap((x) => x.joined.map((j) => `${havelName(x.vertex)}–${havelName(j)}`))
                .join(', ') || 'no edges yet'}.`}
            >
              <GraphPicture r={r} upto={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="edges added in this step" />
              <LegendItem color={c.textMuted} mark="—" label="earlier edges" />
              <LegendItem color={c.secondary} mark="k of d" label="degree still needed of the degree asked for" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Each Havel–Hakimi step and the sorted degrees left"
              header={['#', 'Take', 'Join to', 'Left (sorted)']}
              rows={r.steps.map((x, i) => [String(i + 1), `${havelName(x.vertex)} (${x.degree})`, x.joined.map(havelName).join(' ') || '—', x.joined.length ? x.sortedAfter.join(' ') || '—' : 'stuck'])}
              testID="hh-table"
            />
            <T variant="smallStrong">Erdős–Gallai check (sorted d₁ ≥ d₂ ≥ …)</T>
            <MonoTable
              label="Erdős–Gallai inequalities for each k"
              header={['k', 'd₁ + … + dₖ', 'k(k−1) + Σ min(dᵢ, k)', 'holds']}
              rows={r.erdosGallai.map((x) => [String(x.k), String(x.left), String(x.right), x.ok ? 'yes' : 'no'])}
              testID="hh-eg"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The degrees of any graph add up to twice the number of edges, so an odd total is never graphic. In a simple graph no degree can exceed n − 1.'}</T>
            <T variant="small">{'Havel–Hakimi: sorted largest first, remove d₁ and subtract 1 from each of the next d₁ degrees. The old list is graphic exactly when the new one is, so repeat until all zeros (graphic) or a step is impossible (not graphic).'}</T>
            <T variant="small">{'Erdős–Gallai gives the same verdict without building anything: an even total and, for every k, d₁ + … + dₖ ≤ k(k − 1) + Σᵢ₌ₖ₊₁ⁿ min(dᵢ, k).'}</T>
            <T variant="caption" tone="faint">
              {'Simple graphs only: no loops and no repeated edges. Ties go to the earlier vertex, so the graph drawn is one of possibly many with these degrees. Up to 10 vertices.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="havel" />
      </Stack>
    </Screen>
  );
}
