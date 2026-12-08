import { useState } from 'react';
import { parseThreePhase, showAc, showPower, solveThreePhase, type Connection, type ThreePhaseResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Star, 8 + j6 Ω', connection: 'star', vl: '400', r: '8', x: '6' },
  { label: 'Delta, 8 + j6 Ω', connection: 'delta', vl: '400', r: '8', x: '6' },
  { label: 'Resistive heater', connection: 'star', vl: '415', r: '20', x: '0' },
  { label: 'Capacitive load', connection: 'delta', vl: '230', r: '12', x: '-16' },
] as const;

export default function ThreePhaseLab() {
  const [connection, setConnection] = useState<Connection>(EXAMPLES[0].connection);
  const [vl, setVl] = useState<string>(EXAMPLES[0].vl);
  const [r, setR] = useState<string>(EXAMPLES[0].r);
  const [x, setX] = useState<string>(EXAMPLES[0].x);
  const p = parseThreePhase(vl, r, x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ThreePhaseResult>(() => solveThreePhase({ connection: 'star', vl: 400, r: 8, x: 6 }));
  if (p.vl !== undefined && p.r !== undefined && p.x !== undefined && (p.vl !== last.vl || p.r !== last.r || p.x !== last.x || connection !== last.connection)) {
    setLast(solveThreePhase({ connection, vl: p.vl, r: p.r, x: p.x }));
  }
  const s = last;

  return (
    <Screen title="Three-phase circuits" subtitle="A balanced star or delta load: phase and line values, power factor and power." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={connection === e.connection && vl === e.vl && r === e.r && x === e.x}
                  onPress={() => {
                    setConnection(e.connection);
                    setVl(e.vl);
                    setR(e.r);
                    setX(e.x);
                  }}
                  testID={`tp-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Connection of the load</T>
            <Row wrap gap={space.xs}>
              <Chip label="Star (Y)" selected={connection === 'star'} onPress={() => setConnection('star')} testID="tp-star" />
              <Chip label="Delta (Δ)" selected={connection === 'delta'} onPress={() => setConnection('delta')} testID="tp-delta" />
            </Row>
            <Input label="Line voltage VL (V, RMS)" value={vl} onChangeText={setVl} keyboardType="decimal-pad" testID="tp-vl" />
            <Input label="Resistance of each phase R (Ω)" value={r} onChangeText={setR} keyboardType="decimal-pad" testID="tp-r" />
            <Input label="Reactance of each phase X (Ω, negative if capacitive)" value={x} onChangeText={setX} keyboardType="numbers-and-punctuation" testID="tp-x" />
            {p.error ? (
              <T variant="small" tone="danger" testID="tp-error" accessibilityLiveRegion="polite">
                {p.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tp-answer" accessibilityLiveRegion="polite">
              {s.connection === 'star' ? 'Star' : 'Delta'} load: {showPower(s.p, 'W')} at a line current of {showAc(s.il)} A
            </T>
            {s.lines.map((l) => (
              <T key={l.id} variant="small" tone={l.id === 'check' ? 'muted' : undefined} testID={`tp-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Summary</T>
            <MonoTable
              header={['Quantity', 'Phase', 'Line']}
              rows={[
                ['Voltage (V)', showAc(s.vph), showAc(s.vl)],
                ['Current (A)', showAc(s.iph), showAc(s.il)],
              ]}
              label="Phase and line values of voltage and current for this load"
              testID="tp-table"
            />
            <T variant="small" testID="tp-other">
              {s.other.line}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Star: VL = √3 × Vph and IL = Iph. Delta: VL = Vph and IL = √3 × Iph.'}</T>
            <T variant="small">{'Either way P = √3 × VL × IL × cos φ, where φ is the angle of each phase impedance, not the angle between line voltage and line current.'}</T>
            <T variant="caption" tone="faint">
              {'This is for a balanced load on a balanced supply with no line impedance. Unbalanced loads, neutral current and the two-wattmeter method are not covered here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="threephase" />
      </Stack>
    </Screen>
  );
}
