import { useState } from 'react';
import { View } from 'react-native';
import { bernoulli, checkBernoulli, checkPipe, f4, FLUIDS, pipeFlow, velocityFromDischarge, type BernoulliInput, type FluidId, type PipeInput } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'pipe' | 'bernoulli';
type FlowKind = 'velocity' | 'discharge';
const num = (text: string) => {
  const t = text.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t) ? Number(t) : NaN;
};
const REGIME = { laminar: 'Laminar', transitional: 'Transitional', turbulent: 'Turbulent' } as const;

function FluidPicker({ rho, mu, setRho, setMu, withMu, prefix }: { rho: string; mu?: string; setRho: (s: string) => void; setMu?: (s: string) => void; withMu: boolean; prefix: string }) {
  return (
    <>
      <Row wrap gap={space.xs}>
        {(Object.keys(FLUIDS) as FluidId[]).map((id) => (
          <Chip
            key={id}
            label={FLUIDS[id].name}
            selected={rho === String(FLUIDS[id].rho) && (!withMu || mu === String(FLUIDS[id].mu))}
            onPress={() => {
              setRho(String(FLUIDS[id].rho));
              setMu?.(String(FLUIDS[id].mu));
            }}
            testID={`${prefix}-fluid-${id}`}
          />
        ))}
      </Row>
      <Row wrap gap={space.sm}>
        <View style={{ flex: 1, minWidth: 130 }}>
          <Input label="Density ρ (kg/m³)" value={rho} onChangeText={setRho} keyboardType="decimal-pad" testID={`${prefix}-rho`} />
        </View>
        {withMu && setMu ? (
          <View style={{ flex: 1, minWidth: 130 }}>
            <Input label="Viscosity μ (Pa·s)" value={mu ?? ''} onChangeText={setMu} keyboardType="decimal-pad" testID={`${prefix}-mu`} />
          </View>
        ) : null}
      </Row>
    </>
  );
}

function PipeTab() {
  const [rho, setRho] = useState('900');
  const [mu, setMu] = useState('0.1');
  const [d, setD] = useState('50');
  const [length, setLength] = useState('100');
  const [kind, setKind] = useState<FlowKind>('velocity');
  const [flow, setFlow] = useState('1');
  const dm = num(d) / 1000;
  const x: PipeInput = { rho: num(rho), mu: num(mu), d: dm, length: num(length), v: kind === 'velocity' ? num(flow) : velocityFromDischarge(num(flow) / 1000, dm) };
  const problem = Object.values(x).some((v) => Number.isNaN(v)) ? 'Type every value as a number.' : checkPipe(x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [a, setA] = useState<PipeInput>({ rho: 900, mu: 0.1, d: 0.05, length: 100, v: 1 });
  if (!problem && (Object.keys(x) as (keyof PipeInput)[]).some((k) => x[k] !== a[k])) setA(x);
  const r = pipeFlow(a);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <FluidPicker rho={rho} mu={mu} setRho={setRho} setMu={setMu} withMu prefix="pipe" />
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Pipe diameter (mm)" value={d} onChangeText={setD} keyboardType="decimal-pad" testID="pipe-d" />
            </View>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Pipe length (m)" value={length} onChangeText={setLength} keyboardType="decimal-pad" testID="pipe-length" />
            </View>
          </Row>
          <T variant="smallStrong">The flow is given as</T>
          <Segmented<FlowKind>
            options={[
              { value: 'velocity', label: 'Velocity' },
              { value: 'discharge', label: 'Discharge' },
            ]}
            value={kind}
            onChange={setKind}
          />
          <Input label={kind === 'velocity' ? 'Mean velocity (m/s)' : 'Discharge (L/s)'} value={flow} onChangeText={setFlow} keyboardType="decimal-pad" testID="pipe-flow" />
          {problem ? (
            <T variant="small" tone="danger" testID="fluid-error" accessibilityLiveRegion="polite">
              {problem} Showing the last answer that worked.
            </T>
          ) : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <Row wrap>
            <T variant="h3" style={{ flex: 1 }} testID="pipe-re" accessibilityLiveRegion="polite">
              Re = {f4(r.re)}
            </T>
            <Badge label={REGIME[r.regime]} />
          </Row>
          <T variant="bodyStrong" testID="pipe-loss">
            Head loss = {f4(r.hf)} m, pressure drop = {f4(r.dp / 1000)} kPa, f = {f4(r.f)}
          </T>
          {r.steps.map((s, i) => (
            <T key={i} variant="small" testID="fluid-step">
              {i + 1}. {s}
            </T>
          ))}
          {r.notes.map((n) => (
            <T key={n} variant="small" tone="muted" testID="fluid-note">
              {n}
            </T>
          ))}
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.xs}>
          <T variant="smallStrong">What to remember</T>
          <T variant="small">In a pipe, flow is laminar below about Re = 2000 and turbulent above about 4000.</T>
          <T variant="small">Darcy–Weisbach works for both; only the friction factor changes. In laminar flow the head loss grows with V, in turbulent flow almost with V².</T>
          <T variant="caption" tone="faint">
            f here is the Darcy friction factor. Some books use the Fanning factor, which is a quarter of it, with 4f in the formula. g = 9.81 m/s². Bends, valves and entry losses are not included.
          </T>
        </Stack>
      </Card>
    </>
  );
}

