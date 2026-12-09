import { useState } from 'react';
import { HX_FLOWS, parseHx, solveHx, type HxFlow, type HxResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; flow: HxFlow; hotIn: string; hotOut: string; coldIn: string; coldOut: string; duty: string; u: string }[] = [
  { label: 'Oil cooler, parallel', flow: 'parallel', hotIn: '150', hotOut: '90', coldIn: '30', coldOut: '60', duty: '50', u: '500' },
  { label: 'Same cooler, counter', flow: 'counter', hotIn: '150', hotOut: '90', coldIn: '30', coldOut: '60', duty: '50', u: '500' },
  { label: 'Temperature cross', flow: 'counter', hotIn: '120', hotOut: '80', coldIn: '40', coldOut: '100', duty: '200', u: '800' },
  { label: 'Equal differences', flow: 'counter', hotIn: '100', hotOut: '60', coldIn: '20', coldOut: '60', duty: '30', u: '250' },
];

export default function HeatExchangerLab() {
  const first = EXAMPLES[0]!;
  const [flow, setFlow] = useState<HxFlow>(first.flow);
  const [hotIn, setHotIn] = useState(first.hotIn);
  const [hotOut, setHotOut] = useState(first.hotOut);
  const [coldIn, setColdIn] = useState(first.coldIn);
  const [coldOut, setColdOut] = useState(first.coldOut);
  const [duty, setDuty] = useState(first.duty);
  const [u, setU] = useState(first.u);
  const parsed = parseHx(flow, hotIn, hotOut, coldIn, coldOut, duty, u);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HxResult>(() => solveHx({ flow: 'parallel', hotIn: 150, hotOut: 90, coldIn: 30, coldOut: 60, duty: 50, u: 500 }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHx(parsed.values));
  const r = last;

  return (
    <Screen title="Heat exchanger (LMTD)" subtitle="Log mean temperature difference for parallel and counter flow, and the area a heat exchanger needs for its duty." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={flow === e.flow && hotIn === e.hotIn && hotOut === e.hotOut && coldIn === e.coldIn && coldOut === e.coldOut && duty === e.duty && u === e.u}
                  onPress={() => {
                    setFlow(e.flow);
                    setHotIn(e.hotIn);
                    setHotOut(e.hotOut);
                    setColdIn(e.coldIn);
                    setColdOut(e.coldOut);
                    setDuty(e.duty);
                    setU(e.u);
                  }}
                  testID={`hx-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Flow arrangement</T>
            <Row wrap gap={space.xs}>
              {HX_FLOWS.map((f) => (
                <Chip key={f.id} label={f.name} selected={flow === f.id} onPress={() => setFlow(f.id)} testID={`hx-flow-${f.id}`} />
              ))}
            </Row>
            <Input label="Hot fluid in (°C)" value={hotIn} onChangeText={setHotIn} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hx-hot-in" />
            <Input label="Hot fluid out (°C)" value={hotOut} onChangeText={setHotOut} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hx-hot-out" />
            <Input label="Cold fluid in (°C)" value={coldIn} onChangeText={setColdIn} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hx-cold-in" />
            <Input label="Cold fluid out (°C)" value={coldOut} onChangeText={setColdOut} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hx-cold-out" />
            <Input label="Heat duty Q (kW)" value={duty} onChangeText={setDuty} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hx-duty" />
            <Input label="Overall coefficient U (W/m²·K)" value={u} onChangeText={setU} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="hx-u" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`hx-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The temperature difference between the two fluids changes along the exchanger, so the right average is the log mean: LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂), and then Q = U × A × LMTD.'}</T>
            <T variant="small">{'For the same four temperatures counter flow always has the larger LMTD, so it needs less area. Only counter flow lets the cold fluid leave hotter than the hot fluid leaves.'}</T>
            <T variant="caption" tone="faint">
              {'Steady flow, constant U and specific heats, no heat lost to the surroundings and no phase change inside the range. Shell-and-tube and cross-flow exchangers need a correction factor F on the counter-flow LMTD, which is not applied here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lmtd" />
      </Stack>
    </Screen>
  );
}
