import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseStarDelta, SD_MODES, showSd, solveStarDelta, type SdMode, type SdResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; mode: SdMode; r: string[]; volts: string };
const EXAMPLES: Ex[] = [
  { label: 'Delta 10, 20, 30 Ω', mode: 'd2y', r: ['10', '20', '30', '', ''], volts: '' },
  { label: 'Star 5, 10, 20 Ω', mode: 'y2d', r: ['5', '10', '20', '', ''], volts: '' },
  { label: 'Unbalanced bridge, 12 V', mode: 'bridge', r: ['10', '20', '30', '40', '50'], volts: '12' },
  { label: 'Balanced bridge, 9 V', mode: 'bridge', r: ['10', '20', '30', '60', '25'], volts: '9' },
  { label: 'Bridge 1 to 5 Ω', mode: 'bridge', r: ['1', '2', '3', '4', '5'], volts: '' },
];
const LABELS: Record<SdMode, string[]> = {
  d2y: ['Rab (Ω)', 'Rbc (Ω)', 'Rca (Ω)'],
  y2d: ['Ra (Ω)', 'Rb (Ω)', 'Rc (Ω)'],
  bridge: ['R1, A–C (Ω)', 'R2, A–D (Ω)', 'R3, C–B (Ω)', 'R4, D–B (Ω)', 'R5, C–D (Ω)'],
};

