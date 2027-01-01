import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseSlab, type SlabResult, type SlabStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Fill and free', object: '700', align: '8', slab: '4096', header: '64', ops: 'a7 f2 f4 a1 f6 f7 r' },
  { label: 'Holes everywhere', object: '1000', align: '8', slab: '4096', header: '64', ops: 'a12 f1 f2 f5 f6 f9 f10 r a4 a3' },
  { label: 'Keep empty slabs', object: '1300', align: '64', slab: '8192', header: '0', ops: 'a8 f7 f8 a2 f9 f10 r a1' },
];

const STATE = (used: number, all: number) => (used === 0 ? 'empty' : used === all ? 'full' : 'partial');

/** One bar for each slab, to scale: header, slots and the bytes left over. */
function Slabs({ r, step, before, width }: { r: SlabResult; step: SlabStep; before: SlabStep | undefined; width: number }) {
  const { c } = useTheme();
  const row = 50;
  const left = 58;
  const px = (bytes: number) => (bytes / r.input.slab) * (width - left - 4);
  const old = new Set(before?.slabs.flatMap((s) => s.slots.filter((v) => v !== null)) ?? []);
  return (
    <Svg width={width} height={Math.max(1, step.slabs.length) * row}>
      {step.slabs.length ? null : (
        <SvgText x={width / 2} y={30} fontSize={13} textAnchor="middle" fill={c.text}>
          no slabs
        </SvgText>
      )}
      {step.slabs.map((s, k) => {
        const y = k * row + 6;
        const used = s.slots.filter((v) => v !== null).length;
        const start = left + px(r.input.header);
        return (
          <G key={s.name}>
            <SvgText x={0} y={y + 16} fontSize={13} fontWeight="700" fill={c.text}>
              {`Slab ${s.name}`}
            </SvgText>
            <SvgText x={0} y={y + 32} fontSize={11} fill={c.text}>
              {STATE(used, r.perSlab)}
            </SvgText>
            <Rect x={left} y={y} width={px(r.input.slab)} height={36} fill={c.warning} fillOpacity={0.22} stroke={c.textMuted} strokeWidth={1} />
            {r.input.header ? <Rect x={left} y={y} width={Math.max(2, px(r.input.header))} height={36} fill={c.text} fillOpacity={0.6} /> : null}
            {s.slots.map((v, i) => (
              <G key={i}>
                <Rect x={start + i * px(r.size)} y={y} width={px(r.size)} height={36} fill={c.card} />
                <Rect x={start + i * px(r.size)} y={y} width={px(r.size)} height={36} fill={v === null ? c.card : c.accent} fillOpacity={v === null ? 0 : 0.25} stroke={v !== null && !old.has(v) ? c.secondary : c.textMuted} strokeWidth={v !== null && !old.has(v) ? 3 : 1} />
                {v === null ? null : (
                  <SvgText x={start + (i + 0.5) * px(r.size)} y={y + 23} fontSize={px(r.size) < 20 ? 10 : 13} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {String(v)}
                  </SvgText>
                )}
              </G>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SlabLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSlab(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<SlabResult>(() => parseSlab(e0).values!);
  if (parsed.values && JSON.stringify(parsed.values.input) !== JSON.stringify(r.input)) setR(parsed.values);
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const { live } = step;
  const inSlabs = step.slabs.length * r.input.slab;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={key === 'ops' ? undefined : { flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} autoCapitalize="none" autoCorrect={false} testID={`sl-${key}`} />
    </View>
  );

  return (
    <Screen title="Slab allocator" subtitle="Kernels make the same kinds of objects all the time. A slab keeps slots of the right size." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`sl-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('object', 'Object (bytes)')}
              {field('align', 'Alignment')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('slab', 'Slab (bytes)')}
              {field('header', 'Header (bytes)')}
            </Row>
            {field('ops', 'What happens')}
            <T variant="caption" tone="muted">
              a5 = allocate five objects, f2 = free object 2, r = give empty slabs back (reap)
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After this step: ${step.slabs.map((x) => `slab ${x.name} holds ${x.slots.filter((v) => v !== null).join(', ') || 'nothing'}`).join('; ') || 'no slabs'}.`}
            >
              <Slabs r={r} step={step} before={r.steps[s.index - 1]} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="object" />
              <LegendItem color={c.secondary} mark="□" label="placed in this step" />
              <LegendItem color={c.text} mark="▮" label="header" />
              <LegendItem color={c.warning} mark="■" label="left over" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Bytes after this step</T>
            <MonoTable
              label="Memory of the slabs and of a buddy system for the same objects"
              header={['', 'slab', 'buddy']}
              rows={[
                ['each object takes', String(r.size), String(r.buddy)],
                [`${live} object${live === 1 ? '' : 's'}`, String(live * r.size), String(live * r.buddy)],
                ['memory held', String(inSlabs), String(live * r.buddy)],
              ]}
              testID="sl-table"
            />
            <T variant="caption" tone="muted">
              {`Each object needs ${r.input.object} bytes. The buddy column counts only the rounding up to ${r.buddy} bytes.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'objects in a slab\n  = ⌊(slab − header) / rounded size⌋'}
            </T>
            <T variant="small">There is one cache of slabs for each kind of object. All slots have the same size, so a free slot always fits and there is no external fragmentation inside a slab.</T>
            <T variant="small">Filling partly used slabs first lets other slabs become empty, and only a fully empty slab can go back.</T>
            <T variant="small">The slot freed last is used first: its bytes are probably still in the processor cache.</T>
            <T variant="caption" tone="faint">
              Linux uses SLUB, a simpler form of the same idea with one active slab for each processor. Per-processor lists, slab colouring and constructors are not shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="slaballoc" />
      </Stack>
    </Screen>
  );
}
