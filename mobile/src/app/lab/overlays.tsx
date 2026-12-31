import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { OVERLAY_EXAMPLES, overlayPath, parseOverlays, solveOverlays, type OverlayFields, type OverlayResult, type OverlayStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BOX = 75;

/** The tree of modules. Those in memory are filled, and the ones just read have a thick edge. */
function Tree({ r, step }: { r: OverlayResult; step: OverlayStep }) {
  const { c } = useTheme();
  const { modules } = r.input;
  const depth = modules.map((_, i) => overlayPath(modules, i).length - 1);
  // Leaves take the next free column; a caller sits in the middle of what it calls.
  const x: number[] = [];
  let column = 0;
  const place = (i: number): number => {
    const kids = modules.flatMap((m, k) => (m.parent === i ? [k] : []));
    if (!kids.length) x[i] = column++;
    else {
      const at = kids.map(place);
      x[i] = (at[0]! + at.at(-1)!) / 2;
    }
    return x[i]!;
  };
  place(0);
  const X = (i: number) => 4 + x[i]! * (BOX + 8);
  const Y = (i: number) => 6 + depth[i]! * 62;
  return (
    <Svg width={column * (BOX + 8)} height={Math.max(...depth) * 62 + 50}>
      <G>
        {modules.map((m, i) => (m.parent < 0 ? null : <Line key={m.name} x1={X(m.parent) + BOX / 2} y1={Y(m.parent) + 38} x2={X(i) + BOX / 2} y2={Y(i)} stroke={c.textMuted} strokeWidth={1.5} />))}
        {modules.map((m, i) => {
          const here = step.memory.includes(i);
          return (
            <G key={m.name}>
              <Rect x={X(i)} y={Y(i)} width={BOX} height={38} rx={7} fill={here ? c.accent : c.card} stroke={step.loaded.includes(i) ? c.warning : here ? c.accent : c.textMuted} strokeWidth={step.loaded.includes(i) ? 4 : 1.5} />
              <SvgText x={X(i) + BOX / 2} y={Y(i) + 17} fontSize={12} fontWeight="700" textAnchor="middle" fill={here ? c.accentText : c.text}>
                {m.name}
              </SvgText>
              <SvgText x={X(i) + BOX / 2} y={Y(i) + 31} fontSize={11} textAnchor="middle" fill={here ? c.accentText : c.text}>
                {`${m.size} KB`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** Memory from address 0 at the left to the smallest size that is enough. */
function Memory({ r, step }: { r: OverlayResult; step: OverlayStep }) {
  const { c } = useTheme();
  const X = (v: number) => 4 + (v / r.need) * 292;
  const top = step.memory.at(-1)!;
  const used = r.start[top]! + r.input.modules[top]!.size;
  return (
    <Svg width={300} height={68}>
      <G>
        <Rect x={4} y={6} width={292} height={36} fill="none" stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 3" />
        {r.input.driver ? <Rect x={4} y={6} width={X(r.input.driver) - 4} height={36} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1} /> : null}
        {step.memory.map((i) => {
          const w = X(r.start[i]! + r.input.modules[i]!.size) - X(r.start[i]!);
          const { name } = r.input.modules[i]!;
          return (
            <G key={name}>
              <Rect x={X(r.start[i]!)} y={6} width={w} height={36} fill={c.accent} stroke={c.card} strokeWidth={1.5} />
              {w > name.length * 8 + 4 ? (
                <SvgText x={X(r.start[i]!) + w / 2} y={28} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.accentText}>
                  {name}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <SvgText x={4} y={59} fontSize={11} fill={c.text}>
          {`0 · ${used} KB in use`}
        </SvgText>
        <SvgText x={296} y={59} fontSize={11} textAnchor="end" fill={c.text}>
          {`${r.need} KB`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = OVERLAY_EXAMPLES[0]!.fields;

export default function OverlaysLab() {
  const { c } = useTheme();
  const [t, setT] = useState<OverlayFields>(START);
  const parsed = parseOverlays(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OverlayResult>(() => solveOverlays(parseOverlays(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOverlays(parsed.values));
  const r = last;
  const { modules, driver } = r.input;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const names = step.memory.map((i) => modules[i]!.name).join(', ');

  return (
    <Screen title="Overlays" subtitle="Run a program that is larger than memory by letting its parts take turns." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {OVERLAY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`ovl-example-${i}`} />
              ))}
            </Row>
            <Input label="Modules: name, size in KB, called by" value={t.tree} onChangeText={(v) => setT({ ...t, tree: v })} multiline autoCapitalize="none" autoCorrect={false} testID="ovl-tree" />
            <Input label="Calls, in order" value={t.calls} onChangeText={(v) => setT({ ...t, calls: v })} autoCapitalize="none" autoCorrect={false} testID="ovl-calls" />
            <Input label="Overlay driver (KB)" value={t.driver} onChangeText={(v) => setT({ ...t, driver: v })} keyboardType="number-pad" testID="ovl-driver" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ovl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ovl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <ScrollView horizontal tabIndex={0} accessibilityRole="image" accessibilityLabel={`Tree of ${modules.length} modules. In memory: ${names}. Scroll sideways if it is wider than the screen.`}>
              <Tree r={r} step={step} />
            </ScrollView>
            <View accessible accessibilityRole="image" accessibilityLabel={`Memory: ${driver ? 'overlay driver, ' : ''}${names}.`} style={{ alignItems: 'center' }}>
              <Memory r={r} step={step} />
            </View>
            <StepControls s={s} note={step.note} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="in memory" />
              <LegendItem color={c.warning} mark="□" label="just read from disk" />
              {driver ? <LegendItem color={c.secondary} mark="■" label="overlay driver" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where each module goes</T>
            <T variant="small">Modules with the same start address take turns.</T>
            <MonoTable label="Addresses of the modules in KB" header={['Module', 'Start', 'End']} rows={modules.map((m, i) => [m.name, String(r.start[i]), String(r.start[i]! + m.size)])} testID="ovl-table" />
            <T variant="small" testID="ovl-read">
              {`This run reads ${r.read} KB from disk. Loading everything once would read ${r.total - driver} KB.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Smallest memory = overlay driver + longest path from the root to a leaf. Modules side by side in the tree must never need each other.'}</T>
            <T variant="small">{'The programmer had to design the tree by hand. Virtual memory does the same job for any program, page by page, without being asked.'}</T>
            <T variant="small">{'The price is time: two modules that call for the same place in turn are read again and again.'}</T>
            <T variant="caption" tone="faint">
              {'Whole modules only, one copy of the program, no data written back to disk. After a call the module stays until something is read over it.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="overlays" />
      </Stack>
    </Screen>
  );
}
