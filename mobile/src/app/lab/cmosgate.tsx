import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseCmos, showCmosWidth, solveCmos, type CmosGate, type CmosPlan } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'AOI21', text: 'AB + C' },
  { label: 'NAND3', text: 'ABC' },
  { label: 'NOR2', text: 'A + B' },
  { label: 'OAI22', text: '(A + B)(C + D)' },
  { label: 'Larger', text: '(A + B)C + D' },
];

/** One network of switches. A closed switch is filled; an open one is dashed. */
function Network({ plan, left, top, cell, tall, pmos, isOn }: { plan: CmosPlan; left: number; top: number; cell: number; tall: number; pmos: boolean; isOn: (v: string) => boolean }) {
  const { c } = useTheme();
  const X = (x: number) => left + x * cell;
  const Y = (y: number) => top + y * tall;
  const half = Math.min(cell * 0.36, 17);
  return (
    <G>
      {plan.wires.map(([x1, y1, x2, y2], i) => (
        <Line key={i} x1={X(x1)} y1={Y(y1)} x2={X(x2)} y2={Y(y2)} stroke={c.text} strokeWidth={1.6} />
      ))}
      {plan.devices.map((d, i) => {
        const on = isOn(d.v);
        const color = on ? c.accent : c.textFaint;
        return (
          <G key={i}>
            <Rect x={X(d.x) - half} y={Y(d.y) - 0.3 * tall} width={2 * half} height={0.6 * tall} rx={5} fill={color} fillOpacity={on ? 0.35 : 0.06} stroke={color} strokeWidth={on ? 2.4 : 1.4} strokeDasharray={on ? undefined : '4 3'} />
            {pmos ? <Circle cx={X(d.x) - half} cy={Y(d.y)} r={3.5} fill={c.card} stroke={c.text} strokeWidth={1.3} /> : null}
            <SvgText x={X(d.x)} y={Y(d.y) + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {d.v}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
}

function Schematic({ g, width, high }: { g: CmosGate; width: number; high: (v: string) => boolean }) {
  const { c } = useTheme();
  const wide = Math.max(g.upPlan.w, g.downPlan.w);
  const cell = Math.min(52, (width - 60) / wide);
  const tall = 40;
  const mid = (width - 34) / 2;
  const upTop = 26;
  const out = upTop + g.upPlan.h * tall + 16;
  const downTop = out + 16;
  const end = downTop + g.downPlan.h * tall;
  const f = g.table[parseInt(g.inputs.map((v) => (high(v) ? '1' : '0')).join(''), 2)]!;
  return (
    <Svg width={width} height={end + 30}>
      <Line x1={mid - 40} y1={upTop - 8} x2={mid + 40} y2={upTop - 8} stroke={c.text} strokeWidth={2.4} />
      <SvgText x={mid + 46} y={upTop - 4} fontSize={11} fill={c.text}>
        VDD
      </SvgText>
      <Line x1={mid} y1={upTop - 8} x2={mid} y2={upTop} stroke={c.text} strokeWidth={1.6} />
      <Network plan={g.upPlan} left={mid - (g.upPlan.w * cell) / 2} top={upTop} cell={cell} tall={tall} pmos isOn={(v) => !high(v)} />
      <Line x1={mid} y1={out - 16} x2={mid} y2={downTop} stroke={c.text} strokeWidth={1.6} />
      <Line x1={mid} y1={out} x2={width - 44} y2={out} stroke={c.text} strokeWidth={1.6} />
      <Circle cx={mid} cy={out} r={3} fill={c.text} />
      <SvgText x={width - 2} y={out + 5} fontSize={14} fontWeight="700" textAnchor="end" fill={c.text}>
        {`F = ${f}`}
      </SvgText>
      <Network plan={g.downPlan} left={mid - (g.downPlan.w * cell) / 2} top={downTop} cell={cell} tall={tall} pmos={false} isOn={high} />
      <Line x1={mid} y1={end} x2={mid} y2={end + 8} stroke={c.text} strokeWidth={1.6} />
      <Line x1={mid - 40} y1={end + 8} x2={mid + 40} y2={end + 8} stroke={c.text} strokeWidth={2.4} />
      <SvgText x={mid + 46} y={end + 12} fontSize={11} fill={c.text}>
        GND
      </SvgText>
    </Svg>
  );
}

export default function CmosGateLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const [ones, setOnes] = useState<string[]>([]);
  const parsed = parseCmos(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CmosGate>(() => solveCmos(parseCmos(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.down)) setLast(solveCmos(parsed.values));
  const g = last;
  const high = (v: string) => ones.includes(v);
  const row = parseInt(g.inputs.map((v) => (high(v) ? '1' : '0')).join(''), 2);
  const f = g.table[row]!;
  const count = (on: (v: string) => boolean, d: CmosPlan) => d.devices.filter((q) => on(q.v)).length;
  const state = `${g.inputs.map((v) => `${v} = ${high(v) ? 1 : 0}`).join(', ')}: ${count(high, g.downPlan)} nMOS and ${count((v) => !high(v), g.upPlan)} pMOS are on. ${f ? 'The pull-up network has a path to VDD, so F = 1.' : 'The pull-down network has a path to ground, so F = 0.'}`;
  const widths = (p: CmosPlan) => p.devices.map((d) => `${d.v} ${showCmosWidth(d.width)}`).join(', ');

  return (
    <Screen title="CMOS complex gates" subtitle="Build one gate from switches: nMOS pulls the output down, pMOS pulls it up." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`cg-example-${i}`} />
              ))}
            </Row>
            <Input label="F is the inverse of" value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="cg-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cg-answer" accessibilityLiveRegion="polite">
              {g.answer}
            </T>
            <T variant="small" tone="muted">
              Press an input to switch it between 0 and 1.
            </T>
            <Row wrap gap={space.xs}>
              {g.inputs.map((v) => (
                <Chip key={v} label={`${v} = ${high(v) ? 1 : 0}`} selected={high(v)} onPress={() => setOnes(high(v) ? ones.filter((q) => q !== v) : [...ones, v])} testID={`cg-in-${v}`} />
              ))}
            </Row>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Switch diagram. ${g.lines[0]} ${g.lines[1]} ${state}`}>
              <Schematic g={g} width={width} high={high} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="On (conducts)" />
              <LegendItem color={c.textFaint} mark="┄" label="Off" />
              <LegendItem color={c.text} mark="○" label="A circle marks pMOS: on when its input is 0" />
            </Row>
            <T variant="small" testID="cg-state" accessibilityLiveRegion="polite">
              {state}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">How it is built</T>
            {g.lines.map((line, i) => (
              <T key={i} variant="small" testID="cg-line">
                {line}
              </T>
            ))}
            <T variant="small" testID="cg-widths">
              {`Widths that drive like a unit inverter (nMOS 1, pMOS 2): nMOS ${widths(g.downPlan)}; pMOS ${widths(g.upPlan)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Truth table</T>
            <MonoTable label="Truth table" header={[...g.inputs, 'F']} divider={g.inputs.length} rows={g.table.map((q, k) => [...k.toString(2).padStart(g.inputs.length, '0'), String(q)])} testID="cg-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Exactly one of the two networks conducts for every input. So the output is always driven, and no steady current runs from VDD to ground.</T>
            <T variant="small">One stage of static CMOS always inverts. That is why NAND and NOR take 4 transistors, but AND and OR need an extra inverter and take 6.</T>
            <T variant="small">Transistors in series add their resistance, so each must be wider. pMOS carries less current than nMOS of the same size, which makes NOR gates with many inputs slow.</T>
            <T variant="caption" tone="faint">
              Widths assume electrons move twice as easily as holes and share each path’s resistance equally among its transistors; other splits also work. Repeated letters are not simplified. Leakage, body effect and capacitance are left out.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cmosgate" />
      </Stack>
    </Screen>
  );
}
