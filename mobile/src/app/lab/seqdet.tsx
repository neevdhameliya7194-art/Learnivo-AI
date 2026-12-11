import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseSeqDet, solveSeqDet, type SeqDetResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '1011, overlapping', pattern: '1011', input: '1011011', overlap: true },
  { label: '1011, non-overlapping', pattern: '1011', input: '1011011', overlap: false },
  { label: '110 in a longer input', pattern: '110', input: '1101101100', overlap: true },
];

interface Edge {
  from: number;
  to: number;
  label: string;
}

/** Transitions grouped by (from, to), so one arrow carries "0/0, 1/1" when both inputs share it. */
function edgesOf(r: SeqDetResult, moore: boolean): Edge[] {
  const map = new Map<string, Edge>();
  const add = (from: number, to: number, label: string) => {
    const key = `${from}-${to}`;
    const e = map.get(key);
    if (e) e.label = `${e.label}, ${label}`;
    else map.set(key, { from, to, label });
  };
  if (moore) r.moore.forEach((m, k) => m.next.forEach((to, b) => add(k, to, String(b))));
  else r.mealy.forEach((row, k) => row.forEach(([to, out], b) => add(k, to, `${b}/${out}`)));
  return [...map.values()];
}

function Head({ x, y, dx, dy, color }: { x: number; y: number; dx: number; dy: number; color: string }) {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const s = 7;
  return <Polygon points={`${x},${y} ${x - ux * s - uy * s * 0.6},${y - uy * s + ux * s * 0.6} ${x - ux * s + uy * s * 0.6},${y - uy * s - ux * s * 0.6}`} fill={color} />;
}

/** The state diagram, with the state and the transition of the current clock highlighted. */
function Diagram({ r, moore, step, width }: { r: SeqDetResult; moore: boolean; step: number; width: number }) {
  const { c } = useTheme();
  const count = moore ? r.moore.length : r.mealy.length;
  const rad = 17;
  const gap = Math.min(80, (width - 2 * rad - 16) / Math.max(1, count - 1));
  const x0 = (width - gap * (count - 1)) / 2;
  const y = 74;
  const X = (k: number) => x0 + k * gap;
  const row = r.rows[step];
  const current = row ? (moore ? row.mooreTo : row.mealyTo) : 0;
  const takenFrom = row ? (moore ? (step === 0 ? 0 : r.rows[step - 1]!.mooreTo) : row.mealyFrom) : -1;
  const taken = row ? { from: takenFrom, to: current } : null;
  const edges = edgesOf(r, moore);
  const h = y + rad + 30 + 14 * count;
  return (
    <Svg width={width} height={h}>
      {edges.map((e) => {
        const hot = taken && taken.from === e.from && taken.to === e.to;
        const color = hot ? c.accent : c.textMuted;
        const sw = hot ? 2.5 : 1.3;
        const xa = X(e.from);
        const xb = X(e.to);
        if (e.from === e.to) {
          return (
            <G key={`${e.from}-${e.to}`}>
              <Path d={`M ${xa - 8} ${y - rad + 2} C ${xa - 26} ${y - rad - 34} ${xa + 26} ${y - rad - 34} ${xa + 8} ${y - rad + 2}`} stroke={color} strokeWidth={sw} fill="none" />
              <Head x={xa + 8} y={y - rad + 2} dx={-6} dy={14} color={color} />
              <SvgText x={xa} y={y - rad - 30} fontSize={10} textAnchor="middle" fill={c.text}>
                {e.label}
              </SvgText>
            </G>
          );
        }
        if (e.to === e.from + 1) {
          return (
            <G key={`${e.from}-${e.to}`}>
              <Line x1={xa + rad} y1={y} x2={xb - rad - 2} y2={y} stroke={color} strokeWidth={sw} />
              <Head x={xb - rad} y={y} dx={1} dy={0} color={color} />
              <SvgText x={(xa + xb) / 2} y={y - 6} fontSize={10} textAnchor="middle" fill={c.text}>
                {e.label}
              </SvgText>
            </G>
          );
        }
        const depth = rad + 14 + 13 * Math.abs(e.from - e.to);
        const cx = (xa + xb) / 2;
        const cy = y + depth * 2 - rad;
        const sx = xa + (xb > xa ? 6 : -6);
        const ex = xb + (xb > xa ? -6 : 6);
        const sy = y + rad - 2;
        return (
          <G key={`${e.from}-${e.to}`}>
            <Path d={`M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${sy}`} stroke={color} strokeWidth={sw} fill="none" />
            <Head x={ex} y={sy} dx={ex - cx} dy={sy - cy} color={color} />
            <SvgText x={cx} y={(sy + cy) / 2 + 12} fontSize={10} textAnchor="middle" fill={c.text}>
              {e.label}
            </SvgText>
          </G>
        );
      })}
      {Array.from({ length: count }, (_, k) => (
        <G key={k}>
          <Circle cx={X(k)} cy={y} r={rad} fill={k === current ? c.accent : c.card} fillOpacity={k === current ? 0.3 : 1} stroke={k === current ? c.accent : c.textMuted} strokeWidth={k === current ? 2.5 : 1.3} />
          <SvgText x={X(k)} y={moore ? y - 1 : y + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`S${k}`}
          </SvgText>
          {moore ? (
            <SvgText x={X(k)} y={y + 11} fontSize={9} textAnchor="middle" fill={c.text}>
              {`out ${r.moore[k]!.out}`}
            </SvgText>
          ) : null}
        </G>
      ))}
    </Svg>
  );
}

