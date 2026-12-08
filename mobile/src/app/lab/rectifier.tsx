import { useState } from 'react';
import { RECTIFIERS, parseRectifier, solveRectifier, type RectifierKind, type RectifierResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '12 V, 100 Ω', vrms: '12', load: '100', frequency: '50' },
  { label: '230 V, 10 Ω, 60 Hz', vrms: '230', load: '10', frequency: '60' },
  { label: '6 V, 1 kΩ', vrms: '6', load: '1000', frequency: '50' },
] as const;

export default function RectifierLab() {
  const [kind, setKind] = useState<RectifierKind>('half');
  const [drop, setDrop] = useState<0 | 0.7>(0);
  const [vrms, setVrms] = useState<string>(EXAMPLES[0].vrms);
  const [load, setLoad] = useState<string>(EXAMPLES[0].load);
  const [frequency, setFrequency] = useState<string>(EXAMPLES[0].frequency);
  const parsed = parseRectifier(kind, vrms, load, frequency, drop);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RectifierResult>(() => solveRectifier({ kind: 'half', vrms: 12, load: 100, frequency: 50, drop: 0 }));
  const v = parsed.values;
  if (v && (v.kind !== last.input.kind || v.vrms !== last.input.vrms || v.load !== last.input.load || v.frequency !== last.input.frequency || v.drop !== last.input.drop)) setLast(solveRectifier(v));
  const r = last;
  const about = RECTIFIERS.find((x) => x.id === kind)!.about;

  return (
    <Screen title="Rectifiers" subtitle="Half-wave, centre-tap and bridge rectifiers with a resistive load: DC and RMS output, ripple factor, efficiency and peak inverse voltage." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RECTIFIERS.map((x) => (
                <Chip key={x.id} label={x.name} selected={kind === x.id} onPress={() => setKind(x.id)} testID={`rect-kind-${x.id}`} />
              ))}
            </Row>
            <T variant="caption" tone="muted" testID="rect-about">
              {about}
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="Ideal diodes" selected={drop === 0} onPress={() => setDrop(0)} testID="rect-ideal" />
              <Chip label="0.7 V drop" selected={drop === 0.7} onPress={() => setDrop(0.7)} testID="rect-drop" />
            </Row>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={vrms === e.vrms && load === e.load && frequency === e.frequency}
                  onPress={() => {
                    setVrms(e.vrms);
                    setLoad(e.load);
                    setFrequency(e.frequency);
                  }}
                  testID={`rect-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Secondary voltage (V RMS)" value={vrms} onChangeText={setVrms} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rect-vrms" />
            <Input label="Load resistance RL (Ω)" value={load} onChangeText={setLoad} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rect-load" />
            <Input label="Supply frequency (Hz)" value={frequency} onChangeText={setFrequency} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rect-frequency" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rect-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rect-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`rect-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A full-wave rectifier uses both half-cycles, so it gives twice the DC voltage of a half-wave one, a ripple factor of 0.48 instead of 1.21, and ripple at twice the supply frequency, which is easier to filter.'}</T>
            <T variant="small">{'A bridge needs no centre tap and its diodes see only Vm in reverse, but two diodes conduct in series, so it loses two diode drops.'}</T>
            <T variant="caption" tone="faint">
              {'No filter capacitor, a purely resistive load and no transformer or diode resistance. Efficiencies are exact for that case (40.53% and 81.06%); books often print 40.6% and 81.2% from rounded figures. With the 0.7 V drop the averages are the usual approximation, which ignores the short time near zero when the diode is not yet conducting.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rectifier" />
      </Stack>
    </Screen>
  );
}
