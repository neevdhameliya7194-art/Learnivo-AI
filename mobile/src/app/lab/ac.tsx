import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { analyseAc, checkAc, eng, parseEng, type AcInput, type AcKind, type AcResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: AcKind; v: string; f: string; r: string; l: string; c: string }[] = [
  { label: 'Series RLC', kind: 'series', v: '230 V', f: '50 Hz', r: '10', l: '100 mH', c: '100 uF' },
  { label: 'Series RL', kind: 'series', v: '100 V', f: '50 Hz', r: '30', l: '127.3 mH', c: '' },
  { label: 'Series RC', kind: 'series', v: '12 V', f: '1 kHz', r: '1 k', l: '', c: '100 nF' },
  { label: 'Parallel RLC', kind: 'parallel', v: '120 V', f: '50 Hz', r: '60', l: '127.3 mH', c: '39.79 uF' },
  { label: 'Tuned circuit', kind: 'series', v: '5 V', f: '5.033 kHz', r: '20', l: '10 mH', c: '100 nF' },
];
const START = EXAMPLES[0]!;
const OHM = 'ohm|ohms|Ω';
const sig3 = (v: number) => String(Number(v.toPrecision(3))).replace('-', '−');

/** Phasors drawn from one point; voltages share one scale and currents another. */
function Phasors({ r, size }: { r: AcResult; size: number }) {
  const { c } = useTheme();
  const colors = [c.textMuted, c.accent, c.warning, c.secondary, c.text];
  const peak = (unit: 'V' | 'A') => Math.max(1e-12, ...r.phasors.filter((p) => p.unit === unit).map((p) => p.magnitude));
  const reach = size / 2 - 14;
  const mid = size / 2;
  return (
    <Svg width={size} height={size}>
      <Line x1={8} y1={mid} x2={size - 8} y2={mid} stroke={c.border} strokeWidth={1} />
      <Line x1={mid} y1={8} x2={mid} y2={size - 8} stroke={c.border} strokeWidth={1} />
      {r.phasors.map((p, i) => {
        const len = (p.magnitude / peak(p.unit)) * reach * (i === 0 ? 0.6 : 1);
        const a = (p.angle * Math.PI) / 180;
        const x = mid + len * Math.cos(a);
        const y = mid - len * Math.sin(a);
        const last = i === r.phasors.length - 1;
        const color = last ? colors[4]! : colors[i % 4]!;
        return [<Line key={`l${i}`} x1={mid} y1={mid} x2={x} y2={y} stroke={color} strokeWidth={last ? 3.5 : 2.5} strokeDasharray={i === 0 ? '5 4' : undefined} strokeLinecap="round" />, <Circle key={`c${i}`} cx={x} cy={y} r={last ? 5 : 4} fill={color} />];
      })}
    </Svg>
  );
}