export default function SeqDetLab() {
  const { c } = useTheme();
  const [pattern, setPattern] = useState(EXAMPLES[0]!.pattern);
  const [input, setInput] = useState(EXAMPLES[0]!.input);
  const [overlap, setOverlap] = useState(EXAMPLES[0]!.overlap);
  const [moore, setMoore] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseSeqDet(pattern, input, overlap);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SeqDetResult>(() => solveSeqDet(parseSeqDet('1011', '1011011', true).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSeqDet(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const n = r.input.pattern.length;

  return (
    <Screen title="Moore and Mealy sequence detectors" subtitle="Build a detector for a bit pattern as a Mealy and a Moore machine, then clock an input through both." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={pattern === e.pattern && input === e.input && overlap === e.overlap}
                  onPress={() => {
                    setPattern(e.pattern);
                    setInput(e.input);
                    setOverlap(e.overlap);
                  }}
                  testID={`sd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Pattern to detect (2 to 6 bits)" value={pattern} onChangeText={setPattern} keyboardType="number-pad" testID="sd-pattern" />
            <Input label="Input bits, one per clock" value={input} onChangeText={setInput} keyboardType="number-pad" testID="sd-input" />
            <Row wrap gap={space.xs}>
              <Chip label="Overlapping" selected={overlap} onPress={() => setOverlap(true)} testID="sd-overlap-yes" />
              <Chip label="Non-overlapping" selected={!overlap} onPress={() => setOverlap(false)} testID="sd-overlap-no" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sd-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State diagram</T>
            <Row wrap gap={space.xs}>
              <Chip label="Mealy" selected={!moore} onPress={() => setMoore(false)} testID="sd-draw-mealy" />
              <Chip label="Moore" selected={moore} onPress={() => setMoore(true)} testID="sd-draw-moore" />
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${moore ? 'Moore' : 'Mealy'} machine with ${moore ? n + 1 : n} states. After clock ${row.t} it is in state S${moore ? row.mooreTo : row.mealyTo}.`}
            >
              <Diagram r={r} moore={moore} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="State after this clock" />
              <LegendItem color={c.accent} mark="→" label="Transition just taken" />
            </Row>
            <T variant="caption" tone="faint">
              {moore ? 'Arrows show the input bit; each state shows its output.' : 'Arrows show input / output.'}
            </T>
            <StepControls s={s} note={`Clock ${row.t}: input ${row.bit}. Mealy S${row.mealyFrom} → S${row.mealyTo}, output ${row.mealyOut}. Moore is now in S${row.mooreTo}, output ${row.mooreOut}.`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State tables</T>
            <MonoTable label="Mealy state table: next state / output" header={['State', 'On 0', 'On 1']} rows={r.mealy.map((m, k) => [`S${k}`, `S${m[0]![0]}/${m[0]![1]}`, `S${m[1]![0]}/${m[1]![1]}`])} testID="sd-mealy" />
            <MonoTable label="Moore state table" header={['State', 'On 0', 'On 1', 'Output']} rows={r.moore.map((m, k) => [`S${k}`, `S${m.next[0]}`, `S${m.next[1]}`, String(m.out)])} testID="sd-moore" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Clock by clock</T>
            <MonoTable label="Both machines clock by clock" header={['Clock', 'In', 'Mealy', 'Out', 'Moore', 'Out']} rows={r.rows.map((x) => [String(x.t), x.bit, `S${x.mealyFrom}→S${x.mealyTo}`, String(x.mealyOut), `S${x.mooreTo}`, String(x.mooreOut)])} testID="sd-trace" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Mealy output depends on the state and the input, so it changes as soon as the last bit arrives. Moore output depends on the state only, so it needs one more state and shows up one clock later.'}</T>
            <T variant="small">{'For overlapping detection, after a match go to the state for the longest prefix of the pattern that is also a suffix (as in KMP). Without overlap, go back to S0.'}</T>
            <T variant="caption" tone="faint">
              {'Binary patterns of 2 to 6 bits and one input bit per clock. The machines are the textbook prefix-counting designs; they are minimal for these patterns, but state assignment and flip-flop design are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="seqdet" />
      </Stack>
    </Screen>
  );
}
