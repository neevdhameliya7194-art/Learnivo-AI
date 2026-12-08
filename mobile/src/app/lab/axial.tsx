import { useState } from 'react';
import { parseAxial, showAxial, solveAxial, type AxialResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Steel rod', force: '50', modulus: '200', segments: '500 20', yieldStrength: '250' },
  { label: 'Stepped bar', force: '40', modulus: '200', segments: '300 30\n400 20\n200 25', yieldStrength: '' },
  { label: 'Aluminium in compression', force: '-120', modulus: '70', segments: '250 40\n250 40', yieldStrength: '90' },
] as const;

const key = (r: AxialResult) => JSON.stringify(r.input);

export default function AxialLab() {
  const [force, setForce] = useState<string>(EXAMPLES[0].force);
  const [modulus, setModulus] = useState<string>(EXAMPLES[0].modulus);
  const [segments, setSegments] = useState<string>(EXAMPLES[0].segments);
  const [yieldStrength, setYieldStrength] = useState<string>(EXAMPLES[0].yieldStrength);
  const parsed = parseAxial(force, modulus, segments, yieldStrength);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AxialResult>(() => solveAxial(parseAxial(EXAMPLES[0].force, EXAMPLES[0].modulus, EXAMPLES[0].segments, EXAMPLES[0].yieldStrength).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== key(last)) setLast(solveAxial(parsed.values));
  const r = last;

  return (
    <Screen title="Axial stress and strain" subtitle="A round bar, plain or stepped, pulled or pushed along its axis: stress, strain and change of length from Hooke’s law." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={force === e.force && modulus === e.modulus && segments === e.segments && yieldStrength === e.yieldStrength}
                  onPress={() => {
                    setForce(e.force);
                    setModulus(e.modulus);
                    setSegments(e.segments);
                    setYieldStrength(e.yieldStrength);
                  }}
                  testID={`axial-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Axial force P (kN, negative for compression)" value={force} onChangeText={setForce} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="axial-force" />
            <Input label="Young’s modulus E (GPa)" value={modulus} onChangeText={setModulus} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="axial-modulus" />
            <Input label="Segments: length and diameter in mm, one per line" value={segments} onChangeText={setSegments} autoCorrect={false} autoCapitalize="none" multiline numberOfLines={3} testID="axial-segments" />
            <Input label="Yield strength (MPa, optional)" value={yieldStrength} onChangeText={setYieldStrength} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="axial-yield" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="axial-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="axial-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="axial-total">
              {r.totalLine}
            </T>
            <T variant="small" testID="axial-max">
              {r.maxLine}
            </T>
            {r.factorLine ? (
              <T variant="small" testID="axial-factor">
                {r.factorLine}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Segment by segment</T>
            <MonoTable
              header={['Seg', 'L mm', 'd mm', 'A mm²', 'σ MPa', 'δ mm']}
              rows={r.rows.map((x) => [String(x.index), showAxial(x.length), showAxial(x.diameter), showAxial(x.area), showAxial(x.stress), showAxial(x.change)])}
              label="Length, diameter, area, stress and change of length of every segment"
              testID="axial-table"
            />
            {r.rows.map((x) => (
              <Stack key={x.index} gap={space.xs}>
                {r.rows.length > 1 ? <T variant="smallStrong">Segment {x.index}</T> : null}
                {x.lines.map((l, j) => (
                  <T key={j} variant="small" testID={`axial-seg-${x.index}-${j}`}>
                    {l}
                  </T>
                ))}
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Stress is force per area (σ = P/A), strain is change of length per length (ε = δ/L), and in the elastic range they are proportional: σ = Eε. Together they give δ = PL/AE.'}</T>
            <T variant="small">{'Segments in series carry the same force, so their changes of length add, like resistors in series.'}</T>
            <T variant="caption" tone="faint">
              {'The force acts along the axis and is the same in every segment, the material is elastic and the weight of the bar is ignored. A long thin bar in compression can buckle well before it yields; that is not checked here. Stress concentration where the diameter steps is also ignored.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="axial" />
      </Stack>
    </Screen>
  );
}
