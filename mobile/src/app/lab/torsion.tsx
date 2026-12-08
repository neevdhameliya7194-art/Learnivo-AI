import { useState } from 'react';
import { View } from 'react-native';
import { parseTorsion, solveTorsion, type ShaftDrive, type ShaftShape, type TorsionResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

interface Fields {
  outer: string;
  inner: string;
  length: string;
  modulus: string;
  torque: string;
  power: string;
  speed: string;
}
const EXAMPLES: { label: string; shape: ShaftShape; drive: ShaftDrive; f: Fields }[] = [
  { label: 'Solid 50 mm, 1000 N·m', shape: 'solid', drive: 'torque', f: { outer: '50', inner: '30', length: '2', modulus: '80', torque: '1000', power: '75', speed: '300' } },
  { label: 'Hollow 50 / 30 mm', shape: 'hollow', drive: 'torque', f: { outer: '50', inner: '30', length: '2', modulus: '80', torque: '1000', power: '75', speed: '300' } },
  { label: '75 kW at 300 rev/min', shape: 'solid', drive: 'power', f: { outer: '60', inner: '30', length: '1.5', modulus: '80', torque: '1000', power: '75', speed: '300' } },
  { label: 'Aluminium tube', shape: 'hollow', drive: 'torque', f: { outer: '40', inner: '32', length: '1', modulus: '26', torque: '150', power: '75', speed: '300' } },
];
const sameFields = (a: Fields, b: Fields) => (Object.keys(a) as (keyof Fields)[]).every((k) => a[k] === b[k]);

interface Shown {
  key: string;
  r: TorsionResult;
}
const solve = (shape: ShaftShape, drive: ShaftDrive, f: Fields): { shown?: Shown; error?: string } => {
  const p = parseTorsion(shape, drive, f);
  if (!p.input) return { error: p.error };
  const i = p.input;
  return { shown: { key: [i.shape, i.drive, i.outer, i.inner, i.length, i.modulus, i.torque, i.power, i.speed].join('|'), r: solveTorsion(i) } };
};

export default function TorsionLab() {
  const [shape, setShape] = useState<ShaftShape>(EXAMPLES[0]!.shape);
  const [drive, setDrive] = useState<ShaftDrive>(EXAMPLES[0]!.drive);
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.f);
  const now = solve(shape, drive, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0]!.shape, EXAMPLES[0]!.drive, EXAMPLES[0]!.f).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const field = (key: keyof Fields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 150 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`torsion-${key}`} />
    </View>
  );

  return (
    <Screen title="Torsion of shafts" subtitle="Shear stress and angle of twist of a round shaft from T/J = τ/r = Gθ/L." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && drive === e.drive && sameFields(f, e.f)}
                  onPress={() => {
                    setShape(e.shape);
                    setDrive(e.drive);
                    setF(e.f);
                  }}
                  testID={`torsion-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Solid shaft" selected={shape === 'solid'} onPress={() => setShape('solid')} testID="torsion-shape-solid" />
              <Chip label="Hollow shaft" selected={shape === 'hollow'} onPress={() => setShape('hollow')} testID="torsion-shape-hollow" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Torque given" selected={drive === 'torque'} onPress={() => setDrive('torque')} testID="torsion-drive-torque" />
              <Chip label="Power and speed given" selected={drive === 'power'} onPress={() => setDrive('power')} testID="torsion-drive-power" />
            </Row>
            <Row wrap gap={space.sm}>
              {field('outer', 'Outer diameter D (mm)')}
              {shape === 'hollow' ? field('inner', 'Inner diameter d (mm)') : null}
              {field('length', 'Length L (m)')}
              {field('modulus', 'Shear modulus G (GPa)')}
              {drive === 'torque' ? field('torque', 'Torque T (N·m)') : null}
              {drive === 'power' ? field('power', 'Power P (kW)') : null}
              {drive === 'power' ? field('speed', 'Speed N (rev/min)') : null}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="torsion-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Typical shear modulus: steel about 80 GPa, aluminium about 26 GPa, brass about 40 GPa. 1 MPa = 1 N/mm².'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="torsion-answer" accessibilityLiveRegion="polite">
              {r.answerText}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`torsion-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The torsion equation: T/J = τ/r = Gθ/L. Shear stress grows in a straight line from zero at the centre to its largest value at the surface.'}</T>
            <T variant="small">{'For a solid shaft τmax = 16T/(πD³). Material near the centre carries little stress, which is why a hollow shaft is strong for its weight.'}</T>
            <T variant="small">{'To design a shaft, compare τmax with the allowable shear stress and θ with the allowable twist; the larger diameter of the two governs.'}</T>
            <T variant="caption" tone="faint">
              {'This holds for straight round shafts of one material while the stress stays below the elastic limit. Stress concentration at keyways and shoulders, non-circular sections, stepped or composite shafts and combined bending are not here. Values are shown to five significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="torsion" />
      </Stack>
    </Screen>
  );
}