/** A delta and its equivalent star on the same three terminals. */
function Triangle({ r, width }: { r: SdResult; width: number }) {
  const { c } = useTheme();
  const height = 220;
  const cx = width / 2;
  const a = { x: cx, y: 26 };
  const b = { x: cx - 120, y: 190 };
  const cc = { x: cx + 120, y: 190 };
  const o = { x: cx, y: (26 + 190 + 190) / 3 };
  const d2y = r.input.mode === 'd2y';
  const delta = d2y ? r.input.r : r.out;
  const star = d2y ? r.out : r.input.r;
  const mid = (p: { x: number; y: number }, q: { x: number; y: number }) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const sides = [
    { p: a, q: b, v: delta[0]!, name: 'Rab', dx: -34, dy: 0 },
    { p: b, q: cc, v: delta[1]!, name: 'Rbc', dx: 0, dy: 20 },
    { p: cc, q: a, v: delta[2]!, name: 'Rca', dx: 34, dy: 0 },
  ];
  const arms = [
    { p: a, v: star[0]!, name: 'Ra', dx: 30, dy: 30 },
    { p: b, v: star[1]!, name: 'Rb', dx: 18, dy: 4 },
    { p: cc, v: star[2]!, name: 'Rc', dx: -18, dy: 4 },
  ];
  return (
    <Svg width={width} height={height}>
      <G>
        {sides.map((s) => {
          const m = mid(s.p, s.q);
          return (
            <G key={s.name}>
              <Line x1={s.p.x} y1={s.p.y} x2={s.q.x} y2={s.q.y} stroke={c.secondary} strokeWidth={3} />
              <SvgText x={m.x + s.dx} y={m.y + s.dy} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                {`${s.name} ${showSd(s.v)}`}
              </SvgText>
            </G>
          );
        })}
        {arms.map((s) => {
          const m = mid(s.p, o);
          return (
            <G key={s.name}>
              <Line x1={s.p.x} y1={s.p.y} x2={o.x} y2={o.y} stroke={c.accent} strokeWidth={3} strokeDasharray="6 3" />
              <SvgText x={m.x + s.dx} y={m.y + s.dy} fontSize={11} fill={c.text} textAnchor="middle">
                {`${s.name} ${showSd(s.v)}`}
              </SvgText>
            </G>
          );
        })}
        <Circle cx={o.x} cy={o.y} r={4} fill={c.accent} />
        {[
          { p: a, t: 'a', dy: -8 },
          { p: b, t: 'b', dy: 18 },
          { p: cc, t: 'c', dy: 18 },
        ].map((x) => (
          <G key={x.t}>
            <Circle cx={x.p.x} cy={x.p.y} r={6} fill={c.text} />
            <SvgText x={x.p.x + (x.t === 'b' ? -12 : x.t === 'c' ? 12 : 12)} y={x.p.y + x.dy} fontSize={13} fill={c.text} fontWeight="bold" textAnchor="middle">
              {x.t}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** The bridge, with the delta A–C–D that is turned into a star shaded, and currents when a supply is given. */
function Bridge({ r, width }: { r: SdResult; width: number }) {
  const { c } = useTheme();
  const height = 230;
  const cx = width / 2;
  const A = { x: Math.max(40, cx - 140), y: 115 };
  const B = { x: Math.min(width - 40, cx + 140), y: 115 };
  const C = { x: cx, y: 30 };
  const D = { x: cx, y: 200 };
  const br = r.bridge!;
  const I = br.currents;
  const showI = r.input.volts > 0;
  const lines = [
    { p: A, q: C, k: 0, name: 'R1', dx: -34, dy: -14 },
    { p: A, q: D, k: 1, name: 'R2', dx: -34, dy: 14 },
    { p: C, q: B, k: 2, name: 'R3', dx: 34, dy: -14 },
    { p: D, q: B, k: 3, name: 'R4', dx: 34, dy: 14 },
    { p: C, q: D, k: 4, name: 'R5', dx: 34, dy: 4 },
  ];
  return (
    <Svg width={width} height={height}>
      <G>
        <Polygon points={`${A.x},${A.y} ${C.x},${C.y} ${D.x},${D.y}`} fill={c.secondary} fillOpacity={0.14} />
        {lines.map((l) => {
          const m = { x: (l.p.x + l.q.x) / 2, y: (l.p.y + l.q.y) / 2 };
          const hot = l.k === 4 && !br.balanced;
          return (
            <G key={l.name}>
              <Line x1={l.p.x} y1={l.p.y} x2={l.q.x} y2={l.q.y} stroke={l.k === 4 ? (hot ? c.warning : c.text) : l.k < 2 ? c.secondary : c.accent} strokeWidth={3} strokeDasharray={l.k === 4 && br.balanced ? '5 4' : undefined} />
              <SvgText x={m.x + l.dx} y={m.y + l.dy} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                {`${l.name} ${showSd(r.input.r[l.k]!)}`}
              </SvgText>
              {showI ? (
                <SvgText x={m.x + l.dx} y={m.y + l.dy + 13} fontSize={10} fill={c.text} textAnchor="middle">
                  {`${showSd(Math.abs(I[l.k]!))} A`}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {[
          { p: A, t: 'A', dx: -12 },
          { p: B, t: 'B', dx: 12 },
          { p: C, t: 'C', dx: 0 },
          { p: D, t: 'D', dx: 0 },
        ].map((x) => (
          <G key={x.t}>
            <Circle cx={x.p.x} cy={x.p.y} r={5.5} fill={c.text} />
            <SvgText x={x.p.x + x.dx} y={x.p.y + (x.t === 'C' ? -10 : x.t === 'D' ? 20 : 4)} fontSize={13} fill={c.text} fontWeight="bold" textAnchor="middle">
              {x.t}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function StarDeltaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<SdMode>(e0.mode);
  const [rs, setRs] = useState<string[]>(e0.r);
  const [volts, setVolts] = useState(e0.volts);
  const [width, setWidth] = useState(320);
  const parsed = parseStarDelta(mode, rs, volts);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SdResult>(() => solveStarDelta(parseStarDelta(e0.mode, e0.r, e0.volts).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStarDelta(parsed.values));
  const r = last;
  const bridge = r.input.mode === 'bridge';

  return (
    <Screen title="Star–delta transformation" subtitle="Convert three resistors between delta (Δ) and star (Y), and use it to find the resistance and currents of an unbalanced bridge." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && JSON.stringify(rs) === JSON.stringify(e.r) && volts === e.volts}
                  onPress={() => {
                    setMode(e.mode);
                    setRs(e.r);
                    setVolts(e.volts);
                  }}
                  testID={`sd-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SD_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`sd-mode-${m.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {LABELS[mode].map((label, i) => (
                <View key={label} style={{ flexGrow: 1, flexBasis: 110 }}>
                  <Input
                    label={label}
                    value={rs[i] ?? ''}
                    onChangeText={(t) =>
                      setRs((v) => {
                        const nv = [...v];
                        nv[i] = t;
                        return nv;
                      })
                    }
                    keyboardType="decimal-pad"
                    testID={`sd-r${i}`}
                  />
                </View>
              ))}
              {mode === 'bridge' ? (
                <View style={{ flexGrow: 1, flexBasis: 110 }}>
                  <Input label="Supply V across A–B (optional)" value={volts} onChangeText={setVolts} keyboardType="decimal-pad" testID="sd-volts" />
                </View>
              ) : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="sd-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{bridge ? 'The bridge' : 'Delta and star on the same terminals'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                bridge
                  ? `Bridge between A and B: R1 ${showSd(r.input.r[0]!)}, R2 ${showSd(r.input.r[1]!)}, R3 ${showSd(r.input.r[2]!)}, R4 ${showSd(r.input.r[3]!)} ohms, and R5 ${showSd(r.input.r[4]!)} ohms across C and D. The delta A, C, D is shaded. Resistance between A and B ${showSd(r.bridge!.req)} ohms.`
                  : `Triangle a, b, c with delta sides ${r.input.mode === 'd2y' ? r.input.r.map(showSd).join(', ') : r.out.map(showSd).join(', ')} ohms and star arms ${r.input.mode === 'd2y' ? r.out.map(showSd).join(', ') : r.input.r.map(showSd).join(', ')} ohms to a centre point.`
              }
            >
              {bridge ? <Bridge r={r} width={width} /> : <Triangle r={r} width={width} />}
            </View>
            <Row wrap gap={space.md}>
              {bridge ? (
                <>
                  <LegendItem color={c.secondary} mark="▲" label="Delta A–C–D turned into a star" />
                  <LegendItem color={c.accent} mark="━" label="R3 and R4" />
                  <LegendItem color={c.warning} mark="━" label="R5 carrying current (dashed when balanced)" />
                </>
              ) : (
                <>
                  <LegendItem color={c.secondary} mark="━" label="Delta (Δ)" />
                  <LegendItem color={c.accent} mark="┅" label="Equivalent star (Y)" />
                </>
              )}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Delta to star: each arm = product of the two adjacent delta sides ÷ sum of the three. Equal sides R give arms R/3.'}</T>
            <T variant="small">{'Star to delta: each side = (RaRb + RbRc + RcRa) ÷ the opposite arm. Equal arms R give sides 3R. Both forms have the same resistance between every pair of terminals.'}</T>
            <T variant="small">{'A bridge is balanced when R1·R4 = R2·R3: then no current flows in the middle resistor and it can be removed. Otherwise a star–delta step leaves only series and parallel resistors.'}</T>
            <T variant="caption" tone="faint">
              {'Resistors only (the same rules hold for impedances with complex numbers, not covered here). The bridge is the five-resistor network between A and B; larger networks need nodal or mesh analysis. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stardelta" />
      </Stack>
    </Screen>
  );
}
