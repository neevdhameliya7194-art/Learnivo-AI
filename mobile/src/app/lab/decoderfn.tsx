import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseDecoderFn, solveDecoderFn, type DecoderFnResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { n: string; fns: string; test: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Full adder: sum and carry', f: { n: '3', fns: '1 2 4 7; 3 5 6 7', test: '011' } },
  { label: 'Big function: NOR is cheaper', f: { n: '3', fns: '0 1 2 3 5 6', test: '100' } },
  { label: 'Full subtractor', f: { n: '3', fns: '1 2 4 7; 1 2 3 7', test: '010' } },
  { label: '4-to-16: prime numbers', f: { n: '4', fns: '2 3 5 7 11 13', test: '1011' } },
];

/** The decoder on the left, its outputs, and a gate for every function on the right. */
function DecoderPicture({ r, width, colors }: { r: DecoderFnResult; width: number; colors: string[] }) {
  const { c } = useTheme();
  const size = 2 ** r.input.n;
  const w = Math.min(Math.max(width, 280), 480);
  const dy = size > 8 ? 17 : 24;
  const top = 18;
  const h = top + size * dy + 12;
  const boxX = 34;
  const boxW = 60;
  const outX = boxX + boxW;
  const gateX = w - 120;
  const gateW = 46;
  const fns = r.outs.length;
  const gateY = (i: number) => top + ((i + 0.5) * size * dy) / fns;
  const test = r.input.test;
  return (
    <Svg width={w} height={h}>
      <Rect x={boxX} y={top - 6} width={boxW} height={size * dy + 4} rx={6} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} />
      <SvgText x={boxX + boxW / 2} y={top + 8} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`${r.input.n}-to-${size}`}
      </SvgText>
      {r.vars.map((v, i) => (
        <G key={v}>
          <Line x1={6} y1={top + 28 + i * 18} x2={boxX} y2={top + 28 + i * 18} stroke={c.text} strokeWidth={1} />
          <SvgText x={4} y={top + 24 + i * 18} fontSize={10} fill={c.text}>
            {`${v}=${r.testBits[i]}`}
          </SvgText>
        </G>
      ))}
      {Array.from({ length: size }, (_, k) => {
        const y = top + k * dy + dy / 2 - 2;
        const on = k === test;
        return (
          <G key={k}>
            <SvgText x={outX - 4} y={y + 3} fontSize={9} textAnchor="end" fill={c.text} fontWeight={on ? 'bold' : 'normal'}>
              {`D${k}`}
            </SvgText>
            <Line x1={outX} y1={y} x2={outX + 14} y2={y} stroke={on ? c.accent : c.textMuted} strokeWidth={on ? 3 : 1} />
            {r.outs.map((o, i) =>
              o.uses.includes(k) ? <Line key={i} x1={outX + 14} y1={y} x2={gateX} y2={gateY(i) - 8 + (8 * o.uses.indexOf(k)) / Math.max(1, o.uses.length - 1) * 2} stroke={colors[i]!} strokeWidth={on ? 2.5 : 1.2} strokeOpacity={on ? 1 : 0.75} /> : null,
            )}
          </G>
        );
      })}
      {r.outs.map((o, i) => {
        const y = gateY(i);
        const label = o.gate === 'one' ? '1' : o.gate === 'wire' ? 'wire' : o.gate;
        return (
          <G key={o.name}>
            <Rect x={gateX} y={y - 14} width={gateW} height={28} rx={8} fill={colors[i]!} fillOpacity={0.22} stroke={colors[i]!} strokeWidth={1.5} />
            <SvgText x={gateX + gateW / 2} y={y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {label}
            </SvgText>
            <Line x1={gateX + gateW} y1={y} x2={gateX + gateW + 14} y2={y} stroke={colors[i]!} strokeWidth={1.5} />
            <SvgText x={gateX + gateW + 18} y={y + 4} fontSize={12} fontWeight="bold" fill={c.text}>
              {`${o.name} = ${o.value}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function DecoderFnLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseDecoderFn(f.n, f.fns, f.test);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DecoderFnResult>(() => solveDecoderFn(parseDecoderFn(e0.f.n, e0.f.fns, e0.f.test).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDecoderFn(parsed.values));
  const r = last;
  const colors = [c.accent, c.secondary, c.warning, c.success];
  const size = 2 ** r.input.n;
  const field = (label: string, key: keyof Fields, testID: string, basis: number) => (
    <View style={{ flexBasis: basis, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType={key === 'fns' ? 'default' : 'number-pad'} autoCapitalize="none" autoCorrect={false} testID={testID} />
    </View>
  );

  return (
    <Screen title="Decoder implementation" subtitle="Build Boolean functions from an n-to-2ⁿ decoder: every output is one minterm, so OR the ones a function needs, or NOR the ones it leaves out when that is cheaper." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`df-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Decoder inputs (2 to 4)', 'n', 'df-n', 120)}
              {field(`Test input ${r.vars.join('')}`, 'test', 'df-test', 120)}
            </Row>
            {field('Minterms of F1; F2; … (up to 4 functions)', 'fns', 'df-fns', 240)}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="df-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="df-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.outs.map((o) => (
              <T key={o.name} variant="small" testID={`df-expr-${o.name}`}>
                {`${o.expr}. ${o.note}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circuit</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A ${r.input.n}-to-${size} decoder with inputs ${r.vars.join('')} = ${r.testBits}, so output D${r.input.test} is high. ${r.outs.map((o) => `${o.expr}, which is ${o.value}`).join('. ')}.`}
              style={{ alignItems: 'center' }}
            >
              <DecoderPicture r={r} width={width} colors={colors} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label={`D${r.input.test}, the one output that is high`} />
              {r.outs.map((o, i) => (
                <LegendItem key={o.name} color={colors[i]!} mark="■" label={`wires to ${o.name}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Decoder outputs</T>
            <MonoTable
              label="Each decoder output, its minterm and the functions that contain it"
              header={['Out', r.vars.join(''), 'Minterm', ...r.outs.map((o) => o.name)]}
              rows={r.lines.map((term, k) => [`D${k}`, k.toString(2).padStart(r.input.n, '0'), term, ...r.outs.map((o) => (o.minterms.includes(k) ? '1' : '0'))])}
              testID="df-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A decoder makes every minterm of its inputs: exactly one output is 1 at a time (active-high, with enable on). Any function of those inputs is the OR of its minterm outputs.'}</T>
            <T variant="small">{'If a function has more than half of the 2ⁿ minterms, NOR the outputs it leaves out instead: F′ is their OR, so F is its complement, with fewer gate inputs.'}</T>
            <T variant="small">{'One decoder serves many functions at once, as in a full adder (sum Σm(1, 2, 4, 7), carry Σm(3, 5, 6, 7)). With active-low outputs use NAND in place of OR and AND in place of NOR.'}</T>
            <T variant="caption" tone="faint">
              {'Gate inputs are counted for comparison only; real gates come with a fixed number of inputs, and the enable line and propagation delays are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="decoderfn" />
      </Stack>
    </Screen>
  );
}