function BernoulliTab() {
  const [rho, setRho] = useState('1000');
  const [d1, setD1] = useState('200');
  const [d2, setD2] = useState('100');
  const [q, setQ] = useState('40');
  const [p1, setP1] = useState('200');
  const [z1, setZ1] = useState('0');
  const [z2, setZ2] = useState('0');
  const x: BernoulliInput = { rho: num(rho), d1: num(d1) / 1000, d2: num(d2) / 1000, q: num(q) / 1000, p1: num(p1) * 1000, z1: num(z1), z2: num(z2) };
  const problem = Object.values(x).some((v) => Number.isNaN(v)) ? 'Type every value as a number.' : checkBernoulli(x);
  const [a, setA] = useState<BernoulliInput>({ rho: 1000, d1: 0.2, d2: 0.1, q: 0.04, p1: 200000, z1: 0, z2: 0 });
  if (!problem && (Object.keys(x) as (keyof BernoulliInput)[]).some((k) => x[k] !== a[k])) setA(x);
  const r = bernoulli(a);
  const field = (label: string, value: string, set: (s: string) => void, testID: string) => (
    <View style={{ flex: 1, minWidth: 130 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <FluidPicker rho={rho} setRho={setRho} withMu={false} prefix="bern" />
          <Row wrap gap={space.sm}>
            {field('Diameter at 1 (mm)', d1, setD1, 'bern-d1')}
            {field('Diameter at 2 (mm)', d2, setD2, 'bern-d2')}
          </Row>
          <Row wrap gap={space.sm}>
            {field('Discharge (L/s)', q, setQ, 'bern-q')}
            {field('Pressure at 1 (kPa)', p1, setP1, 'bern-p1')}
          </Row>
          <Row wrap gap={space.sm}>
            {field('Height of 1 (m)', z1, setZ1, 'bern-z1')}
            {field('Height of 2 (m)', z2, setZ2, 'bern-z2')}
          </Row>
          {problem ? (
            <T variant="small" tone="danger" testID="fluid-error" accessibilityLiveRegion="polite">
              {problem} Showing the last answer that worked.
            </T>
          ) : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="bern-p2" accessibilityLiveRegion="polite">
            P₂ = {f4(r.p2 / 1000)} kPa
          </T>
          <T variant="bodyStrong" testID="bern-v">
            V₁ = {f4(r.v1)} m/s, V₂ = {f4(r.v2)} m/s, total head = {f4(r.head)} m
          </T>
          {r.steps.map((s, i) => (
            <T key={i} variant="small" testID="fluid-step">
              {i + 1}. {s}
            </T>
          ))}
          {r.notes.map((n) => (
            <T key={n} variant="small" tone="danger" testID="fluid-note">
              {n}
            </T>
          ))}
          <T variant="caption" tone="faint">
            Ideal flow: steady, incompressible and with no friction between the two sections. A real pipe gives a slightly lower P₂; subtract ρg × head loss if the question gives one.
          </T>
        </Stack>
      </Card>
    </>
  );
}

export default function FluidLab() {
  const [tab, setTab] = useState<Tab>('pipe');
  return (
    <Screen title="Fluid mechanics" subtitle="Reynolds number and head loss in a pipe, and Bernoulli's equation between two sections." back>
      <Stack gap={space.md}>
        <Segmented<Tab>
          options={[
            { value: 'pipe', label: 'Pipe flow' },
            { value: 'bernoulli', label: 'Bernoulli' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'pipe' ? <PipeTab /> : <BernoulliTab />}
        <PractiseLink topics="reynolds,bernoulli" />
      </Stack>
    </Screen>
  );
}
