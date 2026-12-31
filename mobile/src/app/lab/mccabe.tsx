import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { MCCABE_EXAMPLES, MCCABE_MAX_STAGES, fmtMccabe, mccabeTrade, mccabeVapour, parseMccabe, solveMccabe, type MccabeFields, type MccabeResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const X = (v: number) => 38 + v * 250;
const Y = (v: number) => 260 - v * 250;
const CURVE = Array.from({ length: 101 }, (_, i) => i / 100);

/** Equilibrium curve, operating lines, feed line and the stages up to the current one. */
function Diagram({ r, at }: { r: MccabeResult; at: number }) {
  const { c } = useTheme();
  const { alpha, feed, top, bottom } = r.input;
  const stairs = [`${X(top)},${Y(top)}`];
  r.stages.slice(0, at + 1).forEach((s, i) => {
    stairs.push(`${X(s.x)},${Y(s.y)}`);
    stairs.push(`${X(s.x)},${Y(i === r.stages.length - 1 ? s.x : s.below)}`);
  });
  return (
    <Svg width={300} height={296}>
      <G>
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => (
          <G key={v}>
            <Line x1={X(v)} x2={X(v)} y1={Y(0)} y2={Y(1)} stroke={c.border} strokeWidth={1} />
            <Line x1={X(0)} x2={X(1)} y1={Y(v)} y2={Y(v)} stroke={c.border} strokeWidth={1} />
            <SvgText x={X(v)} y={275} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(v)}
            </SvgText>
            <SvgText x={33} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
              {String(v)}
            </SvgText>
          </G>
        ))}
        <Line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke={c.text} strokeWidth={1.2} />
        <Polyline points={CURVE.map((v) => `${X(v)},${Y(mccabeVapour(alpha, v))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.4} />
        <Line x1={X(feed)} y1={Y(feed)} x2={X(r.pinch.x)} y2={Y(r.pinch.y)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
        <Line x1={X(top)} y1={Y(top)} x2={X(r.cross.x)} y2={Y(r.cross.y)} stroke={c.secondary} strokeWidth={2.4} />
        <Line x1={X(bottom)} y1={Y(bottom)} x2={X(r.cross.x)} y2={Y(r.cross.y)} stroke={c.secondary} strokeWidth={2.4} />
        <Polyline points={stairs.join(' ')} fill="none" stroke={c.danger} strokeWidth={2} strokeLinejoin="round" />
        <SvgText x={X(0.5)} y={291} fontSize={12} textAnchor="middle" fill={c.text}>
          x: light part in the liquid
        </SvgText>
        <SvgText x={X(0.04)} y={Y(0.93)} fontSize={12} fill={c.text}>
          y: in the vapour
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof MccabeFields; label: string }[] = [
  { key: 'alpha', label: 'Relative volatility α' },
  { key: 'reflux', label: 'Reflux ratio L ÷ D' },
  { key: 'feed', label: 'Feed (mole fraction)' },
  { key: 'q', label: 'Feed quality q (0 to 1.5)' },
  { key: 'top', label: 'Top product' },
  { key: 'bottom', label: 'Bottom product' },
];
const START = MCCABE_EXAMPLES[0]!.fields;

export default function MccabeLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MccabeFields>(START);
  const parsed = parseMccabe(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MccabeResult>(() => solveMccabe(parseMccabe(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMccabe(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify(r.input));
  const f = fmtMccabe;
  const i = r.input;
  const trade = mccabeTrade(i);

  return (
    <Screen title="Distillation column" subtitle="Count the stages by drawing a staircase." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MCCABE_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`mct-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`mct-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mct-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="mct-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mct-exact">{`Counting only part of the last step: ${f(r.exact)} stages.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Stage ${s.index + 1} of ${r.stages.length}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Staircase of ${s.index + 1} stages between the equilibrium curve and the operating lines.`} style={{ alignItems: 'center' }}>
              <Diagram r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="⌒" label="equilibrium" />
              <LegendItem color={c.secondary} mark="╱" label="operating lines" />
              <LegendItem color={c.warning} mark="¦" label="feed line" />
              <LegendItem color={c.danger} mark="┐" label="stages" />
            </Row>
            <StepControls s={s} note={r.stages[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two limits</T>
            <T variant="small" testID="mct-least">{`Smallest reflux: the feed line meets the curve at x = ${f(r.pinch.x)}, y = ${f(r.pinch.y)}. (${f(i.top)} − ${f(r.pinch.y)}) ÷ (${f(r.pinch.y)} − ${f(r.pinch.x)}) = ${f(r.minReflux)}. At this value the staircase never gets past the feed.`}</T>
            <T variant="small" testID="mct-fenske">{`Fewest stages (Fenske, all vapour sent back): ln[(${f(i.top)} ÷ ${f(1 - i.top)}) × (${f(1 - i.bottom)} ÷ ${f(i.bottom)})] ÷ ln ${f(i.alpha)} = ${f(r.minStages)}.`}</T>
            <T variant="small" testID="mct-share">{`Products: of every 100 moles fed, ${f(100 * r.topShare)} leave at the top and ${f(100 * (1 - r.topShare))} at the bottom.`}</T>
            {trade.length ? <MonoTable label="Stages needed at different reflux ratios" header={['× smallest', 'Reflux', 'Stages']} rows={trade.map((x) => [String(x.times), f(x.reflux), x.stages === null ? `over ${MCCABE_MAX_STAGES}` : String(x.stages)])} testID="mct-table" /> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each step of the staircase is one ideal stage: across to the curve (the liquid and vapour leaving a stage are in balance), then down to the operating line (what flows past between two stages).'}</T>
            <T variant="small">{'More reflux means fewer stages but more heat for every mole of product. Real columns often run at 1.2 to 1.5 times the smallest reflux.'}</T>
            <T variant="small">{'The feed line passes through the feed point on the diagonal. It stands upright for a boiling liquid (q = 1) and lies flat for a vapour ready to condense (q = 0).'}</T>
            <T variant="caption" tone="faint">
              {'Two parts only, constant relative volatility and equal molar flows in each section. The condenser turns all the vapour to liquid. Real trays are less than ideal: divide by the tray efficiency to get their number.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mccabe" />
      </Stack>
    </Screen>
  );
}
