import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { PRIENC_EXAMPLES, parsePriorityEncoder, solvePriorityEncoder, type PriEncResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The encoder block: input lines (winner, ignored, off) on the left, outputs and V on the right. */
function Block({ r, width }: { r: PriEncResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const rowH = r.n === 8 ? 26 : 34;
  const h = r.n * rowH + 30;
  const bx = 90;
  const bw = w - 190;
  const outs = [...Array.from({ length: r.k }, (_, j) => ({ name: `Y${r.k - 1 - j}`, v: r.code[j] === '1' ? 1 : 0 })), { name: 'V', v: r.valid }];
  const outH = (r.n * rowH) / outs.length;
  return (
    <Svg width={w} height={h}>
      <Rect x={bx} y={10} width={bw} height={r.n * rowH} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={1.5} rx={6} />
      <SvgText x={bx + bw / 2} y={10 + (r.n * rowH) / 2 - 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Priority
      </SvgText>
      <SvgText x={bx + bw / 2} y={10 + (r.n * rowH) / 2 + 12} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        encoder
      </SvgText>
      {Array.from({ length: r.n }, (_, pos) => {
        const i = r.n - 1 - pos;
        const y = 10 + pos * rowH + rowH / 2;
        const on = r.input.bits[i] === 1;
        const win = i === r.winner;
        const col = win ? c.accent : on ? c.warning : c.textMuted;
        return (
          <G key={i}>
            <SvgText x={6} y={y + 4} fontSize={12} fontWeight={win ? 'bold' : 'normal'} fill={c.text}>
              {`D${i}`}
            </SvgText>
            <Line x1={34} y1={y} x2={bx} y2={y} stroke={col} strokeWidth={win ? 3 : on ? 2 : 1} strokeDasharray={on && !win ? '5 3' : undefined} />
            <SvgText x={62} y={y - 4} fontSize={11} textAnchor="middle" fill={c.text}>
              {on ? '1' : '0'}
            </SvgText>
          </G>
        );
      })}
      {outs.map((o, j) => {
        const y = 10 + j * outH + outH / 2;
        return (
          <G key={o.name}>
            <Line x1={bx + bw} y1={y} x2={w - 40} y2={y} stroke={o.v ? c.accent : c.textMuted} strokeWidth={o.v ? 3 : 1} />
            <SvgText x={bx + bw + 24} y={y - 5} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(o.v)}
            </SvgText>
            <SvgText x={w - 34} y={y + 4} fontSize={12} fontWeight="bold" fill={c.text}>
              {o.name}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

type Form = { bits: string; priority: string };
const first: Form = { bits: PRIENC_EXAMPLES[0].bits, priority: PRIENC_EXAMPLES[0].priority };
const solve = (f: Form) => {
  const p = parsePriorityEncoder(f.bits, f.priority);
  return p.values ? { r: solvePriorityEncoder(p.values) } : { error: p.error };
};

export default function PriorityEncoderLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PriEncResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const toggle = (i: number) => {
    const bits = [...r.input.bits];
    bits[i] = bits[i] ? 0 : 1;
    setForm((f) => ({ ...f, bits: [...bits].reverse().join('') }));
  };

  return (
    <Screen title="Priority encoder" subtitle="Several inputs on at once: the one with the highest priority is encoded, and V says whether any input is on." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PRIENC_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={form.bits === e.bits && form.priority === e.priority} onPress={() => setForm({ bits: e.bits, priority: e.priority })} testID={`pe-example-${i}`} />
              ))}
            </Row>
            <Input label="Inputs, highest first (4 or 8 bits)" value={form.bits} onChangeText={(v) => setForm((f) => ({ ...f, bits: v }))} keyboardType="number-pad" autoCapitalize="none" autoCorrect={false} testID="pe-bits" />
            <Row wrap gap={space.xs}>
              <Chip label="Highest input wins" selected={form.priority === 'high'} onPress={() => setForm((f) => ({ ...f, priority: 'high' }))} testID="pe-high" />
              <Chip label="Lowest input wins" selected={form.priority === 'low'} onPress={() => setForm((f) => ({ ...f, priority: 'low' }))} testID="pe-low" />
            </Row>
            <T variant="caption" tone="muted">
              Tap an input to switch it on or off.
            </T>
            <Row wrap gap={space.xs}>
              {Array.from({ length: r.n }, (_, pos) => {
                const i = r.n - 1 - pos;
                return <Chip key={i} label={`D${i} = ${r.input.bits[i]}`} selected={r.input.bits[i] === 1} onPress={() => toggle(i)} testID={`pe-bit-${i}`} />;
              })}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="pe-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pe-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circuit</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A ${r.n}-to-${r.k} priority encoder. ${r.winner === null ? 'No input is on.' : `Input D${r.winner} wins${r.ignored.length ? `; ${r.ignored.map((i) => `D${i}`).join(', ')} ignored` : ''}.`} Outputs ${r.code}, V = ${r.valid}.`}
            >
              <Block r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="winning input, outputs at 1" />
              <LegendItem color={c.warning} mark="┅" label="on but ignored" />
              <LegendItem color={c.textMuted} mark="─" label="0" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Compact truth table (D${r.n - 1}…D0 → ${Array.from({ length: r.k }, (_, j) => `Y${r.k - 1 - j}`).join('')}, V)`}</T>
            {r.table.map((t, i) => (
              <T key={i} variant={i === r.row ? 'smallStrong' : 'small'} testID={`pe-row-${i}`}>
                {`${i === r.row ? '▶ ' : ''}${t.pattern} → ${t.code}, V = ${t.valid}`}
              </T>
            ))}
            <T variant="caption" tone="muted">
              X means “either 0 or 1”: once a higher-priority input is on, the lower ones do not matter.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`pe-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A plain encoder assumes exactly one input is on; a priority encoder settles ties by priority, so any pattern gives a sensible code. V separates “input 0 is on” from “nothing is on”, which give the same code.'}</T>
            <T variant="small">{'In each output equation a higher input needs a NOT only if its own code has a 0 in that bit; inputs with a 1 there are already in the OR (X + X′Y = X + Y). That is why Y0 = D3 + D2′D1 for four inputs.'}</T>
            <T variant="caption" tone="faint">
              {'Active-high inputs and outputs. Chips such as the 74148 use active-low pins and add an enable input and an enable output for cascading.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="prienc" />
      </Stack>
    </Screen>
  );
}
