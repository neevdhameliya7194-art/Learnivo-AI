import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { MACROPROC_EXAMPLES, parseMacroProc, solveMacroProc, type MacroProcFields, type MacroProcResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const ROW = 22;

/** The expanded program; the lines made by the current call are marked. */
function Listing({ r, at }: { r: MacroProcResult; at: number }) {
  const { c } = useTheme();
  const call = r.calls[at];
  const wide = Math.max(300, 70 + Math.max(...r.output.map((o) => o.text.length)) * 8.6);
  return (
    <Svg width={wide} height={r.output.length * ROW + 4}>
      <G>
        {r.output.map((o, i) => {
          const now = call !== undefined && i >= call.from && i < call.to;
          const col = o.depth === 0 ? c.textMuted : o.depth === 1 ? c.accent : c.secondary;
          return (
            <G key={i}>
              {now ? <Rect x={30} y={i * ROW + 2} width={wide - 34} height={ROW} fill={c.warning} fillOpacity={0.2} /> : null}
              <Rect x={32} y={i * ROW + 4} width={5} height={ROW - 4} rx={2} fill={col} />
              <SvgText x={24} y={i * ROW + 17} fontSize={11} textAnchor="end" fill={c.text}>
                {String(i + 1)}
              </SvgText>
              <SvgText x={46} y={i * ROW + 17} fontSize={13} fontFamily="monospace" fontWeight={now ? '700' : '400'} fill={c.text}>
                {o.text}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = MACROPROC_EXAMPLES[0]!.fields;

export default function MacroProcLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MacroProcFields>(START);
  const parsed = parseMacroProc(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MacroProcResult>(() => solveMacroProc(parseMacroProc(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMacroProc(parsed.values));
  const r = last;
  const s = useStepper(Math.max(1, r.calls.length), JSON.stringify(r.input));
  const call = r.calls[s.index];

  return (
    <Screen title="Macro processor" subtitle="Write a piece of code once, use its name many times. The assembler copies it in before it starts." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MACROPROC_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`mac-example-${i}`} />
              ))}
            </Row>
            <Input label="Program with macros" value={t.text} onChangeText={(text) => setT({ text })} multiline numberOfLines={12} autoCorrect={false} autoCapitalize="none" testID="mac-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mac-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mac-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Pass 1: the two tables</T>
            <MonoTable label="Macro name table" header={['MNT', 'name', 'parameters', 'MDT line']} rows={r.input.macros.map((m, i) => [String(i + 1), m.name, m.params.map((p, k) => `#${k + 1}=&${p.name}`).join(' ') || 'none', String(m.start)])} testID="mac-mnt" />
            <MonoTable label="Macro definition table" header={['MDT', 'line']} rows={r.mdt.map((l, i) => [String(i + 1), l])} testID="mac-mdt" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Pass 2: the expanded program</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`Expanded program: ${r.output.map((o) => o.text).join('; ')}. Scroll sideways if it is wider than the screen.`}>
              <Listing r={r} at={s.index} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="0" label="your own line" />
              <LegendItem color={c.accent} mark="1" label="from a macro" />
              <LegendItem color={c.secondary} mark="2" label="from a macro in a macro" />
              <LegendItem color={c.warning} mark="■" label="made by this call" />
            </Row>
            <StepControls s={s} note={call ? call.note : 'The program calls no macro.'} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"MNT: name → where its body starts\nMDT: bodies with #1, #2, … and MEND\nALA: #1 = first argument, #2 = …"}
            </T>
            <T variant="small">{"A macro is not a subroutine. Its lines are copied in at every call before the program is assembled, so nothing jumps at run time, but the program gets longer each time."}</T>
            <T variant="small">{"Parameters are stored by number, so the second pass only has to look up a place in the list of arguments."}</T>
            <T variant="small">{"Pass 1 needs the whole program first, and then a macro may be used above its definition. A one-pass processor needs every definition before its first use."}</T>
            <T variant="small">{"The preprocessor of C works the same way with #define: it replaces text and knows nothing about types or values."}</T>
            <T variant="caption" tone="faint">
              {"No labels, no conditions (AIF, AGO) and no definitions inside definitions. Here the MDT holds the bodies and MEND; some books also store the line with the name, which makes the table one line longer for each macro."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="macroproc" />
      </Stack>
    </Screen>
  );
}
