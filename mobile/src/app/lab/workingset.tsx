import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseWorkingSet, sig4, solveWorkingSet, workingSetText, type WorkingSetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

interface Example {
  label: string;
  refs: string;
  delta: string;
  t: string;
  frames: string;
}

const EXAMPLES: Example[] = [
  { label: 'Textbook string, Δ = 10', refs: '2 6 1 5 7 7 7 7 5 1 6 2 3 4 1 2 3 4 4 4 3 4 3 4 4 4 1 3 2 3 4 4 4 3 4 4 4', delta: '10', t: '10', frames: '4' },
  { label: 'Loop, then a new phase', refs: '1 2 3 1 2 3 1 2 3 4 5 4 5 4 5 4 5', delta: '4', t: '9', frames: '3' },
  { label: 'Small window', refs: '1 2 1 3 1 4 1 5 2 2 2', delta: '3', t: '6', frames: '2' },
];

/** Reference tiles: the window for the chosen t is tinted, faults are marked, and a tap picks t. */
function Tiles({ r, onPick }: { r: WorkingSetResult; onPick: (t: number) => void }) {
  const { c } = useTheme();
  const { t, delta, refs } = r.input;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {refs.map((p, i) => {
        const time = i + 1;
        const inWindow = time <= t && time > t - delta;
        const current = time === t;
        return (
          <Pressable
            key={i}
            onPress={() => onPick(time)}
            accessibilityRole="button"
            accessibilityLabel={`${time} ${p}${r.faults[i] ? '•' : ''}: time ${time}, page ${p}${r.faults[i] ? ', fault' : ''}${inWindow ? ', in the window' : ''}. Press to look at this time.`}
            testID={`ws-ref-${time}`}
            style={{
              minWidth: 44,
              minHeight: 44,
              borderRadius: radius.sm,
              borderWidth: current ? 2.5 : 1,
              borderColor: current ? c.accent : c.border,
              backgroundColor: inWindow ? c.accentSoft : c.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              {`${time}\n`}
              <T variant="smallStrong">{`${p}${r.faults[i] ? '•' : ''}`}</T>
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Working-set size at every time, the frames given as a line, faults as dots under the bars. */
function SizeChart({ r, width }: { r: WorkingSetResult; width: number }) {
  const { c } = useTheme();
  const h = 190;
  const left = 30;
  const top = 12;
  const bottom = 40;
  const plotW = Math.max(80, width - left - 8);
  const plotH = h - top - bottom;
  const n = r.sizes.length;
  const yMax = Math.max(r.peak, r.input.frames) + 1;
  const slot = plotW / n;
  const y = (v: number) => top + plotH - (v / yMax) * plotH;
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeOpacity={0.5} />
        <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeOpacity={0.5} />
        {r.sizes.map((sz, i) => {
          const chosen = i + 1 === r.input.t;
          const over = sz > r.input.frames;
          return (
            <G key={i}>
              <Rect
                x={left + i * slot + slot * 0.12}
                y={y(sz)}
                width={slot * 0.76}
                height={top + plotH - y(sz)}
                fill={over ? c.danger : c.accent}
                fillOpacity={chosen ? 0.75 : 0.3}
                stroke={chosen ? c.text : over ? c.danger : c.accent}
                strokeWidth={chosen ? 1.5 : 1}
              />
              {r.faults[i] ? <Circle cx={left + (i + 0.5) * slot} cy={top + plotH + 8} r={2.6} fill={c.secondary} /> : null}
            </G>
          );
        })}
        <Line x1={left} y1={y(r.input.frames)} x2={left + plotW} y2={y(r.input.frames)} stroke={c.text} strokeDasharray="5 4" />
        <SvgText x={left + plotW} y={y(r.input.frames) - 4} fontSize={10} fill={c.text} textAnchor="end">
          {`${r.input.frames} frames`}
        </SvgText>
        <SvgText x={left - 4} y={y(yMax - 1) + 4} fontSize={10} fill={c.text} textAnchor="end">
          {String(yMax - 1)}
        </SvgText>
        <SvgText x={left - 4} y={top + plotH + 3} fontSize={10} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left} y={h - 6} fontSize={10} fill={c.text}>
          {`time 1 → ${n}   WSS ↑   dots: faults`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function WorkingSetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [refs, setRefs] = useState(e0.refs);
  const [delta, setDelta] = useState(e0.delta);
  const [t, setT] = useState(e0.t);
  const [frames, setFrames] = useState(e0.frames);
  const [width, setWidth] = useState(320);
  const parsed = parseWorkingSet(refs, delta, t, frames);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WorkingSetResult>(() => solveWorkingSet(parseWorkingSet(e0.refs, e0.delta, e0.t, e0.frames).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWorkingSet(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setRefs(e.refs);
    setDelta(e.delta);
    setT(e.t);
    setFrames(e.frames);
  };

  return (
    <Screen title="Working-set model" subtitle="The pages a process used in its last Δ references: its locality, the frames it needs, its faults, and when too few frames mean thrashing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={refs === e.refs && delta === e.delta && frames === e.frames} onPress={() => apply(e)} testID={`ws-example-${i}`} />
              ))}
            </Row>
            <Input label="Page references in order (up to 40, pages 0 to 99)" value={refs} onChangeText={setRefs} autoCorrect={false} autoCapitalize="none" multiline testID="ws-refs" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Window Δ (references)" value={delta} onChangeText={setDelta} keyboardType="number-pad" testID="ws-delta" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Look at time t" value={t} onChangeText={setT} keyboardType="number-pad" testID="ws-t" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 120 }}>
                <Input label="Frames given" value={frames} onChangeText={setFrames} keyboardType="number-pad" testID="ws-frames" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ws-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ws-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="ws-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The window at time t</T>
            <T variant="small" tone="muted">
              Tap a reference to look at that time. • marks a fault.
            </T>
            <Tiles r={r} onPick={(time) => setT(String(time))} />
            <T variant="small" testID="ws-window">
              {`WS(${r.input.t}, ${r.input.delta}) = ${workingSetText(r.set)}: ${r.set.length} frame${r.set.length === 1 ? '' : 's'} needed.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working-set size over time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Working-set size at each time: ${r.sizes.join(', ')}. Peak ${r.peak}, average ${sig4(r.average)}, ${r.input.frames} frames given.`}
            >
              <SizeChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Fits in the frames given" />
              <LegendItem color={c.danger} mark="■" label="Needs more frames" />
              <LegendItem color={c.secondary} mark="●" label="Page fault" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The working set WS(t, Δ) is the set of distinct pages in the last Δ references. Its size is the number of frames the process needs right now.'}</T>
            <T variant="small">{'Too small a Δ misses the whole locality; too large a Δ spans several localities. The size jumps when the program moves to a new phase, then settles.'}</T>
            <T variant="small">{'If the sum of all working-set sizes is more than the frames in memory, the OS should suspend a process; otherwise the processes keep stealing frames from each other and thrash.'}</T>
            <T variant="caption" tone="faint">
              {'Real systems only approximate the working set with reference bits and a timer interrupt. Time here counts references, and the policy keeps exactly the working set in memory, with no fixed frame limit.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="workingset" />
      </Stack>
    </Screen>
  );
}
