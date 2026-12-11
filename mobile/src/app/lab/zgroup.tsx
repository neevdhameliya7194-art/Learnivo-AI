import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { ZG_OPS, parseZGroup, solveZGroup, zgName, type ZgOp, type ZgResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; n: string; op: ZgOp; a: string };
const EXAMPLES: Ex[] = [
  { label: 'Z₁₂, element 8', n: '12', op: 'add', a: '8' },
  { label: 'Z₇*, primitive root 3', n: '7', op: 'mul', a: '3' },
  { label: 'Z₈* is not cyclic', n: '8', op: 'mul', a: '3' },
  { label: 'Z₁₅*, element 2', n: '15', op: 'mul', a: '2' },
];

/** The group's elements on a circle; ⟨a⟩ is joined in the order a, a², a³, … back to the identity. */
function CycleWheel({ r, width }: { r: ZgResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 340);
  const cx = width / 2;
  const cy = size / 2;
  const rad = size / 2 - 22;
  const els = r.elements.map((e) => e.value);
  const pos = new Map(els.map((v, i) => [v, { x: cx + rad * Math.sin((2 * Math.PI * i) / els.length), y: cy - rad * Math.cos((2 * Math.PI * i) / els.length) }]));
  const inCycle = new Set(r.powers);
  const gens = new Set(r.generators);
  const dot = els.length > 30 ? 9 : 13;
  const path = [r.identity, ...r.powers];
  return (
    <Svg width={width} height={size}>
      {path.slice(1).map((v, i) => {
        const from = pos.get(path[i]!)!;
        const to = pos.get(v)!;
        return <Line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={c.accent} strokeWidth={2} strokeOpacity={0.8} />;
      })}
      {els.map((v) => {
        const p = pos.get(v)!;
        const on = inCycle.has(v);
        return (
          <G key={v}>
            <Circle cx={p.x} cy={p.y} r={dot} fill={on ? c.accent : c.secondary} fillOpacity={on ? 0.35 : 0.12} stroke={gens.has(v) ? c.text : on ? c.accent : c.secondary} strokeWidth={gens.has(v) ? 2 : 1} />
            <SvgText x={p.x} y={p.y + 4} fontSize={els.length > 30 ? 8 : 11} fontWeight={v === r.input.a ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {String(v)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ZGroupLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseZGroup(v.n, v.op, v.a);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZgResult>(() => solveZGroup(parseZGroup(e0.n, e0.op, e0.a).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveZGroup(parsed.values));
  const r = last;
  const name = zgName(r.input.n, r.input.op);
  const els = r.elements.map((e) => e.value);

  return (
    <Screen title="Groups: integers modulo n" subtitle="Zₙ under addition and Zₙ* under multiplication: orders, inverses, generators, cyclic subgroups and Lagrange's theorem." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`zg-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {ZG_OPS.map((o) => (
                <Chip key={o.id} label={o.name} selected={v.op === o.id} onPress={() => setV((x) => ({ ...x, op: o.id }))} testID={`zg-op-${o.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Modulus n (2 to 60)" value={v.n} onChangeText={(t) => setV((x) => ({ ...x, n: t }))} keyboardType="number-pad" testID="zg-n" />
              </View>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Element a" value={v.a} onChangeText={(t) => setV((x) => ({ ...x, a: t }))} keyboardType="numbers-and-punctuation" testID="zg-a" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="zg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="zg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="zg-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`⟨${r.input.a}⟩ inside ${name}`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The ${r.size} elements of ${name} on a circle. The cycle from ${r.identity} through ${r.powers.join(', ')} is joined by lines.`}
            >
              <CycleWheel r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label={`In ⟨${r.input.a}⟩, joined in order`} />
              <LegendItem color={c.secondary} mark="○" label="Not in ⟨a⟩" />
              <LegendItem color={c.text} mark="◎" label="Generator (thick ring)" />
            </Row>
            {r.table ? (
              <MonoTable
                label={`Cayley table of ${name}`}
                testID="zg-table"
                header={[r.input.op === 'add' ? '+' : '×', ...els.map(String)]}
                rows={r.table.map((row, i) => [String(els[i]), ...row.map(String)])}
              />
            ) : (
              <T variant="caption" tone="faint">{`The Cayley table is shown for groups of order ${12} or less; this one has order ${r.size}.`}</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The order of a is the smallest k with aᵏ equal to the identity (k·a ≡ 0 for addition). In Zₙ the order of a is n/gcd(a, n), so the generators are the numbers coprime to n.'}</T>
            <T variant="small">{"Lagrange's theorem: the order of a subgroup, and so of every element, divides the order of the group. Zₙ* has φ(n) elements and is cyclic only for n = 2, 4, pᵏ and 2pᵏ (p an odd prime); its generators are the primitive roots."}</T>
            <T variant="caption" tone="faint">
              {'Lists cyclic subgroups ⟨a⟩ only. Every subgroup of Zₙ is cyclic, but Zₙ* can also have non-cyclic subgroups (Z₈* itself is one), which are not listed separately.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="zgroup" />
      </Stack>
    </Screen>
  );
}
