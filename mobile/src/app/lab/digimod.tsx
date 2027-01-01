import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { dmProb, dmSig, dmUnit, parseDigiMod, solveDigiMod, type DigiModResult, type DigiModScheme } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SCHEMES: { id: DigiModScheme; label: string }[] = [
  { id: 'psk', label: 'PSK (M = 2, 4, 8, 16)' },
  { id: 'qam', label: 'Square QAM (M = 4, 16, 64)' },
];

const EXAMPLES: { label: string; scheme: DigiModScheme; m: string; rate: string; alpha: string; db: string; bits: string }[] = [
  { label: '16-QAM modem', scheme: 'qam', m: '16', rate: '10', alpha: '0.5', db: '10', bits: '1011 0010 1110' },
  { label: 'QPSK link', scheme: 'psk', m: '4', rate: '2', alpha: '0.25', db: '8', bits: '00 01 11 10' },
  { label: '8-PSK', scheme: 'psk', m: '8', rate: '9', alpha: '0', db: '12', bits: '101 110 011' },
  { label: 'BPSK at 6 dB', scheme: 'psk', m: '2', rate: '1', alpha: '1', db: '6', bits: '1011' },
  { label: '64-QAM, bits padded', scheme: 'qam', m: '64', rate: '60', alpha: '0.35', db: '18', bits: '1011010' },
];

