import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { FLITCH_EXAMPLES, flitchMillion, fmtFlitch, parseFlitch, solveFlitch, type FlitchFields, type FlitchResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = FlitchFields;

/** The real section, and the stress over the depth in each material. */
function Section({ r }: { r: FlitchResult }) {
  const { c } = useTheme();
  const { b, d, t, h, plates } = r.input;
  const k = Math.min(110 / (b + 2 * t), 150 / d);
  const [cx, cy] = [70, 100];
  const half = (b * k) / 2;
  const tw = Math.max(2.5, t * k);
  const [dy, hy] = [(d * k) / 2, (h * k) / 2];
  // In the middle, the plate sits between two halves of the timber.
  const xs = plates === 2 ? [cx - half - tw, cx + half] : [cx - tw / 2];
  const gap = tw / 2;
  const S = (v: number) => (v / Math.max(r.sSteel, r.sWood)) * 60;
  const ax = 232;
  return (
    <Svg width={310} height={206}>
      <G>
        {(plates === 2 ? [{ x: cx - half, w: 2 * half }] : [{ x: cx - half - gap, w: half }, { x: cx + gap, w: half }]).map((q) => (
          <Rect key={q.x} x={q.x} y={cy - dy} width={q.w} height={2 * dy} fill={c.warning} fillOpacity={0.3} stroke={c.warning} strokeWidth={1.4} />
        ))}
        {xs.map((x) => (
          <Rect key={x} x={x} y={cy - hy} width={tw} height={2 * hy} fill={c.secondary} />
        ))}
        <Line x1={4} x2={306} y1={cy} y2={cy} stroke={c.textMuted} strokeWidth={1.2} strokeDasharray="6 4" />
        <Line x1={ax} x2={ax} y1={cy - dy} y2={cy + dy} stroke={c.text} strokeWidth={1.4} />
        <Polygon points={`${ax},${cy} ${ax - S(r.sSteel)},${cy - hy} ${ax},${cy - hy}`} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1.6} />
        <Polygon points={`${ax},${cy} ${ax + S(r.sSteel)},${cy + hy} ${ax},${cy + hy}`} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1.6} />
        <Polygon points={`${ax},${cy} ${ax - S(r.sWood)},${cy - dy} ${ax},${cy - dy}`} fill={c.warning} fillOpacity={0.5} stroke={c.warning} strokeWidth={1.6} />
        <Polygon points={`${ax},${cy} ${ax + S(r.sWood)},${cy + dy} ${ax},${cy + dy}`} fill={c.warning} fillOpacity={0.5} stroke={c.warning} strokeWidth={1.6} />
        <SvgText x={cx} y={14} fontSize={12} textAnchor="middle" fill={c.text}>
          section
        </SvgText>
        <SvgText x={ax} y={14} fontSize={12} textAnchor="middle" fill={c.text}>
          stress
        </SvgText>
        <SvgText x={cx} y={198} fontSize={12} textAnchor="middle" fill={c.text}>
          {`${fmtFlitch(b)} × ${fmtFlitch(d)} mm`}
        </SvgText>
        <SvgText x={ax} y={198} fontSize={12} textAnchor="middle" fill={c.text}>
          {`${fmtFlitch(r.sWood)} and ${fmtFlitch(r.sSteel)} MPa`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** The same beam as if the steel were timber, m times as broad. */
function Equal({ r }: { r: FlitchResult }) {
  const { c } = useTheme();
  const { b, d, t, h, plates, m } = r.input;
  const wide = m * t * plates;
  const k = Math.min(280 / (b + wide), 110 / d);
  const [bw, side, dy, hy] = [b * k, (wide * k) / 2, d * k, h * k];
  return (
    <Svg width={310} height={150}>
      <G>
        <Rect x={155 - bw / 2 - side} y={62 - hy / 2} width={side} height={hy} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1.4} />
        <Rect x={155 + bw / 2} y={62 - hy / 2} width={side} height={hy} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1.4} />
        <Rect x={155 - bw / 2} y={62 - dy / 2} width={bw} height={dy} fill={c.warning} fillOpacity={0.3} stroke={c.warning} strokeWidth={1.4} />
        <SvgText x={155} y={140} fontSize={12} textAnchor="middle" fill={c.text}>
          {`${fmtFlitch(b)} + ${fmtFlitch(m)} × ${fmtFlitch(plates * t)} = ${fmtFlitch(b + wide)} mm broad`}
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'b', label: 'Timber breadth (mm)' },
  { key: 'd', label: 'Timber depth (mm)' },
  { key: 't', label: 'Plate thickness (mm)' },
  { key: 'h', label: 'Plate depth (mm)' },
  { key: 'plates', label: 'Plates (1 or 2)' },
  { key: 'm', label: 'Es ÷ Ew' },
  { key: 'wood', label: 'Safe in timber (MPa)' },
  { key: 'steel', label: 'Safe in steel (MPa)' },
];
const pickFields = (e: Fields): Fields => ({ b: e.b, d: e.d, t: e.t, h: e.h, plates: e.plates, m: e.m, wood: e.wood, steel: e.steel });
const START = pickFields(FLITCH_EXAMPLES[0]!.fields);

