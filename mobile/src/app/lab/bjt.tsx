import { useState } from 'react';
import { BJT_BIASES, parseBjt, showBjt, showCurrent, solveBjt, type BjtBias, type BjtFields, type BjtResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; bias: BjtBias; fields: BjtFields }[] = [
  { label: 'Fixed bias', bias: 'fixed', fields: { vcc: '12', beta: '50', vbe: '0.7', rb: '240', r1: '39', r2: '3.9', rc: '2.2', re: '1' } },
  { label: 'Emitter bias', bias: 'emitter', fields: { vcc: '20', beta: '50', vbe: '0.7', rb: '430', r1: '39', r2: '3.9', rc: '2', re: '1' } },
  { label: 'Voltage divider', bias: 'divider', fields: { vcc: '22', beta: '100', vbe: '0.7', rb: '430', r1: '39', r2: '3.9', rc: '10', re: '1.5' } },
  { label: 'Saturated', bias: 'fixed', fields: { vcc: '12', beta: '200', vbe: '0.7', rb: '100', r1: '39', r2: '3.9', rc: '2.2', re: '1' } },
  { label: 'Cut off', bias: 'divider', fields: { vcc: '10', beta: '100', vbe: '0.7', rb: '430', r1: '100', r2: '5', rc: '2', re: '1' } },
];

const same = (a: BjtResult['input'], b: BjtResult['input']) => a.bias === b.bias && a.vcc === b.vcc && a.beta === b.beta && a.vbe === b.vbe && a.rb === b.rb && a.r1 === b.r1 && a.r2 === b.r2 && a.rc === b.rc && a.re === b.re;

export default function BjtLab() {
  const [bias, setBias] = useState<BjtBias>('fixed');
  const [f, setF] = useState<BjtFields>(EXAMPLES[0]!.fields);
  const set = (key: keyof BjtFields) => (text: string) => setF((old) => ({ ...old, [key]: text }));
  const parsed = parseBjt(bias, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BjtResult>(() => solveBjt(parseBjt('fixed', EXAMPLES[0]!.fields).values!));
  if (parsed.values) {
    const next = solveBjt(parsed.values);
    if (!same(next.input, last.input)) setLast(next);
  }
  const r = last;
  const about = BJT_BIASES.find((b) => b.id === bias)!.about;

  return (
    <Screen title="Transistor biasing" subtitle="The DC operating point (Q-point) of an npn transistor in fixed, emitter and voltage-divider bias, with the load line." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={bias === e.bias && (Object.keys(e.fields) as (keyof BjtFields)[]).every((k) => f[k] === e.fields[k])}
                  onPress={() => {
                    setBias(e.bias);
                    setF(e.fields);
                  }}
                  testID={`bjt-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Circuit</T>
            <Row wrap gap={space.xs}>
              {BJT_BIASES.map((b) => (
                <Chip key={b.id} label={b.name} selected={bias === b.id} onPress={() => setBias(b.id)} testID={`bjt-bias-${b.id}`} />
              ))}
            </Row>
            <T variant="caption" tone="muted" testID="bjt-about">
              {about}
            </T>
            <Input label="VCC (V)" value={f.vcc} onChangeText={set('vcc')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-vcc" />
            <Input label="β (hFE)" value={f.beta} onChangeText={set('beta')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-beta" />
            {bias === 'divider' ? (
              <>
                <Input label="R1, VCC to base (kΩ)" value={f.r1} onChangeText={set('r1')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-r1" />
                <Input label="R2, base to ground (kΩ)" value={f.r2} onChangeText={set('r2')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-r2" />
              </>
            ) : (
              <Input label="RB (kΩ)" value={f.rb} onChangeText={set('rb')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-rb" />
            )}
            <Input label="RC (kΩ)" value={f.rc} onChangeText={set('rc')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-rc" />
            {bias === 'fixed' ? null : <Input label="RE (kΩ)" value={f.re} onChangeText={set('re')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-re" />}
            <Input label="VBE (V)" value={f.vbe} onChangeText={set('vbe')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="bjt-vbe" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bjt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bjt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`bjt-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Currents and node voltages</T>
            <MonoTable
              rows={[
                ['IB', showCurrent(r.ib)],
                ['IC', `${showBjt(r.ic)} mA`],
                ['IE', `${showBjt(r.ie)} mA`],
                ['VB', `${showBjt(r.vb)} V`],
                ['VC', `${showBjt(r.vc)} V`],
                ['VE', `${showBjt(r.ve)} V`],
                ['VCE', `${showBjt(r.vce)} V`],
              ]}
              label="Base, collector and emitter currents, the voltage of each terminal to ground, and the collector-emitter voltage"
              testID="bjt-table"
            />
            <T variant="small" testID="bjt-region">
              {r.regionLine}
            </T>
            <T variant="small" testID="bjt-load">
              {r.loadLine}
            </T>
            {r.stiffLine ? (
              <T variant="small" testID="bjt-stiff">
                {r.stiffLine}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'In fixed bias IC = βIB, so the Q-point moves whenever β changes with temperature or from one transistor to the next. An emitter resistor fights that: more current raises VE, which lowers the base current.'}</T>
            <T variant="small">{'Voltage-divider bias sets VB with two resistors, so when βRE is much larger than R2 the Q-point hardly depends on β at all. That is why it is the usual choice.'}</T>
            <T variant="caption" tone="faint">
              {'A silicon npn transistor with a fixed VBE and VCE(sat) taken as 0 V; leakage current and the Early effect are ignored. IE = (β + 1)IB is used exactly, so VCE can differ in the last figure from books that take IE ≈ IC. In saturation the values are the usual estimate, not an exact solution.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bjt" />
      </Stack>
    </Screen>
  );
}
