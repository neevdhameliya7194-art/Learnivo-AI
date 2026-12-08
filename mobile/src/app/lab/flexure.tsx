import { useState } from 'react';
import { FLEXURE_SHAPES, parseFlexure, solveFlexure, type FlexureResult, type FlexureShape } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; shape: FlexureShape; moment: string; first: string; second: string; allowable: string }[] = [
  { label: 'Timber joist on edge', shape: 'rect', moment: '20', first: '100', second: '200', allowable: '40' },
  { label: 'Same joist laid flat', shape: 'rect', moment: '20', first: '200', second: '100', allowable: '40' },
  { label: 'Steel shaft', shape: 'round', moment: '2', first: '50', second: '', allowable: '' },
  { label: 'Tube', shape: 'tube', moment: '5', first: '100', second: '80', allowable: '60' },
];

export default function FlexureLab() {
  const [shape, setShape] = useState<FlexureShape>('rect');
  const [moment, setMoment] = useState(EXAMPLES[0]!.moment);
  const [first, setFirst] = useState(EXAMPLES[0]!.first);
  const [second, setSecond] = useState(EXAMPLES[0]!.second);
  const [allowable, setAllowable] = useState(EXAMPLES[0]!.allowable);
  const parsed = parseFlexure(shape, moment, first, second, allowable);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FlexureResult>(() => solveFlexure({ shape: 'rect', moment: 20, first: 100, second: 200, allowable: 40 }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFlexure(parsed.values));
  const r = last;
  const info = FLEXURE_SHAPES.find((s) => s.id === shape)!;

  return (
    <Screen title="Bending stress in beams" subtitle="The flexure formula σ = My/I for rectangular and round sections: second moment of area, section modulus and the greatest stress." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && moment === e.moment && first === e.first && second === e.second && allowable === e.allowable}
                  onPress={() => {
                    setShape(e.shape);
                    setMoment(e.moment);
                    setFirst(e.first);
                    setSecond(e.second);
                    setAllowable(e.allowable);
                  }}
                  testID={`flex-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Cross-section</T>
            <Row wrap gap={space.xs}>
              {FLEXURE_SHAPES.map((s) => (
                <Chip key={s.id} label={s.name} selected={shape === s.id} onPress={() => setShape(s.id)} testID={`flex-shape-${s.id}`} />
              ))}
            </Row>
            <Input label="Bending moment M (kN·m)" value={moment} onChangeText={setMoment} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="flex-moment" />
            <Input label={info.first} value={first} onChangeText={setFirst} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="flex-first" />
            {shape === 'round' ? null : <Input label={info.second} value={second} onChangeText={setSecond} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="flex-second" />}
            <Input label="Allowable stress (MPa, optional)" value={allowable} onChangeText={setAllowable} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="flex-allowable" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="flex-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="flex-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`flex-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Bending stress is zero at the neutral axis and grows in a straight line to its greatest value at the outer fibres: σ = My/I, so σ(max) = M/Z with Z = I/y.'}</T>
            <T variant="small">{'For a rectangle Z = bh²/6. Depth counts twice as much as width, which is why a joist is set on edge and why material far from the neutral axis (as in a tube or an I-beam) is used so well.'}</T>
            <T variant="caption" tone="faint">
              {'Pure bending of a straight beam of one elastic material, with the moment about the horizontal axis through the centroid. Shear stress, stress concentrations and sideways buckling are not checked. Find the moment itself in the beams lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="flexure" />
      </Stack>
    </Screen>
  );
}
