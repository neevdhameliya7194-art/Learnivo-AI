import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseNandNor, solveNandNor, type NandNorMode, type NandNorResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mode: NandNorMode; expr: string; comp: boolean }[] = [
  { label: "AB' + CD + E", mode: 'nand', expr: "AB' + CD + E", comp: true },
  { label: 'XOR from NANDs', mode: 'nand', expr: "A'B + AB'", comp: false },
  { label: 'Three terms', mode: 'nand', expr: "AB'C + A'BD + C'D", comp: true },
  { label: "(A + B)(C + D')E", mode: 'nor', expr: "(A + B)(C + D')E", comp: false },
  { label: 'One sum', mode: 'nor', expr: "A + B' + C", comp: true },
];

const GW = 40;
const GH = 34;

/** A NAND (AND body) or NOR (OR body) symbol with its output bubble, left edge at (x, y). */
function Gate({ x, y, h = GH, mode, color, label }: { x: number; y: number; h?: number; mode: NandNorMode; color: string; label: string }) {
  const { c } = useTheme();
  const d =
    mode === 'nand'
      ? `M ${x} ${y} L ${x + GW / 2} ${y} A ${GH / 2} ${h / 2} 0 0 1 ${x + GW / 2} ${y + h} L ${x} ${y + h} Z`
      : `M ${x} ${y} Q ${x + GW * 0.35} ${y + h / 2} ${x} ${y + h} Q ${x + GW * 0.7} ${y + h} ${x + GW} ${y + h / 2} Q ${x + GW * 0.7} ${y} ${x} ${y} Z`;
  const tip = mode === 'nand' ? x + GW / 2 + GH / 2 : x + GW;
  return (
    <G>
      <Path d={d} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.8} />
      <Circle cx={tip + 4} cy={y + h / 2} r={4} fill={c.card} stroke={color} strokeWidth={1.8} />
      <SvgText x={x + (mode === 'nand' ? 12 : 16)} y={y + h / 2 + 4} fontSize={10} fontWeight="bold" fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
}

/** Inverters on top; one row per input of the output gate (a first-level gate or a single literal); the output gate on the right. */
function Circuit({ r }: { r: NandNorResult }) {
  const { c } = useTheme();
  const mode = r.input.mode;
  const inv = r.gates.filter((g) => g.kind === 'inverter');
  const out = r.gates.find((g) => g.kind === 'output')!;
  const n = out.inputs.length;
  const invRow = inv.length ? 52 : 0;
  const x1 = 64;
  const tip = x1 + (mode === 'nand' ? GW / 2 + GH / 2 : GW) + 8;
  const x2 = tip + 30 + n * 12;
  // Each row is as tall as its gate, and a gate grows with its number of inputs.
  const gh = out.inputs.map((s) => Math.max(GH, (r.gates.find((x) => x.id === s)?.inputs.length ?? 1) * 14));
  const rowY = (k: number) => invRow + 10 + gh.slice(0, k).reduce((a, b) => a + b + 18, 0) + gh[k]! / 2;
  const outH = Math.max(GH, n * 16);
  const midY = (rowY(0) + rowY(n - 1)) / 2;
  const outY = midY - outH / 2;
  const outTip = x2 + (mode === 'nand' ? GW / 2 + GH / 2 : GW) + 8;
  const h = Math.max(rowY(n - 1) + gh[n - 1]! / 2, outY + outH) + 12;
  const pinY = (k: number) => outY + ((k + 1) * outH) / (n + 1);
  const inPin = (gy: number, i: number, m: number) => gy + ((i + 1) * Math.max(GH, m * 14)) / (m + 1);
  return (
    <Svg width={Math.max(outTip + 40, inv.length * 92 + 14)} height={h}>
      {inv.map((g, i) => (
        <G key={g.id}>
          <Line x1={8 + i * 92} y1={24} x2={22 + i * 92} y2={24} stroke={c.text} />
          <SvgText x={4 + i * 92} y={14} fontSize={11} fill={c.text}>
            {g.inputs[0]!}
          </SvgText>
          <Gate x={22 + i * 92} y={24 - GH / 2} mode={mode} color={c.warning} label="" />
          <SvgText x={22 + i * 92 + GW + 12} y={28} fontSize={11} fontWeight="bold" fill={c.text}>
            {`${g.inputs[0]!}'`}
          </SvgText>
        </G>
      ))}
      {out.inputs.map((s, k) => {
        const g = r.gates.find((x) => x.id === s);
        const y = rowY(k);
        const turn = tip + 14 + k * 12;
        return (
          <G key={`row-${k}`}>
            {g ? (
              <G>
                {g.inputs.map((lit, i) => (
                  <G key={`${g.id}-${i}`}>
                    <Line x1={x1 - 26} y1={inPin(y - gh[k]! / 2, i, g.inputs.length)} x2={x1 + 4} y2={inPin(y - gh[k]! / 2, i, g.inputs.length)} stroke={c.text} />
                    <SvgText x={x1 - 28} y={inPin(y - gh[k]! / 2, i, g.inputs.length) + 4} fontSize={11} textAnchor="end" fill={c.text}>
                      {lit}
                    </SvgText>
                  </G>
                ))}
                <Gate x={x1} y={y - gh[k]! / 2} h={gh[k]} mode={mode} color={c.accent} label={g.id} />
              </G>
            ) : (
              <G>
                <SvgText x={x1 - 28} y={y + 4} fontSize={11} fontWeight="bold" textAnchor="end" fill={c.text}>
                  {s}
                </SvgText>
                <Line x1={x1 - 26} y1={y} x2={tip} y2={y} stroke={c.text} />
              </G>
            )}
            <Path d={`M ${tip} ${y} L ${turn} ${y} L ${turn} ${pinY(k)} L ${x2 + 4} ${pinY(k)}`} fill="none" stroke={c.text} />
          </G>
        );
      })}
      <Gate x={x2} y={outY} h={outH} mode={mode} color={c.secondary} label="out" />
      <Line x1={outTip} y1={midY} x2={outTip + 22} y2={midY} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={outTip + 24} y={midY + 4} fontSize={12} fontWeight="bold" fill={c.text}>
        F
      </SvgText>
    </Svg>
  );
}

