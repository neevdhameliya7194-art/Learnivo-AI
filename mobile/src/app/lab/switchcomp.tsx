import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { SWITCH_EXAMPLES, parseSwitch, solveSwitch, type SwitchFields, type SwitchGroup, type SwitchResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const show = (v: number) => String(v).replace('-', '−');
const MAX_SLOTS = 60;

/** The sorted cases, with the part still possible tinted and the one being compared outlined. */
function Search({ r, step }: { r: SwitchResult; step: number }) {
  const { c } = useTheme();
  const probe = r.search[step]!;
  const w = Math.min(46, 292 / r.sorted.length);
  const small = w < 30;
  return (
    <Svg width={300} height={44}>
      <G>
        {r.sorted.map((v, i) => {
          const live = i >= probe.from && i <= probe.to;
          const mid = v === probe.against;
          return (
            <G key={v}>
              <Rect x={4 + i * w} y={6} width={w - 3} height={32} rx={4} fill={mid ? c.accent : c.secondary} fillOpacity={mid ? 1 : live ? 0.25 : 0} stroke={mid ? c.accent : c.textMuted} strokeWidth={1.2} strokeDasharray={live ? undefined : '3 3'} />
              <SvgText x={4 + i * w + (w - 3) / 2} y={26} fontSize={small ? 9 : 12} fontWeight={mid ? '700' : '400'} textAnchor="middle" fill={mid ? c.accentText : c.text}>
                {show(v)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** One jump table: a slot for every value, filled when it belongs to a case. */
function Slots({ group, value }: { group: SwitchGroup; value: number }) {
  const { c } = useTheme();
  const low = group.cases[0]!;
  const w = 40;
  return (
    <Svg width={group.slots * w + 6} height={62}>
      <G>
        {Array.from({ length: group.slots }, (_, i) => {
          const has = group.cases.includes(low + i);
          const here = low + i === value;
          return (
            <G key={i}>
              <Rect x={3 + i * w} y={4} width={w - 3} height={30} rx={4} fill={has ? c.accent : c.card} fillOpacity={has ? 0.2 : 0} stroke={here ? c.warning : has ? c.accent : c.textMuted} strokeWidth={here ? 3.5 : 1.2} strokeDasharray={has || here ? undefined : '3 3'} />
              <SvgText x={3 + i * w + (w - 3) / 2} y={23} fontSize={11} fontWeight={has ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {has ? show(low + i) : 'def'}
              </SvgText>
              <SvgText x={3 + i * w + (w - 3) / 2} y={51} fontSize={11} textAnchor="middle" fill={c.text}>
                {i}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = SWITCH_EXAMPLES[0]!.fields;

export default function SwitchLab() {
  const { c } = useTheme();
  const [t, setT] = useState<SwitchFields>(START);
  const parsed = parseSwitch(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SwitchResult>(() => solveSwitch(parseSwitch(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSwitch(parsed.values));
  const r = last;
  const { value, density, cases } = r.input;
  const s = useStepper(r.search.length, JSON.stringify(r.input));
  const probe = r.search[s.index]!;
  const v = show(value);
  const note = probe.outcome === 'equal' ? `${v} = ${show(probe.against)}: found after ${s.index + 1} ${s.index ? 'tests' : 'test'}.` : `${v} is ${probe.outcome} than ${show(probe.against)}. ${s.index === r.search.length - 1 ? 'No case is left, so it is the default.' : `Go on with the ${probe.outcome === 'less' ? 'smaller' : 'larger'} cases.`}`;
  const low = r.sorted[0]!;
  const tables = r.groups.filter((g) => g.table);
  const slotsUsed = tables.reduce((a, g) => a + g.slots, 0);
  const whole: SwitchGroup = { cases: r.sorted, table: true, slots: r.slots };
  const table = (g: SwitchGroup, label: string) =>
    g.slots > MAX_SLOTS ? (
      <T variant="small" tone="muted">{`${g.slots} slots are too many to draw.`}</T>
    ) : (
      <ScrollView horizontal tabIndex={0} accessibilityRole="image" accessibilityLabel={`${label}: ${g.slots} slots, ${g.cases.length} with a case. Scroll sideways if it is wider than the screen.`}>
        <Slots group={g} value={value} />
      </ScrollView>
    );

  return (
    <Screen title="Compiling a switch" subtitle="The same source code, three kinds of machine code." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SWITCH_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`swc-example-${i}`} />
              ))}
            </Row>
            <Input label="Cases, in the order written" value={t.cases} onChangeText={(x) => setT({ ...t, cases: x })} autoCorrect={false} testID="swc-cases" />
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Value to look up" value={t.value} onChangeText={(x) => setT({ ...t, value: x })} autoCorrect={false} testID="swc-value" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Table at least … % full" value={t.density} onChangeText={(x) => setT({ ...t, density: x })} keyboardType="number-pad" testID="swc-density" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="swc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="swc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable label="Tests for each method" header={['Method', 'Now', 'Worst', 'Slots']} rows={[['chain', String(r.chain), String(r.chainWorst), '0'], ['search', String(r.search.length), String(r.searchWorst), '0'], ['table', '1', '1', String(r.slots)]]} testID="swc-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Binary search</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Sorted cases ${r.sorted.map(show).join(', ')}. Comparing with ${show(probe.against)}.`} style={{ alignItems: 'center' }}>
              <Search r={r} step={s.index} />
            </View>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One jump table</T>
            {table(whole, 'Jump table')}
            <T variant="small" testID="swc-slot">
              {r.slot === null ? `${v} lies outside ${show(low)} to ${show(r.sorted.at(-1)!)}, so the range test sends it to the default at once.` : `Slot = ${v} − ${low < 0 ? `(${show(low)})` : low} = ${r.slot}. ${r.found ? `The table sends it straight to case ${v}.` : 'That slot is a gap, so it leads to the default.'}`}
            </T>
            <T variant="small" testID="swc-fill">
              {`${cases.length} of ${r.slots} slots are filled: ${Number(r.fill.toPrecision(3))}%. ${r.tableAllowed ? 'That is full enough for a table.' : cases.length < 4 ? 'With fewer than 4 cases a table is not worth it.' : `The limit is ${density}%, so one table for everything is refused.`}`}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="slot with a case" />
              <LegendItem color={c.warning} mark="□" label="slot of your value" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Splitting into groups</T>
            <T variant="small" testID="swc-groups">
              {tables.length ? `Fewest groups: ${r.groups.length}. ${tables.length} ${tables.length === 1 ? 'is a table' : 'are tables'} with ${slotsUsed} slots together. ${r.groups.length === 1 ? 'No search is needed.' : 'A short binary search picks the group.'}` : 'No part of these cases is dense enough for a table, so every case stays on its own in the binary search.'}
            </T>
            {r.groups.length > 1 && tables.length ? r.groups.map((g) => (g.table ? <View key={g.cases[0]}>{table(g, 'Table')}</View> : <T key={g.cases[0]} variant="small">{`Single case ${show(g.cases[0]!)}`}</T>)) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'i = value − smallest\nif i > largest − smallest (unsigned): default\njump to table[i]'}
            </T>
            <T variant="small">{'One unsigned comparison checks both ends: a value below the smallest turns into a very large number.'}</T>
            <T variant="small">{'A table trades memory for speed: the time is the same for every case. A chain is best for two or three cases, or when the first one is nearly always right.'}</T>
            <T variant="caption" tone="faint">
              {'Tables need at least 4 cases here. The limits differ between compilers. Real processors also guess jumps ahead of time, so fewer tests are not always faster.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="switchcomp" />
      </Stack>
    </Screen>
  );
}
