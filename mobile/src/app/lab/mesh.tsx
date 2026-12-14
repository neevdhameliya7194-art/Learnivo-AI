import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { meshNum, parseMesh, sig4, solveMesh, type MeshResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two meshes', v: '10, 0', own: '4, 2', shared: '2' },
  { label: 'Three meshes', v: '15, 10, -5', own: '5, 10, 5', shared: '5, 5' },
  { label: 'Sources opposing', v: '12, 6', own: '2, 3', shared: '6' },
  { label: 'Four meshes', v: '24, 0, 0, 12', own: '2, 4, 4, 2', shared: '6, 6, 6' },
];

/** The ladder of meshes: sources and own resistors on top, shared resistors as the rungs, clockwise mesh currents. */
function MeshDiagram({ r, width }: { r: MeshResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.v.length;
  const w = Math.max(280, Math.min(width, 460));
  const h = 190;
  const left = 10;
  const right = w - 10;
  const top = 40;
  const bottom = h - 30;
  const cell = (right - left) / n;
  const xs = Array.from({ length: n + 1 }, (_, k) => left + k * cell);
  const midY = (top + bottom) / 2;
  return (
    <Svg width={w} height={h}>
      <G>
        {/* Bottom wire and the two outer wires. */}
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.text} strokeWidth={2} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.text} strokeWidth={2} />
        <Line x1={right} y1={top} x2={right} y2={bottom} stroke={c.text} strokeWidth={2} />
        {r.input.v.map((V, k) => {
          const x0 = xs[k]!;
          const x1 = xs[k + 1]!;
          const sx = x0 + cell * 0.3;
          const rx = x0 + cell * 0.66;
          const I = r.currents[k]!;
          const cx = (x0 + x1) / 2;
          const rad = Math.min(cell * 0.26, 30);
          return (
            <G key={`m${k}`}>
              {/* Top branch: wire, source, wire, own resistor, wire. */}
              <Line x1={x0} y1={top} x2={sx - 9} y2={top} stroke={c.text} strokeWidth={2} />
              <Line x1={sx + 9} y1={top} x2={rx - 12} y2={top} stroke={c.text} strokeWidth={2} />
              <Line x1={rx + 12} y1={top} x2={x1} y2={top} stroke={c.text} strokeWidth={2} />
              <Circle cx={sx} cy={top} r={9} fill={c.warning} fillOpacity={0.25} stroke={c.warning} strokeWidth={2} />
              <SvgText x={sx - 4} y={top + 3.5} fontSize={10} fill={c.text} textAnchor="middle">
                −
              </SvgText>
              <SvgText x={sx + 4} y={top + 3.5} fontSize={10} fill={c.text} textAnchor="middle">
                +
              </SvgText>
              <SvgText x={sx} y={top - 14} fontSize={10} fill={c.text} textAnchor="middle">
                {`${sig4(V)} V`}
              </SvgText>
              <Rect x={rx - 12} y={top - 5} width={24} height={10} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1.5} />
              <SvgText x={rx} y={top - 10} fontSize={10} fill={c.text} textAnchor="middle">
                {`${sig4(r.input.own[k]!)} Ω`}
              </SvgText>
              {/* Clockwise mesh current. */}
              <Path d={`M ${cx - rad} ${midY} A ${rad} ${rad * 0.7} 0 1 1 ${cx} ${midY + rad * 0.7}`} fill="none" stroke={c.accent} strokeWidth={2} />
              <Path d={`M ${cx} ${midY + rad * 0.7} l 6 -4 M ${cx} ${midY + rad * 0.7} l 6 4`} stroke={c.accent} strokeWidth={2} />
              <SvgText x={cx} y={midY - 2} fontSize={10} fill={c.text} textAnchor="middle" fontWeight="bold">
                {`I${k + 1}`}
              </SvgText>
              <SvgText x={cx} y={midY + 10} fontSize={9} fill={c.text} textAnchor="middle">
                {`${sig4(I)} A`}
              </SvgText>
            </G>
          );
        })}
        {r.input.shared.map((S, k) => {
          const x = xs[k + 1]!;
          const cur = r.branches[n + k]!.current;
          return (
            <G key={`s${k}`}>
              <Line x1={x} y1={top} x2={x} y2={midY - 12} stroke={c.text} strokeWidth={2} />
              <Line x1={x} y1={midY + 12} x2={x} y2={bottom} stroke={c.text} strokeWidth={2} />
              <Rect x={x - 5} y={midY - 12} width={10} height={24} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1.5} />
              <SvgText x={x} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
                {`S${k + 1} ${sig4(S)} Ω`}
              </SvgText>
              <SvgText x={x} y={bottom + 25} fontSize={9} fill={c.text} textAnchor="middle">
                {`${sig4(cur)} A ↓`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function MeshLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState(e0.v);
  const [own, setOwn] = useState(e0.own);
  const [shared, setShared] = useState(e0.shared);
  const [width, setWidth] = useState(320);
  const parsed = parseMesh(v, own, shared);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MeshResult>(() => solveMesh(parseMesh(e0.v, e0.own, e0.shared).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMesh(parsed.values));
  const r = last;
  const n = r.input.v.length;
  const head = Array.from({ length: n }, (_, k) => `I${k + 1}`);

  return (
    <Screen title="Mesh analysis" subtitle="A ladder of 2 to 4 meshes: write KVL round each mesh, build the mesh-resistance matrix, solve it by Cramer's rule and check that the power balances." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={v === e.v && own === e.own && shared === e.shared}
                  onPress={() => {
                    setV(e.v);
                    setOwn(e.own);
                    setShared(e.shared);
                  }}
                  testID={`mesh-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Source voltage of each mesh (V)" value={v} onChangeText={setV} keyboardType="numbers-and-punctuation" testID="mesh-v" />
            <Input label="Own resistance of each mesh (Ω)" value={own} onChangeText={setOwn} keyboardType="numbers-and-punctuation" testID="mesh-own" />
            <Input label="Shared resistances between neighbours (Ω)" value={shared} onChangeText={setShared} keyboardType="numbers-and-punctuation" testID="mesh-shared" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mesh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Separate values with commas. A positive source drives current clockwise round its own mesh; a negative one drives it the other way.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mesh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${n} meshes side by side. ${r.currents.map((x, k) => `Mesh ${k + 1}: ${sig4(r.input.v[k]!)} volt source, ${sig4(r.input.own[k]!)} ohm, current ${sig4(x)} amp clockwise.`).join(' ')} ${r.input.shared.map((s, k) => `Shared resistor S${k + 1}, ${sig4(s)} ohm, carries ${sig4(r.branches[n + k]!.current)} amp downwards.`).join(' ')}`}
            >
              <MeshDiagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="●" label="Voltage source" />
              <LegendItem color={c.secondary} mark="■" label="Resistor" />
              <LegendItem color={c.accent} mark="↻" label="Clockwise mesh current" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="small" testID="mesh-step-1">
              {`1. KVL round each mesh (rises from sources = drops in resistors): ${r.equations.join('; ')}.`}
            </T>
            <MonoTable label="Mesh-resistance matrix and source vector" header={[...head, 'V']} rows={r.matrix.map((row, i) => [...row.map(sig4), sig4(r.input.v[i]!)])} testID="mesh-matrix" />
            <T variant="small" testID="mesh-step-2">
              {`2. Cramer's rule: Δ = ${meshNum(r.det)}; ${r.dets.map((d, k) => `Δ${k + 1} = ${meshNum(d)}`).join(', ')}.`}
            </T>
            <T variant="small" testID="mesh-step-3">
              {`3. Ik = Δk / Δ: ${r.currents.map((x, k) => `I${k + 1} = ${meshNum(r.dets[k]!)} / ${meshNum(r.det)} = ${sig4(x)} A`).join(', ')}.`}
            </T>
            <MonoTable
              label="Branch currents and power"
              header={['Branch', 'R (Ω)', 'I (A)', 'P (W)']}
              rows={r.branches.map((b) => [b.label, sig4(b.resistance), sig4(b.current), sig4(b.power)])}
              testID="mesh-branches"
            />
            <T variant="small" testID="mesh-step-4">
              {`4. Power check: the sources deliver ${r.sourcePower.map((p) => sig4(p)).join(' + ')} = ${sig4(r.totalSource)} W and the resistors use ${sig4(r.totalLoss)} W.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each diagonal entry is the total resistance round that mesh; each off-diagonal entry is minus the resistance two meshes share. With all currents clockwise the matrix is symmetric.'}</T>
            <T variant="small">{'A shared resistor carries the difference of the two mesh currents. A negative mesh current only means it really flows anticlockwise.'}</T>
            <T variant="caption" tone="faint">
              {'Planar ladder circuits with voltage sources only. A current source would need a supermesh, and dependent sources add terms to the matrix; neither is covered here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mesh" />
      </Stack>
    </Screen>
  );
}
