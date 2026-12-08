import { useState } from 'react';
import { View } from 'react-native';
import { OPAMP_KINDS, solveOpamp, type OpampField, type OpampKind, type OpampResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Values = Record<OpampField, string>;
const BLANK: Values = { r1: '', r2: '', r3: '', rf: '', v1: '', v2: '', v3: '' };
const EXAMPLES: { label: string; kind: OpampKind; values: Values }[] = [
  { label: 'Inverting, gain −10', kind: 'inverting', values: { ...BLANK, r1: '10', rf: '100', v1: '0.5' } },
  { label: 'Non-inverting, gain 10', kind: 'noninverting', values: { ...BLANK, r1: '1', rf: '9', v1: '-0.2' } },
  { label: 'Adder', kind: 'summing', values: { ...BLANK, rf: '10', r1: '10', v1: '1', r2: '10', v2: '2' } },
  { label: 'Difference', kind: 'difference', values: { ...BLANK, r1: '10', r2: '50', v1: '1.2', v2: '1.5' } },
  { label: 'Saturated', kind: 'inverting', values: { ...BLANK, r1: '1', rf: '100', v1: '0.5' } },
];
// Switching circuit fills any field that circuit needs and is still empty, so the screen never starts on a mistake.
const DEFAULTS: Record<OpampKind, Partial<Values>> = {
  inverting: { r1: '10', rf: '100', v1: '0.5' },
  noninverting: { r1: '1', rf: '9', v1: '0.5' },
  follower: { v1: '0.5' },
  summing: { rf: '10', r1: '10', v1: '1', r2: '10', v2: '2' },
  difference: { r1: '10', r2: '50', v1: '1.2', v2: '1.5' },
};
const withDefaults = (kind: OpampKind, v: Values): Values => {
  const next = { ...v };
  for (const key of Object.keys(DEFAULTS[kind]) as OpampField[]) if (!next[key].trim()) next[key] = DEFAULTS[kind][key]!;
  return next;
};
const same = (a: Values, b: Values) => (Object.keys(a) as OpampField[]).every((k) => a[k] === b[k]);

interface Shown {
  key: string;
  r: OpampResult;
}
const solve = (kind: OpampKind, values: Values, supply: string): { shown?: Shown; error?: string } => {
  const out = solveOpamp(kind, values, supply);
  if (!out.result) return { error: out.error };
  const used = OPAMP_KINDS.find((k) => k.id === kind)!.fields.map((f) => values[f.key].trim());
  return { shown: { key: `${kind}|${used.join('|')}|${supply.trim()}`, r: out.result } };
};

export default function OpampLab() {
  const [kind, setKind] = useState<OpampKind>(EXAMPLES[0]!.kind);
  const [values, setValues] = useState<Values>(EXAMPLES[0]!.values);
  const [supply, setSupply] = useState('15');
  const now = solve(kind, values, supply);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0]!.kind, EXAMPLES[0]!.values, '15').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const info = OPAMP_KINDS.find((k) => k.id === kind)!;

  return (
    <Screen title="Op-amp circuits" subtitle="Gain and output of the standard ideal op-amp amplifiers, from the two golden rules." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && same(values, e.values)}
                  onPress={() => {
                    setKind(e.kind);
                    setValues(e.values);
                  }}
                  testID={`opamp-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Circuit</T>
            <Row wrap gap={space.xs}>
              {OPAMP_KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => {
                    setKind(k.id);
                    setValues((v) => withDefaults(k.id, v));
                  }} testID={`opamp-kind-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {info.fields.map((f) => (
                <View key={f.key} style={{ flexGrow: 1, flexBasis: 150 }}>
                  <Input
                    label={f.label}
                    value={values[f.key]}
                    onChangeText={(t) => setValues((v) => ({ ...v, [f.key]: t }))}
                    keyboardType="numbers-and-punctuation"
                    autoCorrect={false}
                    testID={`opamp-${f.key}`}
                  />
                </View>
              ))}
              <View style={{ flexGrow: 1, flexBasis: 150 }}>
                <Input label="Supply ±V (V)" value={supply} onChangeText={setSupply} keyboardType="decimal-pad" testID="opamp-supply" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="opamp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Resistances are in kΩ and voltages in volts, so currents come out in mA. Voltages may be negative. The output cannot go beyond the supply.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="smallStrong" testID="opamp-title">
              {r.title}
            </T>
            <T variant="h3" testID="opamp-answer" accessibilityLiveRegion="polite">
              {r.outText}
            </T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`opamp-line-${i}`}>
                {l}
              </T>
            ))}
            <T variant="small" tone="muted" testID="opamp-note">
              {r.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">The two golden rules</T>
            <T variant="small">{'1. No current flows into either input of an ideal op-amp.'}</T>
            <T variant="small">{'2. With negative feedback, the output moves until the two inputs are at the same voltage (a virtual short).'}</T>
            <T variant="small">{'Every formula here comes from these two rules and Kirchhoff’s current law at the inverting input.'}</T>
            <T variant="caption" tone="faint">
              {'This is the ideal model: infinite gain and input resistance, zero output resistance, no offset and no frequency limit. A real op-amp saturates a volt or two inside the supply unless it is a rail-to-rail type, and its gain falls at high frequency. Integrators, differentiators and comparators are not here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="opamp" />
      </Stack>
    </Screen>
  );
}
