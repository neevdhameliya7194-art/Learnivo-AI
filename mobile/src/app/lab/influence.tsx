import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { influenceOrdinate, parseInfluence, showInfluence, solveInfluence, type InfluenceKind, type InfluencePosition, type InfluenceResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Four-axle lorry', span: '20', section: '8', loads: '40, 100 @ 3, 100 @ 5, 60 @ 9' },
  { label: 'Two equal wheels', span: '12', section: '6', loads: '80, 80 @ 3' },
  { label: 'One load', span: '10', section: '4', loads: '100' },
  { label: 'Span shorter than the train', span: '4', section: '2', loads: '50, 50 @ 6' },
];

type View4 = 'moment' | 'shear' | 'shearNeg' | 'reaction';
const VIEWS: { key: View4; label: string; kind: InfluenceKind; unit: string; name: string }[] = [
  { key: 'moment', label: 'Moment', kind: 'moment', unit: 'kN·m', name: 'moment at the section' },
  { key: 'shear', label: 'Shear, positive', kind: 'shear', unit: 'kN', name: 'positive shear at the section' },
  { key: 'shearNeg', label: 'Shear, negative', kind: 'shear', unit: 'kN', name: 'negative shear at the section' },
  { key: 'reaction', label: 'Reaction at A', kind: 'reaction', unit: 'kN', name: 'reaction at A' },
];

/** The beam with the train in its worst position, above the influence line it is read from. */
function Diagram({ r, pos, kind, width }: { r: InfluenceResult; pos: InfluencePosition; kind: InfluenceKind; width: number }) {
  const { c } = useTheme();
  const { span, section, loads } = r.input;
  const left = 26;
  const right = width - 26;
  const beamY = 74;
  const X = (x: number) => left + (x / span) * (right - left);
  const most = kind === 'moment' ? r.peak : 1;
  const base = kind === 'shear' ? 178 : 208;
  const Y = (y: number) => base - (y / most) * (kind === 'shear' ? 62 : 88);
  const line =
    kind === 'moment'
      ? [[0, 0], [section, r.peak], [span, 0]]
      : kind === 'reaction'
        ? [[0, 1], [span, 0]]
        : [[0, 0], [section, influenceOrdinate('shear', span, section, section, 'left')], [section, influenceOrdinate('shear', span, section, section, 'right')], [span, 0]];
  return (
    <Svg width={width} height={252}>
      {pos.at.map((q, i) =>
        q ? (
          <G key={i}>
            <Line x1={X(q.x)} y1={34} x2={X(q.x)} y2={beamY - 8} stroke={c.danger} strokeWidth={2.4} />
            <Polygon points={`${X(q.x) - 5},${beamY - 10} ${X(q.x) + 5},${beamY - 10} ${X(q.x)},${beamY - 2}`} fill={c.danger} />
            <SvgText x={X(q.x)} y={i % 2 ? 14 : 28} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {showInfluence(loads[i]!.p)}
            </SvgText>
          </G>
        ) : null,
      )}
      <Line x1={X(0)} y1={beamY} x2={X(span)} y2={beamY} stroke={c.text} strokeWidth={4} />
      {[0, span].map((x) => (
        <G key={x}>
          <Polygon points={`${X(x)},${beamY + 2} ${X(x) - 8},${beamY + 15} ${X(x) + 8},${beamY + 15}`} fill={c.text} />
          <SvgText x={X(x) + (x ? 16 : -16)} y={beamY + 5} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {x ? 'B' : 'A'}
          </SvgText>
        </G>
      ))}
      <Line x1={X(section)} y1={beamY - 9} x2={X(section)} y2={244} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 4" />
      <Line x1={left} y1={Y(0)} x2={right} y2={Y(0)} stroke={c.text} strokeWidth={1} />
      <Polyline points={line.map(([x, y]) => `${X(x!)},${Y(y!)}`).join(' ')} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2.4} />
      {pos.at.map((q, i) => (q ? <Line key={i} x1={X(q.x)} y1={Y(0)} x2={X(q.x)} y2={Y(q.y)} stroke={c.danger} strokeWidth={3} /> : null))}
      {line
        .filter(([, y]) => y !== 0)
        .map(([x, y]) => (
          <SvgText key={y} x={X(x!) + (x === 0 ? 4 : 0)} y={Y(y!) + (y! < 0 ? 15 : -7)} fontSize={11} fontWeight="700" textAnchor={x === 0 ? 'start' : 'middle'} fill={c.text}>
            {showInfluence(y!)}
          </SvgText>
        ))}
    </Svg>
  );
}

export default function InfluenceLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ span: e0.span, section: e0.section, loads: e0.loads });
  const [view, setView] = useState<View4>('moment');
  const [width, setWidth] = useState(320);
  const parsed = parseInfluence(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InfluenceResult>(() => solveInfluence(parseInfluence(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInfluence(parsed.values));
  const r = last;
  const v = VIEWS.find((x) => x.key === view)!;
  const pos = r[view];
  const sum = pos.at.map((q, i) => (q ? `${showInfluence(r.input.loads[i]!.p)} kN at ${showInfluence(q.x)} m, ordinate ${showInfluence(q.y)}` : `load ${i + 1} off the beam`)).join('; ');

  return (
    <Screen title="Influence lines" subtitle="Where must a moving load stand to do the most harm? One graph answers it for every position." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.span === x.span && f.section === x.section && f.loads === x.loads} onPress={() => setF({ span: x.span, section: x.section, loads: x.loads })} testID={`il-example-${i}`} />
              ))}
            </Row>
            <Input label="Span AB (m)" value={f.span} onChangeText={(span) => setF({ ...f, span })} keyboardType="decimal-pad" testID="il-span" />
            <Input label="Section, metres from A" value={f.section} onChangeText={(section) => setF({ ...f, section })} keyboardType="decimal-pad" testID="il-section" />
            <Input label="Loads in kN from the front, with metres behind the first" value={f.loads} onChangeText={(loads) => setF({ ...f, loads })} autoCorrect={false} testID="il-loads" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="il-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              The train moves from A to B, so the first load is the one nearest B.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="il-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              {VIEWS.map((x) => (
                <Chip key={x.key} label={x.label} selected={view === x.key} onPress={() => setView(x.key)} testID={`il-view-${x.key}`} />
              ))}
            </Row>
            <T variant="small" testID="il-position">
              {`Largest ${v.name}: ${showInfluence(pos.value)} ${v.unit}. Loads: ${sum}.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Beam of ${showInfluence(r.input.span)} m with the train placed for the largest ${v.name}, above its influence line. ${sum}.`}
            >
              <Diagram r={r} pos={pos} kind={v.kind} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="↓" label="Load, and the ordinate under it" />
              <LegendItem color={c.accent} mark="∕" label="Influence line" />
              <LegendItem color={c.warning} mark="┆" label="Section" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="il-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A bending moment diagram shows the moment at every section for loads that stand still. An influence line shows the moment at one section as a load of 1 moves along. The effect of real loads is each load times the ordinate under it, added up.</T>
            <T variant="small">The moment at a section is largest with one of the loads standing on the section. For shear, that load stands just to one side of it.</T>
            <T variant="small">The largest moment anywhere comes under a load when midspan is halfway between that load and the resultant of all the loads on the beam. It is close to midspan, but seldom exactly there.</T>
            <T variant="caption" tone="faint">
              A simply supported beam with point loads only. The train keeps its order and spacing and may be partly off the beam. The beam’s own weight, impact factors, spread loads and trains running the other way are left out.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="influence" />
      </Stack>
    </Screen>
  );
}
