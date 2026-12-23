import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { LSTM_GATES, LSTM_NAMES, parseLstm, showLstm, solveLstm, type LstmGate, type LstmResult, type LstmStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { xs: string; w: Record<LstmGate, string> };

const EXAMPLES: ({ label: string } & Fields)[] = [
  { label: 'Remember', xs: '1 0 0 0 0 0', w: { f: '0 0 5', i: '10 0 -5', g: '2 0 0', o: '0 0 3' } },
  { label: 'Forget slowly', xs: '1 0 0 0 0 0', w: { f: '0 0 0.5', i: '10 0 -5', g: '2 0 0', o: '0 0 3' } },
  { label: 'Reset by a signal', xs: '1 0 0 -1 0 0', w: { f: '8 0 4', i: '10 0 -5', g: '2 0 0', o: '0 0 3' } },
  { label: 'Count the ones', xs: '1 1 0 1 0 1', w: { f: '0 0 8', i: '12 0 -6', g: '4 0 0', o: '0 0 6' } },
];

/** The way of the cell state through one step, with every gate drawn as a filled column. */
function Cell({ step, width }: { step: LstmStep; width: number }) {
  const { c } = useTheme();
  const col = (width - 16) / 4;
  const x = (i: number) => 8 + col * (i + 0.5);
  const H = 70;
  const top = 92;
  const s = showLstm;
  const colors: Record<LstmGate, string> = { f: c.danger, i: c.accent, g: c.secondary, o: c.warning };
  const joinX = (x(1) + x(2)) / 2;
  return (
    <Svg width={width} height={218}>
      <Line x1={4} y1={42} x2={width - 4} y2={42} stroke={c.text} strokeWidth={3} />
      <SvgText x={4} y={18} fontSize={12} fontWeight="700" fill={c.text}>
        {`c before ${s(step.before.c)}`}
      </SvgText>
      <SvgText x={width - 4} y={18} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        {`c after ${s(step.c)}`}
      </SvgText>
      <Line x1={x(0)} y1={42} x2={x(0)} y2={top} stroke={colors.f} strokeWidth={2} />
      <Line x1={joinX} y1={42} x2={joinX} y2={76} stroke={colors.i} strokeWidth={2} />
      <Line x1={x(1)} y1={76} x2={x(2)} y2={76} stroke={colors.i} strokeWidth={2} />
      <Line x1={x(1)} y1={76} x2={x(1)} y2={top} stroke={colors.i} strokeWidth={2} />
      <Line x1={x(2)} y1={76} x2={x(2)} y2={top} stroke={colors.g} strokeWidth={2} />
      <Line x1={x(3)} y1={42} x2={x(3)} y2={top} stroke={colors.o} strokeWidth={2} />
      {[
        { at: x(0), sign: '×' },
        { at: joinX, sign: '+' },
      ].map((k) => (
        <G key={k.sign}>
          <Circle cx={k.at} cy={42} r={12} fill={c.card} stroke={c.text} strokeWidth={2} />
          <SvgText x={k.at} y={47} fontSize={16} fontWeight="700" textAnchor="middle" fill={c.text}>
            {k.sign}
          </SvgText>
        </G>
      ))}
      {LSTM_GATES.map((k, i) => {
        const v = step.gates[k];
        const signed = k === 'g';
        const zero = signed ? top + H / 2 : top + H;
        const tall = Math.abs(v) * (signed ? H / 2 : H);
        return (
          <G key={k}>
            <Rect x={x(i) - 16} y={top} width={32} height={H} fill={c.cardAlt} stroke={colors[k]} strokeWidth={2} />
            <Rect x={x(i) - 16} y={v >= 0 ? zero - tall : zero} width={32} height={tall} fill={colors[k]} fillOpacity={0.45} />
            {signed ? <Line x1={x(i) - 16} y1={zero} x2={x(i) + 16} y2={zero} stroke={c.text} strokeWidth={1} /> : null}
            <SvgText x={x(i)} y={top + H + 18} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {s(v)}
            </SvgText>
            <SvgText x={x(i)} y={top + H + 34} fontSize={12} textAnchor="middle" fill={c.text}>
              {k === 'g' ? 'candidate' : k === 'f' ? 'forget' : k === 'i' ? 'input' : 'output'}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Cell state and output after every input. */
function Course({ r, index, width }: { r: LstmResult; index: number; width: number }) {
  const { c } = useTheme();
  const height = 150;
  const cs = [0, ...r.steps.map((q) => q.c)];
  const hs = [0, ...r.steps.map((q) => q.h)];
  const hi = Math.max(1, ...cs);
  const lo = Math.min(0, ...cs, ...hs);
  const x = (i: number) => 34 + (i / r.steps.length) * (width - 48);
  const y = (v: number) => 12 + ((hi - v) / (hi - lo)) * (height - 40);
  return (
    <Svg width={width} height={height}>
      <Line x1={34} y1={y(0)} x2={width - 8} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={x(index + 1)} y1={8} x2={x(index + 1)} y2={height - 24} stroke={c.warning} strokeWidth={2} strokeDasharray="4,3" />
      <Polyline points={cs.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
      <Polyline points={hs.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={3} strokeDasharray="7,4" />
      <SvgText x={28} y={y(hi) + 5} fontSize={12} textAnchor="end" fill={c.text}>
        {String(Number(hi.toPrecision(2)))}
      </SvgText>
      <SvgText x={28} y={y(0) + 5} fontSize={12} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      {r.steps.map((q, i) => (
        <SvgText key={i} x={x(i + 1)} y={height - 6} fontSize={12} fontWeight={i === index ? '700' : '400'} textAnchor="middle" fill={c.text}>
          {String(q.x).replace('-', '−')}
        </SvgText>
      ))}
      <SvgText x={8} y={height - 6} fontSize={12} fill={c.text}>
        x =
      </SvgText>
    </Svg>
  );
}

export default function LstmLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseLstm(f.xs, f.w);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveLstm(parseLstm(e0.xs, e0.w).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveLstm(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="LSTM cell" subtitle="A memory with three gates: what to forget, what to store and what to give out." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ls-example-${i}`} />
              ))}
            </Row>
            <Input label="Inputs x, one after the other (1 to 12)" value={f.xs} onChangeText={(xs) => setF({ ...f, xs })} autoCorrect={false} testID="ls-xs" />
            <T variant="caption" tone="muted">
              Weights of each part: for x, for the last output h, and the bias.
            </T>
            <Row gap={space.sm}>
              {(['f', 'i'] as const).map((k) => (
                <View key={k} style={{ flex: 1 }}>
                  <Input label={LSTM_NAMES[k][0]!.toUpperCase() + LSTM_NAMES[k].slice(1)} value={f.w[k]} onChangeText={(v) => setF({ ...f, w: { ...f.w, [k]: v } })} autoCorrect={false} testID={`ls-w-${k}`} />
                </View>
              ))}
            </Row>
            <Row gap={space.sm}>
              {(['g', 'o'] as const).map((k) => (
                <View key={k} style={{ flex: 1 }}>
                  <Input label={LSTM_NAMES[k][0]!.toUpperCase() + LSTM_NAMES[k].slice(1)} value={f.w[k]} onChangeText={(v) => setF({ ...f, w: { ...f.w, [k]: v } })} autoCorrect={false} testID={`ls-w-${k}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ls-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ls-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${s.index + 1}: forget gate ${showLstm(step.gates.f)}, input gate ${showLstm(step.gates.i)}, candidate ${showLstm(step.gates.g)}, output gate ${showLstm(step.gates.o)}. The cell state goes from ${showLstm(step.before.c)} to ${showLstm(step.c)}.`}
            >
              <Cell step={step} width={width} />
              <Course r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="c" label="cell state" />
              <LegendItem color={c.secondary} mark="h" label="output (dashed)" />
              <LegendItem color={c.warning} mark="┆" label="this step" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Gates, cell state and output after every input"
              header={['x', 'f', 'i', 'g', 'o', 'c', 'h', 'kept']}
              rows={r.steps.map((q, k) => [showLstm(q.x), ...LSTM_GATES.map((g) => showLstm(q.gates[g])), showLstm(q.c), showLstm(q.h), `${showLstm(r.share[k]! * 100)}%`])}
              testID="ls-table"
            />
            <T variant="caption" tone="faint">
              kept: how much of what this step stored is still in the cell at the end. It is the product of all later forget gates.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'f, i, o = σ(wx·x + wh·h + b)\ng = tanh(wx·x + wh·h + b)\nc = f·c + i·g,   h = o·tanh(c)'}
            </T>
            <T variant="small">The cell state is only multiplied by f and added to. With f near 1 it passes through many steps almost unchanged, and so does the learning signal on its way back.</T>
            <T variant="small">A simple recurrent network squeezes its memory through tanh and a weight at every step, so old inputs fade quickly. That is the vanishing gradient problem.</T>
            <T variant="small">Many programs start with a positive forget bias, so that the cell remembers until it has learnt to forget.</T>
            <T variant="caption" tone="faint">
              One input and one hidden value, and weights typed by hand. A real layer has hundreds of them, as matrices, and learns them from data; learning is not shown here. The gates do not look at the cell state (no peepholes).
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lstm" />
      </Stack>
    </Screen>
  );
}