/** The constellation at Es = 1, with the sent symbols numbered and one closest pair marked. */
function Constellation({ r, width }: { r: DigiModResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 340);
  const h = w;
  const mid = w / 2;
  const reach = Math.max(...r.points.map((p) => Math.max(Math.abs(p.i), Math.abs(p.q)))) * 1.25;
  const px = (v: number) => mid + (v / reach) * (w / 2 - 16);
  const py = (v: number) => mid - (v / reach) * (h / 2 - 16);
  const dense = r.points.length > 16;
  const order = new Map<string, number[]>();
  r.symbols.forEach((s, n) => order.set(s.point.label, [...(order.get(s.point.label) ?? []), n + 1]));
  // One pair of nearest neighbours to show d_min.
  let pair: [number, number] | null = null;
  for (let a = 0; a < r.points.length && !pair; a++)
    for (let b = a + 1; b < r.points.length; b++) {
      const pa = r.points[a]!;
      const pb = r.points[b]!;
      if (Math.abs(Math.hypot(pa.i - pb.i, pa.q - pb.q) - r.dmin) < 1e-9 && pa.i >= -1e-9 && pb.i >= -1e-9) {
        pair = [a, b];
        break;
      }
    }
  const circle = r.input.scheme === 'psk';
  const rad = (1 / reach) * (w / 2 - 16);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={8} y1={mid} x2={w - 8} y2={mid} stroke={c.textMuted} strokeWidth={0.8} />
        <Line x1={mid} y1={8} x2={mid} y2={h - 8} stroke={c.textMuted} strokeWidth={0.8} />
        <SvgText x={w - 10} y={mid - 6} fontSize={11} fill={c.text} textAnchor="end">
          I
        </SvgText>
        <SvgText x={mid + 6} y={16} fontSize={11} fill={c.text}>
          Q
        </SvgText>
        {circle ? <Circle cx={mid} cy={mid} r={rad} stroke={c.textMuted} strokeWidth={0.8} strokeDasharray="4 4" fill="none" /> : null}
        {pair ? (
          <Line
            x1={px(r.points[pair[0]]!.i)}
            y1={py(r.points[pair[0]]!.q)}
            x2={px(r.points[pair[1]]!.i)}
            y2={py(r.points[pair[1]]!.q)}
            stroke={c.warning}
            strokeWidth={2.5}
            strokeDasharray="5 3"
          />
        ) : null}
        {r.points.map((p) => {
          const sent = order.get(p.label);
          return (
            <G key={p.label}>
              <Circle cx={px(p.i)} cy={py(p.q)} r={sent ? 7 : dense ? 3.5 : 5} fill={sent ? c.accent : c.secondary} fillOpacity={sent ? 0.35 : 0.6} stroke={sent ? c.accent : c.secondary} strokeWidth={sent ? 2.5 : 1} />
              {!dense || sent ? (
                <SvgText x={px(p.i)} y={py(p.q) + (dense ? 18 : 17)} fontSize={dense ? 8 : 9} fill={c.text} textAnchor="middle">
                  {p.label}
                </SvgText>
              ) : null}
              {sent ? (
                <SvgText x={px(p.i) + 9} y={py(p.q) - 7} fontSize={9} fill={c.text} fontWeight="bold">
                  {sent.length > 3 ? `${sent.slice(0, 3).join(',')}…` : sent.join(',')}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** The passband wave I·cos ωt − Q·sin ωt, two carrier cycles per symbol. */
function Wave({ r, width }: { r: DigiModResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 150;
  const syms = r.symbols.slice(0, 12);
  const n = syms.length;
  const peak = Math.max(...r.points.map((p) => p.amp)) * 1.1;
  const left = 8;
  const span = w - 16;
  const px = (t: number) => left + (t / n) * span;
  const py = (v: number) => 24 + (h - 34) / 2 - (v / peak) * ((h - 34) / 2);
  const steps = 60;
  let d = '';
  syms.forEach((s, k) => {
    for (let j = 0; j <= steps; j++) {
      const t = k + j / steps;
      const v = s.point.i * Math.cos(2 * Math.PI * 2 * (j / steps)) - s.point.q * Math.sin(2 * Math.PI * 2 * (j / steps));
      d += `${d ? 'L' : 'M'}${px(t).toFixed(1)},${py(v).toFixed(1)} `;
    }
  });
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={py(0)} x2={w - 8} y2={py(0)} stroke={c.textMuted} strokeWidth={0.6} />
        {syms.map((s, k) => (
          <G key={k}>
            <Line x1={px(k)} y1={18} x2={px(k)} y2={h - 6} stroke={c.textMuted} strokeWidth={0.6} strokeDasharray="3 3" />
            <SvgText x={px(k + 0.5)} y={12} fontSize={n > 8 ? 7 : 9} fill={c.text} textAnchor="middle">
              {s.bits}
            </SvgText>
          </G>
        ))}
        <Line x1={px(n)} y1={18} x2={px(n)} y2={h - 6} stroke={c.textMuted} strokeWidth={0.6} strokeDasharray="3 3" />
        <Path d={d} stroke={c.accent} strokeWidth={1.6} fill="none" />
      </G>
    </Svg>
  );
}

export default function DigiModLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [scheme, setScheme] = useState<DigiModScheme>(e0.scheme);
  const [m, setM] = useState(e0.m);
  const [rate, setRate] = useState(e0.rate);
  const [alpha, setAlpha] = useState(e0.alpha);
  const [db, setDb] = useState(e0.db);
  const [bits, setBits] = useState(e0.bits);
  const [width, setWidth] = useState(320);
  const parsed = parseDigiMod(scheme, m, rate, alpha, db, bits);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DigiModResult>(() => solveDigiMod(parseDigiMod(e0.scheme, e0.m, e0.rate, e0.alpha, e0.db, e0.bits).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDigiMod(parsed.values));
  const r = last;
  const i = r.input;
  const psk = i.scheme === 'psk';

  return (
    <Screen title="Digital modulation: PSK and QAM" subtitle="Bits grouped into symbols and placed on a Gray-coded constellation: symbol rate, bandwidth, minimum distance and the error rate over a noisy channel." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={scheme === e.scheme && m === e.m && rate === e.rate && alpha === e.alpha && db === e.db && bits === e.bits}
                  onPress={() => {
                    setScheme(e.scheme);
                    setM(e.m);
                    setRate(e.rate);
                    setAlpha(e.alpha);
                    setDb(e.db);
                    setBits(e.bits);
                  }}
                  testID={`dm-example-${n}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SCHEMES.map((s) => (
                <Chip key={s.id} label={s.label} selected={scheme === s.id} onPress={() => setScheme(s.id)} testID={`dm-scheme-${s.id}`} />
              ))}
            </Row>
            <Input label="Number of symbols M" value={m} onChangeText={setM} keyboardType="number-pad" testID="dm-m" />
            <Input label="Bit rate Rb (kbit/s)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" testID="dm-rate" />
            <Input label="Raised-cosine roll-off α (0 to 1)" value={alpha} onChangeText={setAlpha} keyboardType="decimal-pad" testID="dm-alpha" />
            <Input label="Eb/N0 (dB)" value={db} onChangeText={setDb} keyboardType="numbers-and-punctuation" testID="dm-db" />
            <Input label="Bits to send (0 and 1, up to 48)" value={bits} onChangeText={setBits} testID="dm-bits" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="dm-working">
              {`k = log2 ${i.m} = ${r.k}; Rs = Rb/k = ${dmUnit(i.rb, 'bit/s')} ÷ ${r.k} = ${dmUnit(r.rs, 'baud')}. The Nyquist minimum bandwidth is Rs = ${dmUnit(r.bMin, 'Hz')}; with roll-off α it is Rs(1 + α) = ${dmUnit(r.bw, 'Hz')}. d_min = ${psk ? `2 sin(π/${i.m})` : `√(6/(${i.m} − 1))`} = ${dmSig(r.dminFormula)}, the same as the closest pair found by checking every pair. Peak-to-average energy ${dmSig(r.papr)} (${dmSig(10 * Math.log10(r.papr))} dB).`}
            </T>
            <T variant="small" testID="dm-errors">
              {`Eb/N0 = ${dmSig(i.ebn0Db)} dB = ${dmSig(r.ebn0)}, so Es/N0 = k·Eb/N0 = ${dmSig(r.esn0)}. ${
                psk && i.m === 2
                  ? 'BPSK: Ps = Pb = Q(√(2Eb/N0))'
                  : psk && i.m === 4
                    ? 'QPSK: Pb = Q(√(2Eb/N0)) and Ps = 2Q − Q²'
                    : psk
                      ? `${r.name}: Ps ≈ 2Q(√(2Es/N0)·sin(π/${i.m}))`
                      : `${r.name}: P = 2(1 − 1/√M)·Q(√(3Es/((M − 1)N0))) on each axis, Ps = 1 − (1 − P)²`
              } = ${dmProb(r.ser)}; bit error rate ${r.exact && (i.m === 2 || i.m === 4) ? '' : '≈ Ps/k '}= ${dmProb(r.ber)}.`}
            </T>
            {r.padded ? (
              <T variant="small" tone="warning" testID="dm-padded">
                {`${i.bits.length} bits do not split evenly into ${r.k}-bit symbols, so ${r.padded} zero${r.padded === 1 ? ' was' : 's were'} added at the end.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`${r.name} constellation (Es = 1)`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.name} constellation of ${i.m} points with Gray labels; the ${r.symbols.length} sent symbols are numbered; the closest pair is ${dmSig(r.dmin)} apart.`}
            >
              <Constellation r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="●" label="Constellation point" />
              <LegendItem color={c.accent} mark="◉" label="Sent symbol (numbered)" />
              <LegendItem color={c.warning} mark="┅" label="d_min" />
            </Row>
            <T variant="small" testID="dm-gray">
              {`Gray coding: all ${r.neighbourPairs} pairs of nearest neighbours differ in ${r.grayPairs === r.neighbourPairs ? 'exactly one bit' : `one bit in only ${r.grayPairs} cases`}, so the most likely mistake costs one bit, not ${r.k}.`}
            </T>
            <T variant="h3">The modulated carrier</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`The carrier for the first ${Math.min(12, r.symbols.length)} symbols; each symbol changes its amplitude and phase.`}>
              <Wave r={r} width={width} />
            </View>
            <T variant="caption" tone="faint">
              {`s(t) = I·cos ωc t − Q·sin ωc t, drawn with two carrier cycles per symbol${r.symbols.length > 12 ? ' for the first 12 symbols' : ''}.`}
            </T>
            <MonoTable
              label="Each symbol's bits, I and Q, amplitude and phase"
              header={['#', 'Bits', psk ? 'I' : 'I level', psk ? 'Q' : 'Q level', 'Amplitude', 'Phase']}
              rows={r.symbols.map((s, n) => [String(n + 1), s.bits, dmSig(s.point.li), dmSig(s.point.lq), dmSig(s.point.amp), `${dmSig(s.point.phase)}°`])}
              testID="dm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'k = log2 M bits per symbol, so the symbol (baud) rate is Rb/k. Raised-cosine pulses need B = Rs(1 + α): α = 0 is the Nyquist minimum, α = 1 doubles it.'}</T>
            <T variant="small">{'More points pack more bits into the same bandwidth but sit closer together: d_min = 2 sin(π/M) for M-PSK and √(6/(M − 1)) for square M-QAM at Es = 1, so higher orders need more Eb/N0 for the same error rate. QAM spreads points over amplitude and phase, so it beats PSK of the same M but needs a linear amplifier (peak-to-average above 1).'}</T>
            <T variant="small">{'Gray coding gives neighbouring points labels that differ in one bit, so the bit error rate is about the symbol error rate divided by k.'}</T>
            <T variant="caption" tone="faint">
              {'Coherent detection on an additive white Gaussian noise channel with perfect timing and carrier recovery. M-PSK error rates for M ≥ 8 use the nearest-neighbour approximation; QPSK is drawn turned by 45°, and other books may use other (equally valid) Gray labellings.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="digimod" />
      </Stack>
    </Screen>
  );
}
