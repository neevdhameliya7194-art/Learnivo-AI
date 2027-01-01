import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { SHADOW_EXAMPLES, parseShadow, solveShadow, type ShadowFields, type ShadowResult, type ShadowStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const LINE = 26;

/** Shadow table on the left, disk blocks in the middle, current table on the right. */
function Tables({ step }: { step: ShadowStep }) {
  const { c } = useTheme();
  const n = step.shadow.length;
  const tableTop = 30 + (n * LINE) / 2;
  const row = (i: number) => tableTop + i * LINE;
  const block = (b: number) => 30 + (b - 1) * LINE;
  const mid = (LINE - 4) / 2;
  return (
    <Svg width={300} height={36 + 2 * n * LINE}>
      <G>
        <SvgText x={2} y={tableTop - 10} fontSize={12} fontWeight="700" fill={c.text}>
          shadow
        </SvgText>
        <SvgText x={150} y={18} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          disk blocks
        </SvgText>
        <SvgText x={298} y={tableTop - 10} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
          current
        </SvgText>
        {step.shadow.map((b, i) => (
          <Line key={`s${i}`} x1={54} y1={row(i) + mid} x2={106} y2={block(b) + mid} stroke={c.secondary} strokeWidth={2} />
        ))}
        {step.current.map((b, i) => (
          <Line key={`c${i}`} x1={246} y1={row(i) + mid} x2={194} y2={block(b) + mid} stroke={c.accent} strokeWidth={b === step.shadow[i] ? 1.5 : 3.5} />
        ))}
        {step.shadow.map((_, i) => (
          <G key={i}>
            <Rect x={2} y={row(i)} width={52} height={LINE - 4} rx={4} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={1.2} />
            <SvgText x={28} y={row(i) + 15} fontSize={12} textAnchor="middle" fill={c.text}>
              {`page ${i + 1}`}
            </SvgText>
            <Rect x={246} y={row(i)} width={52} height={LINE - 4} rx={4} fill={c.accent} fillOpacity={0.18} stroke={c.accent} strokeWidth={1.2} />
            <SvgText x={272} y={row(i) + 15} fontSize={12} textAnchor="middle" fill={c.text}>
              {`page ${i + 1}`}
            </SvgText>
          </G>
        ))}
        {step.blocks.map((v, i) => {
          const used = step.shadow.includes(i + 1) || step.current.includes(i + 1);
          return (
            <G key={i}>
              <Rect x={106} y={block(i + 1)} width={88} height={LINE - 4} rx={4} fill={c.card} stroke={step.wrote === i + 1 ? c.warning : c.textMuted} strokeWidth={step.wrote === i + 1 ? 3.5 : 1.2} strokeDasharray={used ? undefined : '4 3'} />
              <SvgText x={150} y={block(i + 1) + 15} fontSize={12} textAnchor="middle" fill={c.text}>
                {used ? `${i + 1}:  ${v}` : `${i + 1}:  free`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = SHADOW_EXAMPLES[0]!.fields;

export default function ShadowPagingLab() {
  const { c } = useTheme();
  const [t, setT] = useState<ShadowFields>(START);
  const parsed = parseShadow(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ShadowResult>(() => solveShadow(parseShadow(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveShadow(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const values = (table: number[]) => table.map((b) => step.blocks[b - 1]).join(', ');
  const n = r.input.pages.length;

  return (
    <Screen title="Shadow paging" subtitle="Keep the old pages until the new ones are complete. Then switch in one write." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SHADOW_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`shp-example-${i}`} />
              ))}
            </Row>
            <Input label="What pages 1, 2, 3… hold at the start" value={t.pages} onChangeText={(v) => setT({ ...t, pages: v })} autoCorrect={false} testID="shp-pages" />
            <Input label="Steps: page=value, commit, crash" value={t.ops} onChangeText={(v) => setT({ ...t, ops: v })} autoCapitalize="none" autoCorrect={false} testID="shp-ops" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="shp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3">{step.title}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Shadow table: ${step.shadow.map((b, i) => `page ${i + 1} in block ${b}`).join(', ')}. Current table: ${step.current.map((b, i) => `page ${i + 1} in block ${b}`).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Tables step={step} />
            </View>
            <StepControls s={s} note={step.note} />
            <T variant="small" testID="shp-sees">
              {`The transaction sees ${values(step.current)}. After a crash you would get ${values(step.shadow)}.`}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="shadow table: last commit" />
              <LegendItem color={c.accent} mark="—" label="current table" />
              <LegendItem color={c.warning} mark="□" label="block just written" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="shp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="shp-order">
              {`At the end ${r.inOrder} of ${n - 1} neighbouring pages still sit in neighbouring blocks. At the start all of them did.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Order matters at commit: first the new pages, then the new table, and the root pointer last. That last write is all or nothing.'}</T>
            <T variant="small">{'No log, no undo and no redo. The price: pages drift apart on the disk, old blocks have to be collected, and every commit writes a page table.'}</T>
            <T variant="small">{'It is hard to use with many transactions at once, so most databases keep a log instead. The idea lives on in copy-on-write file systems such as ZFS and Btrfs.'}</T>
            <T variant="caption" tone="faint">
              {'One transaction at a time, one value on each page, and the disk itself never fails. A new version takes the free block with the smallest number.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shadowpg" />
      </Stack>
    </Screen>
  );
}
