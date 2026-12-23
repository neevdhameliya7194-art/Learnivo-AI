import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSlotted, type SlottedResult, type SlottedStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { size: '1000', header: '20', slot: '4' };
const EXAMPLES = [
  { label: 'Holes and compaction', ...BASE, ops: 'i200 i300 i150 d2 i250 u1:120 i180' },
  { label: 'Growing records', ...BASE, ops: 'i200 i200 i200 u1:260 u2:300 u3:500' },
  { label: 'Page is full', ...BASE, ops: 'i400 i400 i200 d1 i200 i190 i100' },
];

/** The page to scale: directory from the left, records from the right, the slot numbers on the records. */
function PageBar({ r, step, before, width }: { r: SlottedResult; step: SlottedStep; before: SlottedStep | undefined; width: number }) {
  const { c } = useTheme();
  const px = (bytes: number) => 2 + (bytes / r.input.size) * (width - 4);
  const top = 46;
  const h = 58;
  return (
    <Svg width={width} height={128}>
      <Rect x={px(0)} y={top} width={px(r.input.size) - px(0)} height={h} fill={c.warning} fillOpacity={0.3} />
      <Rect x={px(step.from)} y={top} width={px(step.to) - px(step.from)} height={h} fill={c.card} />
      <Rect x={px(0)} y={top} width={px(r.input.header) - px(0)} height={h} fill={c.text} fillOpacity={0.65} />
      <Rect x={px(r.input.header)} y={top} width={px(step.from) - px(r.input.header)} height={h} fill={c.card} />
      <Rect x={px(r.input.header)} y={top} width={px(step.from) - px(r.input.header)} height={h} fill={c.secondary} fillOpacity={0.5} />
      {step.slots.map((s, i) => {
        if (!s) return null;
        const was = before?.slots[i];
        const moved = !was || was.at !== s.at || was.len !== s.len;
        const w = px(s.at + s.len) - px(s.at);
        const mid = px(s.at) + w / 2;
        const from = px(r.input.header + (i + 0.5) * r.input.slot);
        const y = 34 - (i % 4) * 8;
        return (
          <G key={i}>
            <Line x1={from} y1={top} x2={from} y2={y} stroke={c.textMuted} strokeWidth={1} />
            <Line x1={from} y1={y} x2={mid} y2={y} stroke={c.textMuted} strokeWidth={1} />
            <Line x1={mid} y1={y} x2={mid} y2={top} stroke={c.textMuted} strokeWidth={1} />
            <Rect x={px(s.at)} y={top} width={w} height={h} fill={c.card} />
            <Rect x={px(s.at)} y={top} width={w} height={h} fill={c.accent} fillOpacity={0.25} stroke={moved ? c.secondary : c.textMuted} strokeWidth={moved ? 3 : 1} />
            {w > 9 ? (
              <SvgText x={mid} y={top + (w > 30 ? 26 : 34)} fontSize={w > 18 ? 15 : 11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(i + 1)}
              </SvgText>
            ) : null}
            {w > 30 ? (
              <SvgText x={mid} y={top + 44} fontSize={11} textAnchor="middle" fill={c.text}>
                {`${s.len} B`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      <Rect x={px(0)} y={top} width={px(r.input.size) - px(0)} height={h} fill="none" stroke={c.text} strokeWidth={1.5} />
      <SvgText x={2} y={121} fontSize={11} fill={c.text}>
        byte 0
      </SvgText>
      <SvgText x={width - 2} y={121} fontSize={11} textAnchor="end" fill={c.text}>
        {String(r.input.size)}
      </SvgText>
    </Svg>
  );
}

export default function SlottedPageLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSlotted(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<SlottedResult>(() => parseSlotted(e0).values!);
  if (parsed.values && JSON.stringify(parsed.values.input) !== JSON.stringify(r.input)) setR(parsed.values);
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={key === 'ops' ? undefined : { flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} autoCapitalize="none" autoCorrect={false} testID={`sp-${key}`} />
    </View>
  );

  return (
    <Screen title="Slotted page" subtitle="Rows grow, shrink and disappear. A directory keeps them easy to find." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`sp-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('size', 'Page (bytes)')}
              {field('header', 'Header')}
              {field('slot', 'One slot')}
            </Row>
            {field('ops', 'What happens')}
            <T variant="caption" tone="muted">
              i200 = insert 200 bytes, d2 = delete slot 2, u3:150 = update slot 3 to 150 bytes, c = compact
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The page after this step: ${step.slots.map((x, i) => (x ? `slot ${i + 1} points to ${x.len} bytes at byte ${x.at}` : `slot ${i + 1} is empty`)).join('; ') || 'no slots'}. Free from byte ${step.from} to ${step.to}.`}
            >
              <PageBar r={r} step={step} before={r.steps[s.index - 1]} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.text} mark="■" label="header" />
              <LegendItem color={c.secondary} mark="■" label="slot directory" />
              <LegendItem color={c.accent} mark="■" label="record" />
              <LegendItem color={c.secondary} mark="□" label="written or moved now" />
              <LegendItem color={c.warning} mark="■" label="hole" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The slot directory now</T>
            <MonoTable
              label="Slot directory"
              header={['slot', 'starts at', 'length']}
              rows={step.slots.length ? step.slots.map((x, i) => [String(i + 1), x ? String(x.at) : 'empty', x ? String(x.len) : '–']) : [['–', '–', '–']]}
              testID="sp-table"
            />
            <T variant="small" testID="sp-free">
              {`Free piece: ${step.to} − ${step.from} = ${step.to - step.from} bytes. Holes: ${step.holes} bytes.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">An index stores (page number, slot number) for a row, not its byte. So a row can move inside its page and no index has to change.</T>
            <T variant="small">The directory grows from the front and the records from the back. The page is full when they meet and there are no holes left.</T>
            <T variant="small">Deleting only empties a slot. The bytes become useful again when the page is compacted.</T>
            <T variant="small">A deleted slot in the middle cannot be removed, because the numbers after it would change.</T>
            <T variant="caption" tone="faint">
              Real systems differ in details: PostgreSQL keeps old versions of a row until VACUUM, and starts records at multiples of 8 bytes. A row that moves to another page leaves a forwarding address or gets new index entries; that is not shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="slotpage" />
      </Stack>
    </Screen>
  );
}
