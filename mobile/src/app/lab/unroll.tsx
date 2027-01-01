import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { UNROLL_EXAMPLES, fmtUnroll, parseUnroll, solveUnroll, type UnrollKind, type UnrollResult, type UnrollVersion } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { elements: string; factor: string; loadStall: string; addStall: string };

/** Cycles per element of the scheduled loop, split into useful work, loop overhead and stalls. */
function FactorChart({ r, width }: { r: UnrollResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const plotH = 140;
  const base = 20 + plotH;
  const max = Math.max(...r.bars.map((b) => b.perElement));
  const slot = w / r.bars.length;
  const h = (v: number) => (v / max) * plotH;
  return (
    <Svg width={w} height={base + 22}>
      <G>
        <Line x1={0} y1={base} x2={w} y2={base} stroke={c.textFaint} strokeWidth={1} />
        {r.bars.map((b, i) => {
          const x = i * slot + 4;
          const bw = slot - 8;
          const here = b.factor === r.input.factor;
          return (
            <G key={b.factor}>
              <Rect x={x} y={base - h(3)} width={bw} height={h(3)} fill={c.accent} />
              <Rect x={x} y={base - h(3 + b.overhead)} width={bw} height={h(b.overhead)} fill={c.secondary} />
              <Rect x={x} y={base - h(b.perElement)} width={bw} height={h(b.stalls)} fill={c.warning} />
              <SvgText x={x + bw / 2} y={base - h(b.perElement) - 5} fontSize={10} fontWeight={here ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {String(Number(b.perElement.toPrecision(3)))}
              </SvgText>
              <SvgText x={x + bw / 2} y={base + 15} fontSize={11} fontWeight={here ? '700' : '400'} textAnchor="middle" fill={here ? c.text : c.textMuted}>
                {`×${b.factor}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** One pass through the loop, a square for every cycle. */
function CycleStrip({ v }: { v: UnrollVersion }) {
  const { c } = useTheme();
  const fill: Record<UnrollKind, string> = { load: c.accent, add: c.accent, store: c.accent, overhead: c.secondary, stall: c.warning };
  const mark: Record<UnrollKind, string> = { load: 'L', add: 'A', store: 'S', overhead: 'o', stall: '–' };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${v.name}: ${v.cycles} cycles, ${v.instructions} instructions and ${v.stalls} stalls.`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
      {v.slots.map((s) => (
        <View key={s.cycle} style={{ width: 22, height: 22, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: fill[s.kind] }}>
          <T variant="caption" style={{ color: c.bg }}>
            {mark[s.kind]}
          </T>
        </View>
      ))}
    </View>
  );
}

const E0 = UNROLL_EXAMPLES[0];
const START: Fields = { elements: E0.elements, factor: E0.factor, loadStall: E0.loadStall, addStall: E0.addStall };
const solve = (f: Fields) => {
  const v = parseUnroll(f.elements, f.factor, f.loadStall, f.addStall);
  return v.values ? { r: solveUnroll(v.values) } : { error: v.error };
};

export default function UnrollLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [view, setView] = useState<UnrollVersion['id']>('both');
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<UnrollResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const v = r.versions.find((x) => x.id === view) ?? r.versions.at(-1)!;
  const fm = fmtUnroll;
  const { factor: k, elements: n } = r.input;

  return (
    <Screen title="Loop unrolling" subtitle="Fill the empty cycles of x[i] = x[i] + s by working on several elements in one pass." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {UNROLL_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={f.elements === e.elements && f.factor === e.factor && f.loadStall === e.loadStall && f.addStall === e.addStall}
                  onPress={() => setF({ elements: e.elements, factor: e.factor, loadStall: e.loadStall, addStall: e.addStall })}
                  testID={`ur-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Copies (1 to 8)" value={f.factor} onChangeText={(t) => setF({ ...f, factor: t })} keyboardType="number-pad" testID="ur-factor" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Array elements" value={f.elements} onChangeText={(t) => setF({ ...f, elements: t })} keyboardType="number-pad" testID="ur-elements" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Stalls, load to add" value={f.loadStall} onChangeText={(t) => setF({ ...f, loadStall: t })} keyboardType="number-pad" testID="ur-load" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Stalls, add to store" value={f.addStall} onChangeText={(t) => setF({ ...f, addStall: t })} keyboardType="number-pad" testID="ur-add" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ur-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="ur-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ur-passes">
              {`${n} ÷ ${k} = ${r.passes} pass${r.passes === 1 ? '' : 'es'}${r.leftover ? ` and ${r.leftover} element${r.leftover === 1 ? '' : 's'} left over, run one at a time in the ordinary loop` : ', nothing left over'}. The pass needs ${r.registers} floating-point registers.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One pass, cycle by cycle</T>
            <Row wrap gap={space.xs}>
              {r.versions.map((x) => (
                <Chip key={x.id} label={x.name} selected={x.id === v.id} onPress={() => setView(x.id)} testID={`ur-view-${x.id}`} />
              ))}
            </Row>
            <CycleStrip v={v} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="L A S" label="load, add, store" />
              <LegendItem color={c.secondary} mark="o" label="loop overhead" />
              <LegendItem color={c.warning} mark="–" label="stall" />
            </Row>
            <T variant="small" testID="ur-count">
              {`${v.cycles} cycles = ${v.instructions} instructions + ${v.stalls} stall${v.stalls === 1 ? '' : 's'}.`}
            </T>
            <View testID="ur-code">
              {v.slots.map((s) => (
                <T key={s.cycle} variant="mono" tone={s.kind === 'stall' ? 'muted' : undefined}>
                  {`${String(s.cycle).padStart(2, '0')}  ${s.text}`}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Cycles per element, scheduled</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Cycles per element: ${r.bars.map((b) => `${fm(b.perElement)} with ${b.factor} ${b.factor === 1 ? 'copy' : 'copies'}`).join(', ')}. Three of them are always the load, the add and the store.`}
              style={{ alignItems: 'center' }}
            >
              <FactorChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="3" label="load, add, store" />
              <LegendItem color={c.secondary} mark="2/k" label="loop overhead" />
              <LegendItem color={c.warning} mark="–" label="stalls" />
            </Row>
            <MonoTable label="The versions compared" header={['Version', 'Cycles', 'Stalls', 'Per element', `All ${n}`]} rows={r.versions.map((x) => [x.id === 'both' ? 'Both' : x.id === 'unrolled' ? 'Unrolled' : x.id === 'scheduled' ? 'Scheduled' : 'As written', String(x.cycles), String(x.stalls), fm(x.perElement), String(x.total)])} testID="ur-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Copying the body k times leaves one addi and one branch for k elements, so the overhead per element falls from 2 instructions to 2/k.'}</T>
            <T variant="small">{'Unrolling alone keeps the stalls. The gain comes when the copies use different registers and are then reordered: all the loads, all the adds, all the stores, so each result is ready by the time it is needed.'}</T>
            <T variant="small">{'The time per element can never go below 3 cycles here, because every element needs its own load, add and store. Each extra copy helps less than the one before, and costs more code and more registers.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: this one loop, one instruction started per cycle, in order, one stall between addi and the branch, and a correctly predicted branch with no delay slot. Cache misses and setting up the leftover loop are not counted. When the addi moves up, the store offsets grow by the same amount, which the listing shows.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="unroll" />
      </Stack>
    </Screen>
  );
}
