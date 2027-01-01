import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseVtable, solveVtable, VTABLE_EXAMPLES, type VtResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { classes: string; pointer: string; object: string; method: string };

/** The object, its table and the slot that the call reads. */
function Lookup({ r, width }: { r: VtResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const table = r.tables.find((t) => t.name === r.input.object)!;
  const row = 28;
  const [bw, tx] = [84, 116];
  const rows = Math.max(1, table.slots.length);
  const H = 26 + rows * row + 8;
  return (
    <Svg width={w} height={Math.max(H, 90)}>
      <G>
        <SvgText x={4} y={16} fontSize={12} fill={c.text}>
          object
        </SvgText>
        <Rect x={4} y={26} width={bw} height={row} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={1.6} />
        <SvgText x={4 + bw / 2} y={45} fontSize={12} textAnchor="middle" fill={c.text}>
          table address
        </SvgText>
        <Rect x={4} y={26 + row} width={bw} height={row} fill="none" stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={4 + bw / 2} y={45 + row} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          its data
        </SvgText>
        <SvgText x={tx} y={16} fontSize={12} fill={c.text}>
          {`table of ${table.name}`}
        </SvgText>
        {table.slots.length ? (
          <G>
            <Line x1={4 + bw} x2={tx - 7} y1={40} y2={40} stroke={c.secondary} strokeWidth={2} />
            <Path d={`M${tx - 1},40 l-8,-5 v10 z`} fill={c.secondary} />
          </G>
        ) : (
          <SvgText x={tx} y={45} fontSize={12} fill={c.textMuted}>
            none: no virtual methods
          </SvgText>
        )}
        {table.slots.map((s, i) => {
          const hit = r.slot === i;
          return (
            <G key={s.method}>
              <Rect x={tx} y={26 + i * row} width={w - tx - 4} height={row} fill={c.accent} fillOpacity={hit ? 0.22 : 0} stroke={hit ? c.accent : c.textMuted} strokeWidth={hit ? 2.4 : 1} />
              <SvgText x={tx + 8} y={45 + i * row} fontSize={12} fontWeight="700" fill={c.text}>
                {String(i)}
              </SvgText>
              <SvgText x={tx + 26} y={45 + i * row} fontSize={12} fontWeight={hit ? '700' : '400'} fill={c.text}>
                {`${s.impl}::${s.method}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ classes: e.classes, pointer: e.pointer, object: e.object, method: e.method });
const START = pickFields(VTABLE_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseVtable(f.classes, f.pointer, f.object, f.method);
  return v.values ? { r: solveVtable(v.values) } : { error: v.error };
};
const HOW = { new: 'new', overrides: 'override', inherited: 'inherited' } as const;

export default function VtableLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VtResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const rows = r.tables.flatMap((t) => [...t.slots.map((s, i) => [t.name, String(i), `${s.impl}::${s.method}`, HOW[s.how]]), ...t.plain.map((p) => [t.name, '—', `${p.impl}::${p.method}`, 'not virtual'])]);

  return (
    <Screen title="Virtual tables: how a method is found" subtitle="The table a C++ compiler builds for each class, and what a call through a base pointer really does." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {VTABLE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`vt-example-${i}`} />
              ))}
            </Row>
            <Input label="Classes, one on each line: Name < Parent: methods" value={f.classes} onChangeText={(t) => setF({ ...f, classes: t })} multiline autoCapitalize="none" autoCorrect={false} testID="vt-classes" />
            <Row wrap gap={space.sm}>
              {(
                [
                  ['pointer', 'Pointer type'],
                  ['object', 'Object it points to'],
                  ['method', 'Method called'],
                ] as const
              ).map(([key, label]) => (
                <View key={key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} autoCapitalize="none" autoCorrect={false} testID={`vt-${key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="vt-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="vt-code">
              {`${r.input.pointer} *p = new ${r.input.object}();\np->${r.input.method}();`}
            </T>
            <T variant="h3" testID="vt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The object holds the address of the table of ${r.input.object}. ${r.slot === null ? 'This call does not read the table.' : `The call reads slot ${r.slot}.`}`}
              style={{ alignItems: 'center' }}
            >
              <Lookup r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="→" label="address kept in every object" />
              <LegendItem color={c.accent} mark="□" label={r.slot === null ? 'slot read by a call (none here)' : 'slot this call reads'} />
            </Row>
            {r.working.map((t, i) => (
              <T key={i} variant="small" testID={`vt-work-${i}`}>{`${i + 1}. ${t}`}</T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every table</T>
            <MonoTable label="Virtual tables of all classes" header={['Class', 'Slot', 'Code', '']} rows={rows} testID="vt-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'new virtual method → next free slot\noverride → same slot, new code'}
            </T>
            <T variant="small">{'A method keeps its slot number in every class below. That is why one piece of machine code works for objects of classes written later.'}</T>
            <T variant="small">{'Each class has one table, shared by its objects. Each object pays one pointer. A virtual call costs two extra memory reads, and the compiler usually cannot paste the method’s code in place.'}</T>
            <T variant="small">{'In Java and Python ordinary methods behave as virtual without the word. In C++ you have to ask for it.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one parent for each class, no overloads, 8-byte pointers. Real tables also hold type information and destructors, several parents need several tables, and a compiler may skip the lookup when it can prove the object’s class.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vtable" />
      </Stack>
    </Screen>
  );
}