export default function NandNorLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<NandNorMode>(e0.mode);
  const [expr, setExpr] = useState(e0.expr);
  const [comp, setComp] = useState(e0.comp);
  const parsed = parseNandNor(mode, expr, comp);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NandNorResult>(() => solveNandNor(parseNandNor(e0.mode, e0.expr, e0.comp).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNandNor(parsed.values));
  const r = last;
  const G = r.input.mode === 'nand' ? 'NAND' : 'NOR';
  const rows = r.table.length <= 16 ? r.table : r.table.filter((_, i) => i < 8 || i >= r.table.length - 8);

  return (
    <Screen title="NAND-only and NOR-only circuits" subtitle="NAND and NOR are universal gates. Turn a sum of products into NAND–NAND, or a product of sums into NOR–NOR, count the gates, and check every row of the truth table." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={mode === x.mode && expr === x.expr && comp === x.comp}
                  onPress={() => {
                    setMode(x.mode);
                    setExpr(x.expr);
                    setComp(x.comp);
                  }}
                  testID={`nn-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Sum of products → NAND–NAND" selected={mode === 'nand'} onPress={() => setMode('nand')} testID="nn-mode-nand" />
              <Chip label="Product of sums → NOR–NOR" selected={mode === 'nor'} onPress={() => setMode('nor')} testID="nn-mode-nor" />
            </Row>
            <Input label={mode === 'nand' ? "Sum of products, ' for NOT (such as AB' + CD)" : "Product of sums, ' for NOT (such as (A + B')(C + D))"} value={expr} onChangeText={setExpr} autoCapitalize="characters" autoCorrect={false} testID="nn-expr" />
            <Row wrap gap={space.xs}>
              <Chip label="Complemented inputs available" selected={comp} onPress={() => setComp(true)} testID="nn-comp-yes" />
              <Chip label="Only A, B, C… (make the NOTs)" selected={!comp} onPress={() => setComp(false)} testID="nn-comp-no" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="nn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="nn-demorgan" style={{ fontFamily: 'monospace' }}>
              {r.demorgan}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The ${G}–${G} circuit`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.total} ${G} gates: ${r.gates.map((g) => `${g.id} with inputs ${g.inputs.join(', ')}`).join('; ')}.`}>
              <ScrollView horizontal>
                <Circuit r={r} />
              </ScrollView>
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="g" label={`first-level ${G}`} />
              <LegendItem color={c.secondary} mark="out" label={`output ${G}`} />
              {r.inverters.length ? <LegendItem color={c.warning} mark="'" label={`${G} with inputs tied: an inverter`} /> : null}
            </Row>
            <MonoTable label="Gates" header={['Gate', 'Inputs']} rows={r.gates.map((g) => [g.id, g.inputs.join(', ')])} testID="nn-gates" />
            <T variant="small" testID="nn-counts">
              {`${r.total} ${G} gates in ${r.levels} level${r.levels === 1 ? '' : 's'}, ${r.gateInputs} gate inputs.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Truth table check</T>
            <MonoTable label="Expression against circuit" header={[...r.vars, 'F', 'circuit']} rows={rows.map((x) => [...x.values.map(String), String(x.expr), String(x.net)])} testID="nn-table" />
            {r.table.length > rows.length ? (
              <T variant="caption" tone="faint">
                {`First and last 8 of ${r.table.length} rows shown; all ${r.table.length} were checked.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"AB + CD = ((AB)'·(CD)')'\n(A + B)(C + D) = ((A + B)' + (C + D)')'"}
            </T>
            <T variant="small">{'Sum of products → NAND–NAND: replace every AND and the final OR with NAND. Product of sums → NOR–NOR: replace every OR and the final AND with NOR.'}</T>
            <T variant="small">{'A term with a single literal needs no first-level gate: it enters the output gate complemented. Without complemented inputs, a NAND (or NOR) with its inputs tied together makes each NOT.'}</T>
            <T variant="caption" tone="faint">
              {'The expression is built as typed, not minimised first (use the K-map lab for that). Gate fan-in is not limited, and gate inputs count each inverter as one input.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nandnor" />
      </Stack>
    </Screen>
  );
}
