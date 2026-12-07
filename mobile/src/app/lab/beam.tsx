import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Rect } from 'react-native-svg';
import { analyseBeam, checkBeam, describeLoad, fmtBeam, parseLoads, type BeamInput, type BeamKind, type BeamResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

const EXAMPLES: { label: string; kind: BeamKind; length: string; a: string; b: string; loads: string }[] = [
  { label: 'Point load', kind: 'simple', length: '6', a: '', b: '', loads: 'P 10 at 2' },
  { label: 'Uniform load', kind: 'simple', length: '8', a: '', b: '', loads: 'UDL 5' },
  { label: 'Overhang', kind: 'simple', length: '10', a: '0', b: '8', loads: 'UDL 4 from 0 to 10\nP 6 at 10' },
  { label: 'Cantilever', kind: 'fixed-left', length: '4', a: '', b: '', loads: 'P 5 at 4\nUDL 2' },
  { label: 'Triangular load', kind: 'simple', length: '6', a: '', b: '', loads: 'UVL 0 to 12 from 0 to 6' },
  { label: 'Couple', kind: 'simple', length: '4', a: '', b: '', loads: 'M 12 at 2' },
];
const KINDS: { kind: BeamKind; label: string }[] = [
  { kind: 'simple', label: 'Simply supported' },
  { kind: 'fixed-left', label: 'Cantilever, fixed at the left' },
  { kind: 'fixed-right', label: 'Cantilever, fixed at the right' },
];
const START = EXAMPLES[0]!;
const num = (text: string): number | null => (/^\s*\d+(\.\d+)?\s*$/.test(text) ? Number(text) : null);
const PAD = 14;

/** The beam with its supports and loads, to scale along its length. */
function Sketch({ input, width }: { input: BeamInput; width: number }) {
  const { c } = useTheme();
  const x = (v: number) => PAD + (v / input.length) * (width - 2 * PAD);
  const y = 58;
  const support = (v: number, key: string) => <Polygon key={key} points={`${x(v)},${y + 3} ${x(v) - 9},${y + 20} ${x(v) + 9},${y + 20}`} fill={c.card} stroke={c.textMuted} strokeWidth={2} />;
  return (
    <Svg width={width} height={84}>
      {input.loads.map((l, i) => {
        if (l.type !== 'dist') return null;
        const top = (w: number) => y - 4 - 30 * (Math.abs(w) / Math.max(Math.abs(l.w1), Math.abs(l.w2)));
        return <Polygon key={i} points={`${x(l.from)},${y - 4} ${x(l.from)},${top(l.w1)} ${x(l.to)},${top(l.w2)} ${x(l.to)},${y - 4}`} fill={c.secondary} fillOpacity={0.22} stroke={c.secondary} strokeWidth={1.5} />;
      })}
      {input.loads.map((l, i) => {
        if (l.type === 'point') {
          const up = l.p < 0;
          const tip = up ? y - 42 : y - 4;
          const tail = up ? y - 4 : y - 42;
          const d = up ? 8 : -8;
          return [<Line key={`l${i}`} x1={x(l.x)} y1={tail} x2={x(l.x)} y2={tip} stroke={c.danger} strokeWidth={2.5} />, <Polygon key={`h${i}`} points={`${x(l.x)},${tip} ${x(l.x) - 5},${tip + d} ${x(l.x) + 5},${tip + d}`} fill={c.danger} />];
        }
        if (l.type === 'moment') return <Circle key={i} cx={x(l.x)} cy={y} r={11} fill="none" stroke={c.warning} strokeWidth={2.5} strokeDasharray="46 23" />;
        return null;
      })}
      <Line x1={x(0)} y1={y} x2={x(input.length)} y2={y} stroke={c.text} strokeWidth={5} strokeLinecap="round" />
      {input.kind === 'simple' ? [support(input.a, 'a'), support(input.b, 'b')] : <Rect x={input.kind === 'fixed-left' ? x(0) - 8 : x(input.length)} y={y - 22} width={8} height={44} fill={c.textMuted} />}
    </Svg>
  );
}

/** One curve (shear or moment) filled down to the zero line. Positive values are drawn upward. */
function Curve({ r, pick, width, color }: { r: BeamResult; pick: 'v' | 'm'; width: number; color: string }) {
  const { c } = useTheme();
  const h = 104;
  const length = r.samples[r.samples.length - 1]!.x;
  const peak = Math.max(1e-9, ...r.samples.map((s) => Math.abs(s[pick])));
  const x = (v: number) => PAD + (v / length) * (width - 2 * PAD);
  const y = (v: number) => h / 2 - (v / peak) * (h / 2 - 8);
  const points = r.samples.map((s) => `${x(s.x).toFixed(1)},${y(s[pick]).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Polygon points={`${x(0)},${y(0)} ${points} ${x(length)},${y(0)}`} fill={color} fillOpacity={0.18} />
      <Line x1={x(0)} y1={y(0)} x2={x(length)} y2={y(0)} stroke={c.textFaint} strokeWidth={1.5} />
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
    </Svg>
  );
}

export default function BeamLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState<BeamKind>(START.kind);
  const [lengthText, setLengthText] = useState(START.length);
  const [aText, setAText] = useState(START.a);
  const [bText, setBText] = useState(START.b);
  const [loadsText, setLoadsText] = useState(START.loads);
  const [width, setWidth] = useState(320);

  const length = num(lengthText);
  const lengthError = length === null || length <= 0 ? 'Type the length of the beam in metres, such as 6.' : null;
  const a = aText.trim() ? num(aText) : 0;
  const b = bText.trim() ? num(bText) : length;
  const parsed = useMemo(() => (length && length > 0 ? parseLoads(loadsText, length) : {}), [loadsText, length]);
  const supportError = kind !== 'simple' || !length || length <= 0 ? null : a === null || b === null ? 'Type each support position as a number, or leave it empty for the end of the beam.' : checkBeam({ length, kind, a, b, loads: [] });
  const fresh = useMemo<BeamInput | null>(() => {
    if (!length || length <= 0 || !parsed.loads) return null;
    const input: BeamInput = { length, kind, a: kind === 'simple' ? (a ?? NaN) : 0, b: kind === 'simple' ? (b ?? NaN) : length, loads: parsed.loads };
    return checkBeam(input) ? null : input;
  }, [length, kind, a, b, parsed]);
  // The last valid beam stays on screen while a mistake is being corrected.
  const [input, setInput] = useState<BeamInput>(() => ({ length: 6, kind: 'simple', a: 0, b: 6, loads: parseLoads(START.loads, 6).loads! }));
  if (fresh && JSON.stringify(fresh) !== JSON.stringify(input)) setInput(fresh);
  const r = useMemo(() => analyseBeam(input), [input]);

  const rows = r.sections.map((s) => {
    const pair = (l: number, rt: number) => (Math.abs(l - rt) < 5e-4 ? fmtBeam(l) : `${fmtBeam(l)} → ${fmtBeam(rt)}`);
    return [fmtBeam(s.x), pair(s.vLeft, s.vRight), pair(s.mLeft, s.mRight)];
  });
  const list = (xs: number[]) => xs.map((v) => `x = ${fmtBeam(v)} m`).join(', ');
  const peak = (p: { x: number; value: number } | null, unit: string) => (p ? `${fmtBeam(Math.abs(p.value))} ${unit} at x = ${fmtBeam(p.x)} m` : 'none');
  const summary = `Largest sagging moment ${peak(r.maxSagging, 'kN·m')}. Largest hogging moment ${peak(r.maxHogging, 'kN·m')}. Largest shear force ${peak(r.maxShear.value ? r.maxShear : null, 'kN')}.`;

  return (
    <Screen title="Beams: shear force and bending moment" subtitle="Support reactions with the working, both diagrams, and where the moment is largest." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && lengthText === e.length && loadsText === e.loads && aText === e.a && bText === e.b}
                  onPress={() => {
                    setKind(e.kind);
                    setLengthText(e.length);
                    setAText(e.a);
                    setBText(e.b);
                    setLoadsText(e.loads);
                  }}
                  testID={`beam-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Supports</T>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.kind} label={k.label} selected={kind === k.kind} onPress={() => setKind(k.kind)} testID={`beam-kind-${k.kind}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Length (m)" value={lengthText} onChangeText={setLengthText} keyboardType="decimal-pad" error={lengthError} testID="beam-length" />
              </View>
              {kind === 'simple' ? (
                <>
                  <View style={{ flex: 1, minWidth: 110 }}>
                    <Input label="Support A at x (m)" value={aText} onChangeText={setAText} keyboardType="decimal-pad" placeholder="0" testID="beam-a" />
                  </View>
                  <View style={{ flex: 1, minWidth: 110 }}>
                    <Input label="Support B at x (m)" value={bText} onChangeText={setBText} keyboardType="decimal-pad" placeholder="end" testID="beam-b" />
                  </View>
                </>
              ) : null}
            </Row>
            {supportError ? (
              <T variant="small" tone="danger" testID="beam-support-error" accessibilityLiveRegion="polite">
                {supportError}
              </T>
            ) : null}
            <Input label="Loads, one on each line" value={loadsText} onChangeText={setLoadsText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 96 }} error={parsed.error} testID="beam-loads" />
            <T variant="caption" tone="faint">
              P 10 at 2 is a point load of 10 kN at x = 2 m. UDL 5 from 0 to 4 is a uniform load in kN/m (UDL 5 alone covers the whole beam). UVL 0 to 6 from 0 to 3 varies from 0 to 6 kN/m. M 8 at 3 is a clockwise couple; write anticlockwise after it, or a minus sign, for the other way. x is measured from the left end and loads act downward.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3">Reactions</T>
            {r.reactions.map((x) => (
              <T key={x.label} variant="bodyStrong" testID="beam-reaction" accessibilityLiveRegion="polite">
                {x.label} = {x.text}
              </T>
            ))}
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="beam-step">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View onLayout={(e) => setWidth(Math.max(240, e.nativeEvent.layout.width))}>
              <View accessible accessibilityRole="image" accessibilityLabel={`The beam, ${fmtBeam(input.length)} metres long. ${input.loads.length ? input.loads.map(describeLoad).join('. ') : 'No loads'}.`}>
                <Sketch input={input} width={width} />
              </View>
              <T variant="smallStrong">Shear force (kN)</T>
              <View accessible accessibilityRole="image" accessibilityLabel={`Shear force diagram. Largest shear force ${peak(r.maxShear.value ? r.maxShear : null, 'kilonewtons')}.${r.zeroShear.length ? ` The shear force is zero at ${list(r.zeroShear)}.` : ''}`}>
                <Curve r={r} pick="v" width={width} color={c.accent} />
              </View>
              <T variant="smallStrong">Bending moment (kN·m), sagging drawn upward</T>
              <View accessible accessibilityRole="image" accessibilityLabel={`Bending moment diagram. ${summary}`}>
                <Curve r={r} pick="m" width={width} color={c.secondary} />
              </View>
            </View>
            <T variant="bodyStrong" testID="beam-summary" accessibilityLiveRegion="polite">
              {summary}
            </T>
            <T variant="small" testID="beam-zero">
              {r.zeroShear.length ? `The shear force passes through zero at ${list(r.zeroShear)}; the bending moment has a peak there.` : 'The shear force does not change sign along the beam.'}
            </T>
            <T variant="small" testID="beam-contra">
              {r.contraflexure.length ? `Point${r.contraflexure.length === 1 ? '' : 's'} of contraflexure (the moment changes sign): ${list(r.contraflexure)}.` : 'No point of contraflexure: the bending moment keeps one sign.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Values at each section</T>
            <MonoTable header={['x (m)', 'Shear (kN)', 'Moment (kN·m)']} rows={rows} label="Shear force and bending moment at every point where a load or support acts. An arrow shows a jump from just left to just right of the point" testID="beam-table" />
            <T variant="caption" tone="faint">
              Shear is positive when the part of the beam to the left pushes up; bending moment is positive when sagging. An arrow means the value jumps at that point, from just left of it to just right. The beam&apos;s own weight is not included unless you add it as a UDL.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="beam" />
      </Stack>
    </Screen>
  );
}
