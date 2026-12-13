import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { INTERLEAVE_MODULES, parseInterleave, solveInterleave, type InterleaveKind, type InterleaveResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Consecutive, low-order', modules: '4', bits: '6', kind: 'low' as InterleaveKind, time: '4', addr: '0, 1, 2, 3, 4, 5, 6, 7' },
  { label: 'Consecutive, high-order', modules: '4', bits: '6', kind: 'high' as InterleaveKind, time: '4', addr: '0, 1, 2, 3, 4, 5, 6, 7' },
  { label: 'Stride 4, low-order', modules: '4', bits: '6', kind: 'low' as InterleaveKind, time: '4', addr: '0, 4, 8, 12' },
  { label: 'Eight modules', modules: '8', bits: '8', kind: 'low' as InterleaveKind, time: '3', addr: '16, 17, 18, 19, 20, 21, 22, 23, 24, 25' },
];

/** One row per module; each read is a bar from its start to its end cycle, with any wait before it. */
function Timing({ r, current, width }: { r: InterleaveResult; current: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 620));
  const left = 34;
  const top = 6;
  const rh = r.input.modules > 8 ? 18 : 24;
  const scale = (w - left - 10) / r.total;
  const h = top + r.input.modules * rh + 22;
  const tick = Math.max(1, Math.ceil(r.total / 8));
  const ticks = Array.from({ length: Math.floor(r.total / tick) + 1 }, (_, i) => i * tick);
  return (
    <Svg width={w} height={h} accessibilityLabel={`Timing chart: ${r.accesses.map((a) => `address ${a.address} in module ${a.module}, cycles ${a.start} to ${a.end}`).join('; ')}.`}>
      <G>
        {Array.from({ length: r.input.modules }, (_, m) => (
          <G key={m}>
            <SvgText x={4} y={top + m * rh + rh / 2 + 4} fontSize={10} fill={c.text}>
              {`M${m}`}
            </SvgText>
            <Line x1={left} y1={top + (m + 1) * rh} x2={w - 8} y2={top + (m + 1) * rh} stroke={c.border} strokeWidth={1} />
          </G>
        ))}
        {r.accesses.map((a, i) => {
          const y = top + a.module * rh + 3;
          const earliest = i === 0 ? 0 : r.accesses[i - 1]!.start + 1;
          const on = i === current;
          const bw = (a.end - a.start) * scale;
          return (
            <G key={i}>
              {a.waited ? <Rect x={left + earliest * scale} y={y + rh / 2 - 5} width={a.waited * scale} height={4} fill={c.danger} /> : null}
              <Rect x={left + a.start * scale + 0.5} y={y} width={Math.max(1, bw - 1)} height={rh - 6} rx={3} fill={i > current ? c.card : c.accent} fillOpacity={i > current ? 1 : 0.22} stroke={on ? c.secondary : c.border} strokeWidth={on ? 2.5 : 1} />
              {bw >= 16 ? (
                <SvgText x={left + a.start * scale + bw / 2} y={y + rh / 2 + 1} fontSize={10} fill={c.text} textAnchor="middle">
                  {String(a.address)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {ticks.map((t) => (
          <SvgText key={t} x={left + t * scale} y={h - 6} fontSize={9} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

const solve = (m: string, bits: string, kind: InterleaveKind, time: string, addr: string) => {
  const p = parseInterleave(m, bits, kind, time, addr);
  return p.values ? { r: solveInterleave(p.values) } : { error: p.error };
};

export default function InterleaveLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [modules, setModules] = useState(e0.modules);
  const [bits, setBits] = useState(e0.bits);
  const [kind, setKind] = useState<InterleaveKind>(e0.kind);
  const [time, setTime] = useState(e0.time);
  const [addr, setAddr] = useState(e0.addr);
  const [width, setWidth] = useState(320);
  const now = solve(modules, bits, kind, time, addr);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InterleaveResult>(() => solve(e0.modules, e0.bits, e0.kind, e0.time, e0.addr).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.accesses.length, JSON.stringify(r.input));
  const a = r.accesses[s.index]!;

  return (
    <Screen title="Memory interleaving" subtitle="Spread memory over several modules so reads overlap: which module each address uses, and how long a run of reads takes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={modules === e.modules && bits === e.bits && kind === e.kind && time === e.time && addr === e.addr}
                  onPress={() => {
                    setModules(e.modules);
                    setBits(e.bits);
                    setKind(e.kind);
                    setTime(e.time);
                    setAddr(e.addr);
                  }}
                  testID={`il-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Modules</T>
            <Row wrap gap={space.xs}>
              {INTERLEAVE_MODULES.map((m) => (
                <Chip key={m} label={String(m)} selected={modules === String(m)} onPress={() => setModules(String(m))} testID={`il-modules-${m}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Low-order" selected={kind === 'low'} onPress={() => setKind('low')} testID="il-kind-low" />
              <Chip label="High-order" selected={kind === 'high'} onPress={() => setKind('high')} testID="il-kind-high" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Address bits (3 to 16)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="il-bits" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Module busy time, cycles" value={time} onChangeText={setTime} keyboardType="number-pad" testID="il-time" />
              </View>
            </Row>
            <Input label="Addresses read, in order (decimal)" value={addr} onChangeText={setAddr} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="il-addr" />
            {now.error ? (
              <T variant="small" tone="danger" testID="il-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="il-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="il-layout">
              {`${r.layout}. Each module holds ${r.wordsPerModule} words.`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Timing r={r} current={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="a" label="A read busy in its module (number = address)" />
              <LegendItem color={c.danger} mark="—" label="Waiting for a busy module" />
              <LegendItem color={c.secondary} mark="□" label="The current step" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${a.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every read</T>
            <MonoTable
              label="Each address with its binary form, module, word in the module, start and end cycle and wait"
              header={['Address', 'Binary', 'Module', 'Word', 'Start', 'End', 'Wait']}
              rows={r.accesses.map((x) => [String(x.address), x.binary, String(x.module), String(x.word), String(x.start), String(x.end), String(x.waited)])}
              testID="il-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Low-order interleaving: module = address mod M, using the lowest log₂M bits. Consecutive words sit in different modules, so a block read overlaps: n words take about T + (n − 1) cycles when M ≥ T.'}</T>
            <T variant="small">{'High-order interleaving: module = the highest bits. Consecutive words sit in one module, so a block read gets no overlap, but the memory is easy to extend one module at a time.'}</T>
            <T variant="small">{'A stride that is a multiple of M sends every read in low-order interleaving to the same module: no faster than one module.'}</T>
            <T variant="caption" tone="faint">
              {'The model: one request issued per cycle, in program order, and a module busy for T cycles per access. Bus transfer time, the cache, writes and out-of-order memory controllers are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="interleave" />
      </Stack>
    </Screen>
  );
}
