import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseMicro, solveMicro, type MicroResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  fields: string;
  conditions: string;
  words: string;
  none: boolean;
}

const EXAMPLES: Example[] = [
  { label: 'Four fields', fields: 'ALU: 12, Bus: 7, Mem: 3, Shift: 4', conditions: '4', words: '256', none: true },
  { label: 'Powers of two', fields: 'A: 8, B: 4, C: 3', conditions: '1', words: '1024', none: false },
  { label: 'Many small fields', fields: 'R1: 2, R2: 2, R3: 2, R4: 2, R5: 2, ALU: 16', conditions: '8', words: '512', none: true },
];

interface Seg {
  label: string;
  bits: number;
  colour: string;
}

/** One bar per format; each field is a block as wide as its bits. */
function FormatBars({ r, width }: { r: MicroResult; width: number }) {
  const { c } = useTheme();
  const fieldColour = (i: number) => (i % 2 ? c.secondary : c.accent);
  const tail = (): Seg[] => [
    ...(r.condBits ? [{ label: 'Cond', bits: r.condBits, colour: c.warning }] : []),
    { label: 'Next addr', bits: r.addrBits, colour: c.danger },
  ];
  const bars: { title: string; total: number; segs: Seg[] }[] = [
    { title: `Horizontal: ${r.horizontal} bits`, total: r.horizontal, segs: [...r.rows.map((f, i) => ({ label: f.name, bits: f.signals, colour: fieldColour(i) })), ...tail()] },
    { title: `Vertical (encoded): ${r.vertical} bits`, total: r.vertical, segs: [...r.rows.filter((f) => f.bits > 0).map((f, i) => ({ label: f.name, bits: f.bits, colour: fieldColour(i) })), ...tail()] },
  ];
  const scale = (width - 8) / Math.max(r.horizontal, 1);
  const h = 150;
  return (
    <Svg width={width} height={h}>
      {bars.map((b, k) => {
        const y = 22 + k * 72;
        let x = 4;
        return (
          <G key={b.title}>
            <SvgText x={4} y={y - 6} fontSize={12} fontWeight="bold" fill={c.text}>
              {b.title}
            </SvgText>
            {b.segs.map((sg, i) => {
              const w = sg.bits * scale;
              const x0 = x;
              x += w;
              const text = w > 44 ? `${sg.label} ${sg.bits}` : w > 14 ? String(sg.bits) : '';
              return (
                <G key={`${sg.label}-${i}`}>
                  <Rect x={x0} y={y} width={Math.max(w - 1, 1)} height={36} fill={c.card} />
                  <Rect x={x0} y={y} width={Math.max(w - 1, 1)} height={36} fill={sg.colour} fillOpacity={0.25} stroke={sg.colour} strokeWidth={1.5} />
                  {text ? (
                    <SvgText x={x0 + w / 2} y={y + 23} fontSize={11} fill={c.text} textAnchor="middle">
                      {text}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function MicroinstrLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [fields, setFields] = useState(e0.fields);
  const [conditions, setConditions] = useState(e0.conditions);
  const [words, setWords] = useState(e0.words);
  const [none, setNone] = useState(e0.none);
  const [width, setWidth] = useState(320);
  const parsed = parseMicro(fields, conditions, words, none);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MicroResult>(() => solveMicro(parseMicro(e0.fields, e0.conditions, e0.words, e0.none).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMicro(parsed.values));
  const r = last;

  return (
    <Screen title="Microinstruction formats" subtitle="How wide is a control word? Compare horizontal microinstructions, one bit per signal, with vertical ones that encode each field." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={fields === e.fields && conditions === e.conditions && words === e.words && none === e.none}
                  onPress={() => {
                    setFields(e.fields);
                    setConditions(e.conditions);
                    setWords(e.words);
                    setNone(e.none);
                  }}
                  testID={`mi-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Fields of mutually exclusive signals (name: how many)" value={fields} onChangeText={setFields} autoCapitalize="none" autoCorrect={false} testID="mi-fields" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Branch conditions" value={conditions} onChangeText={setConditions} keyboardType="number-pad" testID="mi-conditions" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Control memory words" value={words} onChangeText={setWords} keyboardType="number-pad" testID="mi-words" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label='Keep a "no signal" code' selected={none} onPress={() => setNone(true)} testID="mi-none-yes" />
              <Chip label="Every code is a signal" selected={!none} onPress={() => setNone(false)} testID="mi-none-no" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mi-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two control words</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Horizontal word ${r.horizontal} bits, vertical word ${r.vertical} bits: ${r.rows.map((f) => `${f.name} ${f.signals} bits or ${f.bits} encoded`).join(', ')}, condition ${r.condBits} bits, next address ${r.addrBits} bits.`}
            >
              <FormatBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="F" label="Signal fields (alternating colours)" />
              <LegendItem color={c.warning} mark="C" label="Condition select" />
              <LegendItem color={c.danger} mark="A" label="Next address" />
            </Row>
            <MonoTable
              label="Bits in each field"
              header={['Field', 'Signals', 'Horiz.', 'Encoded', 'Codes']}
              rows={[
                ...r.rows.map((f) => [f.name, String(f.signals), String(f.signals), String(f.bits), String(f.codes)]),
                ['Condition', String(r.input.conditions), String(r.condBits), String(r.condBits), String(2 ** r.condBits)],
                ['Next addr', String(r.input.words), String(r.addrBits), String(r.addrBits), String(2 ** r.addrBits)],
                ['Total', String(r.signals), String(r.horizontal), String(r.vertical), '—'],
              ]}
              testID="mi-table"
            />
            <Stack gap={2}>
              {r.rows.map((f) => (
                <T key={f.name} variant="small" testID={`mi-note-${f.name}`}>
                  {f.note}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Horizontal: one bit per control signal, so any signals can be on together and no decoder is needed. Wide words, fast, much parallelism.'}</T>
            <T variant="small">{'Vertical: each field of k signals that are never on together becomes a binary code of ⌈log₂(k + 1)⌉ bits (one code means "none"), decoded in hardware. Narrow words, an extra decoder delay, less parallelism.'}</T>
            <T variant="small">{'Both need a condition-select field of ⌈log₂ conditions⌉ bits and a next-address field of ⌈log₂ words⌉ bits. Control memory = words × word width.'}</T>
            <T variant="caption" tone="faint">
              {'Signals within a field are assumed never to be needed at the same time. Some textbooks do not keep a "none" code; switch it off to see ⌈log₂ k⌉. Real designs also add mode bits and fields for constants.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="micro" />
      </Stack>
    </Screen>
  );
}