export default function AcLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState<AcKind>(START.kind);
  const [vText, setVText] = useState(START.v);
  const [fText, setFText] = useState(START.f);
  const [rText, setRText] = useState(START.r);
  const [lText, setLText] = useState(START.l);
  const [cText, setCText] = useState(START.c);

  const v = parseEng(vText, 'V');
  const f = parseEng(fText, 'Hz');
  const part = (text: string, unit: string) => (text.trim() ? parseEng(text, unit) : null);
  const r = part(rText, OHM);
  const l = part(lText, 'H');
  const cap = part(cText, 'F');
  const bad = (text: string, value: number | null, example: string) => (text.trim() && value === null ? `Type a value such as ${example}.` : null);
  const errors = {
    v: v === null ? 'Type the supply voltage, such as 230 V.' : null,
    f: f === null ? 'Type the frequency, such as 50 Hz or 1 kHz.' : null,
    r: bad(rText, r, '10 or 4.7 k'),
    l: bad(lText, l, '100 mH'),
    c: bad(cText, cap, '100 uF'),
  };
  const typedOk = !Object.values(errors).some(Boolean);
  const candidate: AcInput | null = typedOk ? { kind, v: v!, f: f!, r, l, c: cap } : null;
  const problem = candidate ? checkAc(candidate) : null;
  // The last valid circuit stays on screen while a mistake is being corrected.
  const [input, setInput] = useState<AcInput>(() => ({ kind: 'series', v: 230, f: 50, r: 10, l: 0.1, c: 1e-4 }));
  if (candidate && !problem && JSON.stringify(candidate) !== JSON.stringify(input)) setInput(candidate);
  const res = useMemo(() => analyseAc(input), [input]);
  const colorNames = ['dashed grey', 'teal', 'amber', 'violet'];
  const legend = res.phasors.map((p, i) => `${p.label} = ${eng(p.magnitude, p.unit)} at ${sig3(p.angle)}°`);

  return (
    <Screen title="AC circuits" subtitle="Series and parallel RLC at one frequency: impedance, phase, power and resonance, with a phasor diagram." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && vText === e.v && fText === e.f && rText === e.r && lText === e.l && cText === e.c}
                  onPress={() => {
                    setKind(e.kind);
                    setVText(e.v);
                    setFText(e.f);
                    setRText(e.r);
                    setLText(e.l);
                    setCText(e.c);
                  }}
                  testID={`ac-example-${i}`}
                />
              ))}
            </Row>
            <Segmented<AcKind>
              options={[
                { value: 'series', label: 'Series' },
                { value: 'parallel', label: 'Parallel' },
              ]}
              value={kind}
              onChange={setKind}
            />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Supply voltage (RMS)" value={vText} onChangeText={setVText} autoCapitalize="none" autoCorrect={false} error={errors.v} testID="ac-v" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Frequency" value={fText} onChangeText={setFText} autoCapitalize="none" autoCorrect={false} error={errors.f} testID="ac-f" />
              </View>
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="R (Ω)" value={rText} onChangeText={setRText} autoCapitalize="none" autoCorrect={false} placeholder="none" error={errors.r} testID="ac-r" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="L" value={lText} onChangeText={setLText} autoCapitalize="none" autoCorrect={false} placeholder="none" error={errors.l} testID="ac-l" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="C" value={cText} onChangeText={setCText} autoCapitalize="none" autoCorrect={false} placeholder="none" error={errors.c} testID="ac-c" />
              </View>
            </Row>
            {problem ? (
              <T variant="small" tone="danger" testID="ac-error" accessibilityLiveRegion="polite">
                {problem}
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Write units with a prefix: 100 mH, 100 uF or 100 µF, 22 nF, 4.7 k, 1 kHz. Leave R, L or C empty if the circuit does not have it.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="ac-main" accessibilityLiveRegion="polite">
                Z = {eng(res.z, 'Ω')}, I = {eng(res.i, 'A')}
              </T>
              <Badge label={res.nature === 'resistive' ? 'Resistive' : res.nature === 'inductive' ? 'Inductive' : 'Capacitive'} tone={res.nature === 'resistive' ? 'accent' : 'secondary'} />
            </Row>
            <T variant="bodyStrong" testID="ac-pf">
              Power factor {res.pfText}, phase angle {sig3(Math.abs(res.phaseDeg))}°
            </T>
            <T variant="small" testID="ac-power">
              P = {eng(res.p, 'W')}, Q = {eng(Math.abs(res.q), 'VAR')}, S = {eng(res.s, 'VA')}
            </T>
            {res.parts.map((p) => (
              <T key={p.label} variant="small" testID="ac-part">
                {p.text}.
              </T>
            ))}
            {res.resonance ? (
              <T variant="small" tone="muted" testID="ac-resonance">
                Resonant frequency f₀ = {eng(res.resonance.f0, 'Hz')}
                {res.resonance.qFactor !== null ? `, Q factor ${sig3(res.resonance.qFactor)}, bandwidth ${eng(res.resonance.bandwidth!, 'Hz')}` : ''}. {res.resonance.note}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Phasor diagram</T>
            <Row wrap gap={space.md} style={{ alignItems: 'center' }}>
              <View accessible accessibilityRole="image" accessibilityLabel={`Phasor diagram. ${legend.join('. ')}.`}>
                <Phasors r={res} size={220} />
              </View>
              <View style={{ flex: 1, minWidth: 180, gap: 4 }}>
                {res.phasors.map((p, i) => {
                  const last = i === res.phasors.length - 1;
                  const color = last ? c.text : [c.textMuted, c.accent, c.warning, c.secondary][i % 4]!;
                  return (
                    <Row key={p.label} gap={space.xs}>
                      <View style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: color }} />
                      <T variant="small" style={{ flex: 1 }} testID="ac-phasor">
                        {legend[i]} ({i === 0 ? 'reference, dashed' : last ? 'resultant, thick' : colorNames[i % 4]})
                      </T>
                    </Row>
                  );
                })}
              </View>
            </Row>
            <T variant="caption" tone="faint">
              Angles are measured anticlockwise from the reference. Voltages are drawn to one scale and currents to another.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {res.steps.map((s, i) => (
              <T key={i} variant="small" testID="ac-step">
                {i + 1}. {s}
              </T>
            ))}
            <T variant="caption" tone="faint">
              Ideal elements are assumed: the inductor has no resistance of its own and the capacitor has no leakage. Values are RMS.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rlc" />
      </Stack>
    </Screen>
  );
}
