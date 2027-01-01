import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { MD_SUPPORTS, mdMomentAt, mdSig, parseMomentDist, solveMomentDist, type BeamEnd, type MdResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const ENDS: BeamEnd[] = ['fixed', 'pinned'];

const EXAMPLES: { label: string; left: BeamEnd; right: BeamEnd; spans: string }[] = [
  { label: 'Two spans, fixed at A', left: 'fixed', right: 'pinned', spans: '6 1 20 0; 4 2 0 40' },
  { label: 'Two equal spans, UDL', left: 'pinned', right: 'pinned', spans: '5 1 8 0; 5 1 8 0' },
  { label: 'Three spans, both ends fixed', left: 'fixed', right: 'fixed', spans: '4 1 15 0; 6 2 10 30; 4 1 15 0' },
  { label: 'Propped cantilever', left: 'fixed', right: 'pinned', spans: '8 1 12 0' },
];

const SHOWN_CYCLES = 5;

/** The beam with its supports and loads, and the bending moment diagram (sagging up) below it. */
function Beam({ r, width }: { r: MdResult; width: number }) {
  const { c } = useTheme();
  const { spans, left, right } = r.input;
  const w = Math.min(width, 360);
  const h = 280;
  const total = spans.reduce((s, x) => s + x.l, 0);
  const px = (x: number) => 18 + (x / total) * (w - 36);
  const beamY = 56;
  const axisY = 200;
  const starts = spans.map((_, k) => spans.slice(0, k).reduce((s, x) => s + x.l, 0));
  const samples = spans.flatMap((s, k) => Array.from({ length: 61 }, (_, q) => ({ x: starts[k]! + (s.l * q) / 60, m: mdMomentAt(s, r.final[2 * k]!, r.final[2 * k + 1]!, (s.l * q) / 60) })));
  const mMax = Math.max(...samples.map((p) => Math.abs(p.m)), 1e-9);
  const my = (m: number) => axisY - (m / mMax) * 58;
  const bmd = `M${px(0)},${axisY} ` + samples.map((p) => `L${px(p.x).toFixed(1)},${my(p.m).toFixed(1)}`).join(' ') + ` L${px(total)},${axisY} Z`;
  const support = (x: number, end: BeamEnd | 'pin', side: -1 | 1 | 0) => {
    if (end === 'fixed') {
      const xx = px(x);
      return <Path d={`M${xx},${beamY - 16} L${xx},${beamY + 16} ${[0, 1, 2, 3].map((q) => `M${xx},${beamY - 12 + q * 8} L${xx + side * 7},${beamY - 16 + q * 8}`).join(' ')}`} stroke={c.text} strokeWidth={1.5} fill="none" />;
    }
    const xx = px(x);
    return <Path d={`M${xx},${beamY} L${xx - 7},${beamY + 12} L${xx + 7},${beamY + 12} Z`} stroke={c.text} strokeWidth={1.5} fill="none" />;
  };
  return (
    <Svg width={w} height={h}>
      <G>
        {spans.map((s, k) => {
          const x0 = px(starts[k]!);
          const x1 = px(starts[k]! + s.l);
          const count = Math.max(2, Math.round((x1 - x0) / 14));
          const arrows: number[] = s.w > 0 ? Array.from({ length: count + 1 }, (_, q) => x0 + ((x1 - x0) * q) / count) : [];
          const mid = px(starts[k]! + s.l / 2);
          return (
            <G key={`s${k}`}>
              {arrows.length ? <Line x1={x0} y1={beamY - 16} x2={x1} y2={beamY - 16} stroke={c.secondary} strokeWidth={1.5} /> : null}
              {arrows.map((ax) => (
                <Path key={ax} d={`M${ax},${beamY - 16} L${ax},${beamY - 3} M${ax - 3},${beamY - 7} L${ax},${beamY - 3} L${ax + 3},${beamY - 7}`} stroke={c.secondary} strokeWidth={1.2} fill="none" />
              ))}
              {s.p > 0 ? <Path d={`M${mid},${beamY - 38} L${mid},${beamY - 3} M${mid - 4},${beamY - 9} L${mid},${beamY - 3} L${mid + 4},${beamY - 9}`} stroke={c.warning} strokeWidth={2.2} fill="none" /> : null}
              <SvgText x={(x0 + x1) / 2} y={beamY + 30} fontSize={9} fill={c.text} textAnchor="middle">
                {`${mdSig(s.l)} m, ${s.i === 1 ? '' : mdSig(s.i)}I`}
              </SvgText>
              <SvgText x={(x0 + x1) / 2} y={beamY - 22 - (s.p > 0 ? 18 : 0)} fontSize={9} fill={c.text} textAnchor="middle">
                {[s.w ? `${mdSig(s.w)} kN/m` : '', s.p ? `${mdSig(s.p)} kN` : ''].filter(Boolean).join(' + ')}
              </SvgText>
            </G>
          );
        })}
        <Line x1={px(0)} y1={beamY} x2={px(total)} y2={beamY} stroke={c.text} strokeWidth={3} />
        {support(0, left, -1)}
        {starts.slice(1).map((x) => (
          <G key={`j${x}`}>{support(x, 'pin', 0)}</G>
        ))}
        {support(total, right, 1)}
        {[0, ...starts.slice(1), total].map((x, j) => (
          <SvgText key={`n${j}`} x={px(x)} y={beamY + 44} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
            {MD_SUPPORTS[j]}
          </SvgText>
        ))}
        <Path d={bmd} fill={c.accent} fillOpacity={0.18} stroke={c.accent} strokeWidth={2} />
        <Line x1={px(0)} y1={axisY} x2={px(total)} y2={axisY} stroke={c.textMuted} strokeWidth={1} />
        {r.support.map((m, j) =>
          Math.abs(m) > 1e-9 ? (
            <SvgText key={`m${j}`} x={px([0, ...starts.slice(1), total][j]!)} y={my(m) + (m < 0 ? 12 : -4)} fontSize={9} fill={c.text} textAnchor="middle">
              {mdSig(m)}
            </SvgText>
          ) : null,
        )}
        {r.maxSag.m > 1e-9 ? (
          <SvgText x={px(starts[r.maxSag.span]! + r.maxSag.x)} y={my(r.maxSag.m) - 5} fontSize={9} fill={c.text} textAnchor="middle">
            {mdSig(r.maxSag.m)}
          </SvgText>
        ) : null}
        <SvgText x={4} y={axisY - 64} fontSize={10} fill={c.text}>
          Bending moment (kN·m), sagging up
        </SvgText>
      </G>
    </Svg>
  );
}

export default function MomentDistLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [left, setLeft] = useState<BeamEnd>(e0.left);
  const [right, setRight] = useState<BeamEnd>(e0.right);
  const [spans, setSpans] = useState(e0.spans);
  const [width, setWidth] = useState(320);
  const parsed = parseMomentDist(left, right, spans);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MdResult>(() => solveMomentDist(parseMomentDist(e0.left, e0.right, e0.spans).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMomentDist(parsed.values));
  const r = last;
  const n = r.input.spans.length;
  const heads = Array.from({ length: n }, (_, k) => [`${MD_SUPPORTS[k]}${MD_SUPPORTS[k + 1]}`, `${MD_SUPPORTS[k + 1]}${MD_SUPPORTS[k]}`]).flat();
  const fmt = (v: number) => (Math.abs(v) < 0.005 ? '0' : (Math.round(v * 100) / 100).toFixed(2).replace('-', '−'));
  const rows = [
    ['DF', ...r.df.map((v) => (Math.round(v * 1000) / 1000).toString())],
    ['FEM', ...r.fem.map(fmt)],
    ...r.cycles.slice(0, SHOWN_CYCLES).flatMap((cy, k) => [
      [`Bal ${k + 1}`, ...cy.bal.map(fmt)],
      [`CO ${k + 1}`, ...cy.co.map(fmt)],
    ]),
    ['Final', ...r.final.map(fmt)],
  ];

  return (
    <Screen title="Moment distribution" subtitle="Hardy Cross on a continuous beam: fixed-end moments, distribution factors, balance and carry over until the joints settle, then the bending moment diagram." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={left === e.left && right === e.right && spans === e.spans}
                  onPress={() => {
                    setLeft(e.left);
                    setRight(e.right);
                    setSpans(e.spans);
                  }}
                  testID={`md-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Left end A</T>
            <Row wrap gap={space.xs}>
              {ENDS.map((k) => (
                <Chip key={k} label={k === 'fixed' ? 'Fixed' : 'Pinned'} selected={left === k} onPress={() => setLeft(k)} testID={`md-left-${k}`} />
              ))}
            </Row>
            <T variant="smallStrong">Right end</T>
            <Row wrap gap={space.xs}>
              {ENDS.map((k) => (
                <Chip key={k} label={k === 'fixed' ? 'Fixed' : 'Pinned'} selected={right === k} onPress={() => setRight(k)} testID={`md-right-${k}`} />
              ))}
            </Row>
            <Input label="Spans from A, each as L (m) I (relative) w (kN/m) P (kN at midspan), separated by ;" value={spans} onChangeText={setSpans} autoCorrect={false} testID="md-spans" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="md-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="md-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="md-reactions">
              {`Reactions: ${r.reactions.map((v, j) => `${MD_SUPPORTS[j]} ${mdSig(v)}`).join(', ')} kN. ${r.converged ? `Converged after ${r.cycles.length} cycles.` : `Not fully converged after ${r.cycles.length} cycles.`}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The beam with its loads and the bending moment diagram. ${r.answer}`}
            >
              <Beam r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="↓" label="UDL" />
              <LegendItem color={c.warning} mark="↓" label="Point load" />
              <LegendItem color={c.accent} mark="▰" label="Bending moment" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Distribution table</T>
            <T variant="small" tone="muted">
              {`Member-end moments in kN·m, clockwise positive.${r.cycles.length > SHOWN_CYCLES ? ` The first ${SHOWN_CYCLES} of ${r.cycles.length} cycles are shown; Final includes them all.` : ''}`}
            </T>
            <MonoTable label="Moment distribution table" header={['', ...heads]} rows={rows} testID="md-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Lock every joint and write the fixed-end moments: wL²/12 for a UDL and PL/8 for a central point load, − at the left end and + at the right (clockwise positive).'}</T>
            <T variant="small">{'Stiffness 4EI/L; at a joint each member takes the share k/Σk of the unbalanced moment with the opposite sign. A pinned end takes all of it (DF 1), a fixed end none (DF 0). Half of every balancing moment is carried to the far end, and the cycle repeats until the carry-overs are tiny.'}</T>
            <T variant="small">{'The final moments at a joint add up to zero. Support moments are hogging (−); between supports the simply supported moment curve is lifted by the end moments.'}</T>
            <T variant="caption" tone="faint">
              {'Prismatic spans, no support settlement or sway, loads downwards only. Using the modified stiffness 3EI/L for spans with a pinned far end gives the same final moments in fewer cycles. Checked against slope–deflection in the tests.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="momentdist" />
      </Stack>
    </Screen>
  );
}
