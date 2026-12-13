import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { BUCKINGHAM_DIMS, parseBuckingham, solveBuckingham, type BuckinghamResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  vars: string;
  rep: string;
}

const EXAMPLES: Example[] = [
  { label: 'Drag on a sphere', vars: 'F: M L T^-2\nρ: M L^-3\nV: L T^-1\nD: L\nμ: M L^-1 T^-1', rep: 'ρ V D' },
  { label: 'Pipe pressure drop', vars: 'Δp: M L^-1 T^-2\nℓ: L\nμ: M L^-1 T^-1\nε: L\nD: L\nV: L T^-1\nρ: M L^-3', rep: '' },
  { label: 'Pendulum', vars: 't: T\nm: M\nℓ: L\ng: L T^-2', rep: 'm ℓ g' },
  { label: 'Convection (with Θ)', vars: 'h: M T^-3 Θ^-1\nk: M L T^-3 Θ^-1\nD: L\nV: L T^-1\nρ: M L^-3\nμ: M L^-1 T^-1\nc: L^2 T^-2 Θ^-1', rep: 'k D V ρ' },
];

/** The dimension matrix: one row per variable, one column per dimension used; repeating rows tinted. */
function Matrix({ r, width }: { r: BuckinghamResult; width: number }) {
  const { c } = useTheme();
  const dims = BUCKINGHAM_DIMS.map((d, i) => ({ d, i })).filter(({ d }) => r.usedDims.includes(d));
  const nameW = 70;
  const rowH = 26;
  const top = 26;
  const colW = Math.min(56, Math.max(36, (width - nameW - 8) / Math.max(1, dims.length)));
  const w = nameW + colW * dims.length + 4;
  const h = top + rowH * r.input.vars.length + 6;
  return (
    <Svg width={Math.min(width, Math.max(w, 160))} height={h}>
      <G>
        {dims.map(({ d }, j) => (
          <SvgText key={d} x={nameW + colW * (j + 0.5)} y={16} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
            {d}
          </SvgText>
        ))}
        {r.input.vars.map((v, i) => {
          const y = top + i * rowH;
          const rep = r.repeating.includes(v.name);
          return (
            <G key={v.name}>
              <Rect x={0} y={y} width={w - 4} height={rowH - 2} rx={4} fill={rep ? c.accent : i === 0 ? c.secondary : c.text} fillOpacity={rep ? 0.2 : i === 0 ? 0.16 : 0.04} stroke={rep ? c.accent : i === 0 ? c.secondary : 'none'} strokeWidth={1.2} />
              <SvgText x={8} y={y + 17} fontSize={12} fontWeight={rep || i === 0 ? 'bold' : 'normal'} fill={c.text}>
                {v.name}
              </SvgText>
              {dims.map(({ d, i: di }, j) => (
                <SvgText key={d} x={nameW + colW * (j + 0.5)} y={y + 17} fontSize={12} fill={c.text} textAnchor="middle">
                  {String(v.dims[di]).replace('-', '−')}
                </SvgText>
              ))}
            </G>
          );
        })}
        <Line x1={nameW - 6} y1={top - 2} x2={nameW - 6} y2={h - 4} stroke={c.text} strokeOpacity={0.4} />
      </G>
    </Svg>
  );
}

export default function BuckinghamLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vars, setVars] = useState(e0.vars);
  const [rep, setRep] = useState(e0.rep);
  const [width, setWidth] = useState(320);
  const parsed = parseBuckingham(vars, rep);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BuckinghamResult>(() => solveBuckingham(parseBuckingham(e0.vars, e0.rep).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBuckingham(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setVars(e.vars);
    setRep(e.rep);
  };

  return (
    <Screen title="Buckingham π theorem" subtitle="Dimensional analysis: how many dimensionless groups a problem has, and what they are, from the dimensions of its variables." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={vars === e.vars && rep === e.rep} onPress={() => apply(e)} testID={`bk-example-${i}`} />
              ))}
            </Row>
            <Input label="Variables with dimensions, the dependent one first (like F: M L T^-2)" value={vars} onChangeText={setVars} multiline numberOfLines={6} autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140 }} testID="bk-vars" />
            <Input label="Repeating variables (leave empty to choose automatically)" value={rep} onChangeText={setRep} autoCapitalize="none" autoCorrect={false} testID="bk-rep" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="bk-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Dimension matrix</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Powers of ${r.usedDims.join(', ')} for each variable: ${r.input.vars.map((v) => `${v.name} ${v.dims.filter((_, i) => r.usedDims.includes(BUCKINGHAM_DIMS[i]!)).join(' ')}`).join('; ')}. Rank ${r.rank}. Repeating: ${r.repeating.join(', ')}.`}
            >
              <Matrix r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Dependent variable" />
              <LegendItem color={c.accent} mark="■" label="Repeating variable" />
            </Row>
            <T variant="small" testID="bk-rank">
              {`Rank ${r.rank}, so ${r.input.vars.length} − ${r.rank} = ${r.groups.length} group${r.groups.length === 1 ? '' : 's'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'n variables in k fundamental dimensions (rank k of the dimension matrix) give n − k independent dimensionless π groups.'}</T>
            <T variant="small">{'Repeating variables: k of them, together containing every dimension, dimensionally independent, and not the dependent variable. Usually a fluid property, a velocity and a length.'}</T>
            <T variant="small">{'A different choice of repeating variables gives different but equivalent groups (products and powers of each other), such as Reynolds, Froude and Euler numbers.'}</T>
            <T variant="caption" tone="faint">
              {'The theorem gives the form of the relation, not the function φ: that comes from experiments. It cannot tell you if a variable that matters was left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="buckingham" />
      </Stack>
    </Screen>
  );
}
