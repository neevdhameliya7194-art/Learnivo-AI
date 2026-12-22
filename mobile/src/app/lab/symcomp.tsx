import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseSymComp, showSymPhasor, solveSymComp, symSize, type SymCompKind, type SymCompResult, type SymPhasor } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  kind: SymCompKind;
  sizes: string[];
  angles: string[];
}

const EXAMPLES: (Form & { label: string })[] = [
  { label: 'Unbalanced voltages', kind: 'V', sizes: ['230', '150', '250'], angles: ['0', '-60', '100'] },
  { label: 'Balanced supply', kind: 'V', sizes: ['230', '230', '230'], angles: ['0', '-120', '120'] },
  { label: 'One line to ground', kind: 'I', sizes: ['12', '0', '0'], angles: ['0', '0', '0'] },
  { label: 'One line open', kind: 'I', sizes: ['10', '10', '0'], angles: ['0', '180', '0'] },
];

/** The given phasors and the three sets, all drawn to one scale. */
function Phasors({ r, width }: { r: SymCompResult; width: number }) {
  const { c } = useTheme();
  const cell = width / 2;
  const rowH = 180;
  const R = Math.min(cell / 2 - 18, 66);
  const top = Math.max(...r.given.map(symSize), ...r.sets.map((s) => symSize(s.phasors[0]!)));
  const colors = [c.danger, c.warning, c.secondary];
  const panels: { title: string; phasors: SymPhasor[] }[] = [{ title: 'Given', phasors: r.given }, ...r.sets.map((s) => ({ title: `${s.name} sequence`, phasors: s.phasors }))];
  return (
    <Svg width={width} height={2 * rowH}>
      {panels.map((panel, i) => {
        const cx = (i % 2) * cell + cell / 2;
        const cy = Math.floor(i / 2) * rowH + 98;
        const together = panel.title.startsWith('Zero');
        const visible = panel.phasors.map((z, k) => ({ z, k })).filter(({ z, k }) => symSize(z) > 1e-6 * top && (!together || k === 0));
        return (
          <G key={panel.title}>
            <SvgText x={cx} y={cy - 82} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {panel.title}
            </SvgText>
            <Circle cx={cx} cy={cy} r={R} fill="none" stroke={c.text} strokeOpacity={0.2} strokeWidth={1} />
            <Line x1={cx - R} y1={cy} x2={cx + R} y2={cy} stroke={c.text} strokeOpacity={0.2} strokeWidth={1} />
            {visible.map(({ z, k }) => {
              const len = symSize(z);
              const [ux, uy] = [z.re / len, -z.im / len];
              const l = (len / top) * R;
              const [x, y] = [cx + ux * l, cy + uy * l];
              const head = Math.min(8, l);
              const color = together ? c.accent : colors[k]!;
              return (
                <G key={k}>
                  <Line x1={cx} y1={cy} x2={x - ux * head * 0.8} y2={y - uy * head * 0.8} stroke={color} strokeWidth={2.6} />
                  <Polygon points={`${x},${y} ${x - ux * head - uy * head * 0.5},${y - uy * head + ux * head * 0.5} ${x - ux * head + uy * head * 0.5},${y - uy * head - ux * head * 0.5}`} fill={color} />
                  <SvgText x={cx + ux * (l + 10)} y={cy + uy * (l + 10) + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {together ? '' : 'abc'[k]}
                  </SvgText>
                </G>
              );
            })}
            {together && visible.length ? (
              <SvgText x={cx} y={cy + R + 14} fontSize={11} textAnchor="middle" fill={c.text}>
                a, b and c together
              </SvgText>
            ) : null}
            {visible.length ? null : (
              <SvgText x={cx} y={cy - 8} fontSize={12} textAnchor="middle" fill={c.text}>
                none
              </SvgText>
            )}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SymCompLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSymComp(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SymCompResult>(() => solveSymComp(parseSymComp(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSymComp(parsed.values));
  const r = last;
  const scale = Math.max(...r.input.phases.map((p) => p.size));
  const change = (key: 'sizes' | 'angles', i: number, v: string) => setF({ ...f, [key]: f[key].map((x, k) => (k === i ? v : x)) });

  return (
    <Screen title="Symmetrical components" subtitle="Split an unbalanced three-phase set into three balanced ones." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.kind === x.kind && f.sizes.join() === x.sizes.join() && f.angles.join() === x.angles.join()} onPress={() => setF(x)} testID={`sym-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Voltages (V)" selected={f.kind === 'V'} onPress={() => setF({ ...f, kind: 'V' })} testID="sym-kind-v" />
              <Chip label="Currents (A)" selected={f.kind === 'I'} onPress={() => setF({ ...f, kind: 'I' })} testID="sym-kind-i" />
            </Row>
            {[0, 1, 2].map((i) => (
              <Row key={i} gap={space.sm}>
                <View style={{ flex: 1 }}>
                  <Input label={`Phase ${'abc'[i]}: size`} value={f.sizes[i]!} onChangeText={(v) => change('sizes', i, v)} keyboardType="decimal-pad" testID={`sym-size-${i}`} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Angle (°)" value={f.angles[i]!} onChangeText={(v) => change('angles', i, v)} keyboardType="numbers-and-punctuation" testID={`sym-angle-${i}`} />
                </View>
              </Row>
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sym-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="sym-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sym-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Phasor diagrams, one scale</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Phasor diagrams. Given: a ${showSymPhasor(r.given[0]!, scale)}, b ${showSymPhasor(r.given[1]!, scale)}, c ${showSymPhasor(r.given[2]!, scale)}. ${r.sets.map((s) => `${s.name} sequence, phase a: ${showSymPhasor(s.phasors[0]!, scale)}`).join('. ')}.`}
            >
              <Phasors r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="a" label="Phase a" />
              <LegendItem color={c.warning} mark="b" label="Phase b" />
              <LegendItem color={c.secondary} mark="c" label="Phase c" />
              <LegendItem color={c.accent} mark="0" label="All three, zero sequence" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Adding the sets back together</T>
            {[0, 1, 2].map((p) => (
              <T key={p} variant="small" testID="sym-check">
                {`Phase ${'abc'[p]}: ${r.sets.map((s) => showSymPhasor(s.phasors[p]!, scale)).join(' + ')} = ${showSymPhasor(r.given[p]!, scale)}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The operator a = 1∠120° turns a phasor by a third of a circle, so a² = 1∠−120° and 1 + a + a² = 0.</T>
            <T variant="small">Positive sequence: the normal order a, b, c. Negative sequence: the reverse order a, c, b, which makes a motor heat up and pull backwards. Zero sequence: all three in step, which needs a neutral or earth path to flow.</T>
            <T variant="small">For a single line-to-ground fault the three components are equal. For a fault between two lines with no earth, the zero sequence is 0.</T>
            <T variant="caption" tone="faint">
              Steady sine waves of one frequency; the components are given for phase a. This page splits phasors you already know. It does not work out fault currents from sequence impedances.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="symcomp" />
      </Stack>
    </Screen>
  );
}