export default function FlitchLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const parsed = parseFlitch(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FlitchResult>(() => solveFlitch(parseFlitch(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFlitch(parsed.values));
  const r = last;
  const f = fmtFlitch;
  const { b, d, t: thick, h, plates, m, wood, steel } = r.input;

  return (
    <Screen title="Flitched beam" subtitle="Two materials bend as one. The stiffer one takes most of the load." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FLITCH_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e.fields)) === JSON.stringify(t)} onPress={() => setT(pickFields(e.fields))} testID={`flb-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`flb-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="flb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="flb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">At the greatest safe moment</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Section and stress. The outer timber carries ${f(r.sWood)} megapascals and the outer steel ${f(r.sSteel)}.`} style={{ alignItems: 'center' }}>
              <Section r={r} />
            </View>
            <T variant="smallStrong">The equal timber section</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Equal timber section, ${f(b + m * thick * plates)} millimetres broad where the steel is.`} style={{ alignItems: 'center' }}>
              <Equal r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="▮" label="timber" />
              <LegendItem color={c.secondary} mark="▮" label="steel, or steel turned into timber" />
              <LegendItem color={c.textMuted} mark="¦" label="neutral axis" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The working</T>
            <T variant="small" testID="flb-iwood">{`Timber: I = ${f(b)} × ${f(d)}³ ÷ 12 = ${flitchMillion(r.iWood)} mm⁴.`}</T>
            <T variant="small" testID="flb-isteel">{`Steel: I = ${plates} × ${f(thick)} × ${f(h)}³ ÷ 12 = ${flitchMillion(r.iSteel)} mm⁴.`}</T>
            <T variant="small" testID="flb-equal">{`Together, as timber: ${flitchMillion(r.iWood)} + ${f(m)} × ${flitchMillion(r.iSteel)} = ${flitchMillion(r.iEqual)} mm⁴.`}</T>
            <T variant="small" testID="flb-bywood">{`Timber at ${f(wood)} MPa allows ${f(wood)} × I ÷ ${f(d / 2)} = ${f(r.byWood)} kN·m.`}</T>
            <T variant="small" testID="flb-bysteel">{`Steel at ${f(steel)} MPa allows ${f(steel)} × I ÷ (${f(m)} × ${f(h / 2)}) = ${f(r.bySteel)} kN·m.`}</T>
            <T variant="small" testID="flb-share">{`The steel carries ${f(100 * r.share)}% of the moment.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'I = I(timber) + m · I(steel)\nσ(steel) = m · σ(timber) at the same height'}
            </T>
            <T variant="small">{'Bolted together, both materials stretch by the same amount at the same height. Steel is about 15 to 20 times as stiff, so it takes that many times the stress.'}</T>
            <T variant="small">{'Make the steel broader in the drawing, never deeper. A change of depth would change the strain.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: elastic bending, plates centred on the timber, no slip at the bolts and no check of the bolts, shear or deflection. Timber also creeps with the years, which moves more load to the steel.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="flitch" />
      </Stack>
    </Screen>
  );
}
