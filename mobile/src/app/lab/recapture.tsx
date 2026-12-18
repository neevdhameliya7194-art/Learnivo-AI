import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { fmtRecap, parseRecap, solveRecap, type RecapResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; a: string; b: string }[] = [
  { label: 'Code review, 10 and 8 found', a: 'D1 D2 D3 D4 D5 D6 D7 D8 D9 D10', b: 'D2 D4 D6 D8 D10 D11 D12 D13' },
  { label: 'Requirements review', a: 'R1 R3 R4 R7 R9 R12', b: 'R1 R2 R4 R9 R10 R11 R12 R14 R15' },
  { label: 'Big overlap: nearly done', a: 'B1 B2 B3 B4 B5 B6 B7', b: 'B1 B2 B3 B4 B5 B6 B8' },
  { label: 'No overlap', a: 'D1 D2 D3', b: 'D4 D5' },
];

const f = fmtRecap;

/** Two overlapping circles: defects found only by A, by both, only by B, and the estimated hidden ones outside. */
function Venn({ r, width }: { r: RecapResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 200;
  const rad = Math.min(70, w / 4.4);
  const cxA = w / 2 - rad * 0.6;
  const cxB = w / 2 + rad * 0.6;
  const cy = 92;
  return (
    <Svg width={w} height={h}>
      <Rect x={4} y={4} width={w - 8} height={h - 8} rx={10} fill={c.warning} fillOpacity={0.08} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
      <SvgText x={12} y={20} fontSize={10} fill={c.text}>
        {`all defects N ≈ ${f(r.estimate)}`}
      </SvgText>
      <Circle cx={cxA} cy={cy} r={rad} fill={c.accent} fillOpacity={0.2} stroke={c.accent} strokeWidth={2} />
      <Circle cx={cxB} cy={cy} r={rad} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={2} />
      <SvgText x={cxA - rad * 0.7} y={cy - rad + 6} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        A
      </SvgText>
      <SvgText x={cxB + rad * 0.7} y={cy - rad + 6} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        B
      </SvgText>
      <G>
        <SvgText x={cxA - rad * 0.55} y={cy + 6} fontSize={20} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {String(r.onlyA.length)}
        </SvgText>
        <SvgText x={(cxA + cxB) / 2} y={cy + 6} fontSize={20} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {String(r.c)}
        </SvgText>
        <SvgText x={cxB + rad * 0.55} y={cy + 6} fontSize={20} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {String(r.onlyB.length)}
        </SvgText>
        <SvgText x={(cxA + cxB) / 2} y={cy + 22} fontSize={9} textAnchor="middle" fill={c.text}>
          both
        </SvgText>
      </G>
      <SvgText x={w / 2} y={h - 14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`about ${f(r.remaining)} not found by either`}
      </SvgText>
    </Svg>
  );
}

export default function RecaptureLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [width, setWidth] = useState(320);
  const parsed = parseRecap(a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RecapResult>(() => solveRecap(parseRecap(e0.a, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRecap(parsed.values));
  const r = last;

  return (
    <Screen title="Capture–recapture defect estimate" subtitle="Two people inspect the same work on their own. From how many defects both of them found, estimate how many neither of them found." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`rc-example-${k}`}
                />
              ))}
            </Row>
            <Input label="Defects found by inspector A (IDs)" value={a} onChangeText={setA} autoCapitalize="characters" autoCorrect={false} testID="rc-a" />
            <Input label="Defects found by inspector B (IDs)" value={b} onChangeText={setB} autoCapitalize="characters" autoCorrect={false} testID="rc-b" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who found what</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.onlyA.length} found only by A, ${r.c} by both, ${r.onlyB.length} only by B; about ${f(r.remaining)} of an estimated ${f(r.estimate)} found by neither.`}
              style={{ alignItems: 'center' }}
            >
              <Venn r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="A" label="inspector A" />
              <LegendItem color={c.secondary} mark="B" label="inspector B" />
              <LegendItem color={c.warning} mark="┆" label="estimated total" />
            </Row>
            <MonoTable
              label="Defects by who found them"
              header={['Found by', 'Count', 'IDs']}
              rows={[
                ['A only', String(r.onlyA.length), r.onlyA.join(' ') || '—'],
                ['both', String(r.c), r.both.join(' ') || '—'],
                ['B only', String(r.onlyB.length), r.onlyB.join(' ') || '—'],
              ]}
              testID="rc-table"
            />
            <T variant="h3">The estimates</T>
            <MonoTable
              label="Estimates"
              header={['Quantity', 'Value']}
              rows={[
                ['Lincoln–Petersen a·b/c', r.lincoln === null ? 'c = 0' : f(r.lincoln)],
                ['Chapman (a+1)(b+1)/(c+1) − 1', f(r.chapman)],
                ['Found, a + b − c', String(r.found)],
                ['Still hidden', f(r.remaining)],
                ['A found, a/N', `${f(r.effA * 100)}%`],
                ['B found, b/N', `${f(r.effB * 100)}%`],
              ]}
              testID="rc-estimates"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'If B finds a random share of all defects, B should find the same share of A’s defects: c/a ≈ b/N, so N ≈ a·b/c. The idea comes from counting fish: tag some, release them, catch again and see how many are tagged.'}</T>
            <T variant="small">{'A large overlap means the inspectors have found most defects; a small overlap means many are still hidden. With no overlap a·b/c breaks down, and Chapman’s form gives a rough number.'}</T>
            <T variant="small">{'Defect seeding (Mills) works the same way: plant S known defects; if testing finds s of them and n real ones, the real total is about n·S/s.'}</T>
            <T variant="caption" tone="faint">{'It assumes the inspectors work independently and every defect is equally easy to find; easy defects found by both make the estimate too low. Two inspectors only; more need other capture–recapture models.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="recapture" />
      </Stack>
    </Screen>
  );
}
