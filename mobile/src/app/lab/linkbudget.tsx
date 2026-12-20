import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { fmtDb, fmtLinkBudget, fmtWatts, freeSpaceLoss, parseLinkBudget, solveLinkBudget, type LinkBudgetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { pt: string; gt: string; gr: string; f: string; d: string; loss: string; sens: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Wi-Fi 2.4 GHz, 1 km', f: { pt: '20', gt: '6', gr: '6', f: '2400', d: '1', loss: '2', sens: '-85' } },
  { label: 'Too far: 5 km, no gain', f: { pt: '20', gt: '0', gr: '0', f: '2400', d: '5', loss: '0', sens: '-85' } },
  { label: '900 MHz, 10 km', f: { pt: '30', gt: '2', gr: '2', f: '900', d: '10', loss: '3', sens: '-100' } },
  { label: '5.8 GHz dish link, 30 km', f: { pt: '36', gt: '24', gr: '24', f: '5800', d: '30', loss: '4', sens: '-80' } },
];

const F = fmtLinkBudget;
const D = fmtDb;
const range = (km: number) => (km < 1 ? `${F(km * 1000)} m` : `${F(km)} km`);

/** Signal level along the chain: Pt, after the transmit antenna, after free space, after the receive antenna, after losses. */
function Staircase({ r, width }: { r: LinkBudgetResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 220;
  const left = 46;
  const right = w - 10;
  const top = 18;
  const bottom = h - 30;
  const levels = [...r.stages.map((s) => s.level), r.input.sens];
  const hi = Math.max(...levels) + 5;
  const lo = Math.min(...levels) - 5;
  const Y = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
  const n = r.stages.length;
  const step = (right - left) / n;
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left - 4} y={top + 4} fontSize={9} textAnchor="end" fill={c.text}>
        {D(hi)}
      </SvgText>
      <SvgText x={left - 4} y={bottom} fontSize={9} textAnchor="end" fill={c.text}>
        {D(lo)}
      </SvgText>
      <Line x1={left} y1={Y(r.input.sens)} x2={right} y2={Y(r.input.sens)} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" />
      <SvgText x={left + 4} y={Y(r.input.sens) - 5} fontSize={10} fontWeight="bold" fill={c.text}>
        {`sensitivity ${D(r.input.sens)} dBm`}
      </SvgText>
      {r.stages.map((s, i) => {
        const x0 = left + i * step;
        const x1 = x0 + step;
        const prev = i === 0 ? s.level : r.stages[i - 1]!.level;
        const color = i === 0 ? c.secondary : i === n - 1 ? c.accent : s.change >= 0 ? c.secondary : c.warning;
        return (
          <G key={s.label}>
            {i > 0 ? <Line x1={x0} y1={Y(prev)} x2={x0} y2={Y(s.level)} stroke={color} strokeWidth={1.5} strokeDasharray="3 2" /> : null}
            <Line x1={x0} y1={Y(s.level)} x2={x1} y2={Y(s.level)} stroke={color} strokeWidth={3} />
            <SvgText x={(x0 + x1) / 2} y={Y(s.level) - 6} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {D(s.level)}
            </SvgText>
            <SvgText x={(x0 + x1) / 2} y={bottom + 16} fontSize={10} textAnchor="middle" fill={c.text}>
              {s.label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Received power against distance on a log scale, with the sensitivity and the largest range. */
function RangePlot({ r, width }: { r: LinkBudgetResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 190;
  const left = 46;
  const right = w - 12;
  const top = 14;
  const bottom = h - 34;
  const { pt, gt, gr, f, loss, sens, d } = r.input;
  const dLo = Math.min(d, r.maxRange) / 10;
  const dHi = Math.max(d, r.maxRange) * 10;
  const prAt = (km: number) => pt + gt + gr - freeSpaceLoss(km, f) - loss;
  const pts = Array.from({ length: 41 }, (_, k) => dLo * Math.pow(dHi / dLo, k / 40));
  const vals = pts.map(prAt);
  const yHi = Math.max(...vals, sens) + 3;
  const yLo = Math.min(...vals, sens) - 3;
  const X = (km: number) => left + (Math.log10(km / dLo) / Math.log10(dHi / dLo)) * (right - left);
  const Y = (v: number) => top + ((yHi - v) / (yHi - yLo)) * (bottom - top);
  return (
    <Svg width={w} height={h}>
      <Rect x={left} y={top} width={Math.max(0, X(Math.min(r.maxRange, dHi)) - left)} height={bottom - top} fill={c.accent} fillOpacity={0.1} />
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={Y(sens)} x2={right} y2={Y(sens)} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" />
      <Polyline points={pts.map((km, k) => `${X(km)},${Y(vals[k]!)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Circle cx={X(d)} cy={Y(r.pr)} r={5} fill={c.secondary} />
      <Line x1={X(r.maxRange)} y1={top} x2={X(r.maxRange)} y2={bottom} stroke={c.accent} strokeWidth={1.5} />
      <SvgText x={Math.min(X(r.maxRange) + 4, right - 4)} y={top + 10} fontSize={10} fontWeight="bold" textAnchor={X(r.maxRange) > right - 90 ? 'end' : 'start'} fill={c.text}>
        {`max ${range(r.maxRange)}`}
      </SvgText>
      <SvgText x={left - 4} y={top + 6} fontSize={9} textAnchor="end" fill={c.text}>
        {D(yHi)}
      </SvgText>
      <SvgText x={left - 4} y={bottom} fontSize={9} textAnchor="end" fill={c.text}>
        {D(yLo)}
      </SvgText>
      <SvgText x={left} y={bottom + 14} fontSize={9} fill={c.text}>
        {range(dLo)}
      </SvgText>
      <SvgText x={right} y={bottom + 14} fontSize={9} textAnchor="end" fill={c.text}>
        {range(dHi)}
      </SvgText>
      <SvgText x={(left + right) / 2} y={h - 6} fontSize={10} textAnchor="middle" fill={c.text}>
        distance (log scale) · Pr in dBm
      </SvgText>
    </Svg>
  );
}

export default function LinkBudgetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseLinkBudget(f.pt, f.gt, f.gr, f.f, f.d, f.loss, f.sens);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LinkBudgetResult>(() => solveLinkBudget(parseLinkBudget(e0.f.pt, e0.f.gt, e0.f.gr, e0.f.f, e0.f.d, e0.f.loss, e0.f.sens).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLinkBudget(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 110, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );

  return (
    <Screen title="Wireless link budget" subtitle="Will a radio link close? Add the transmit power and antenna gains, take away the free-space path loss and other losses, and compare what arrives with the receiver sensitivity." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`lb-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Transmit power Pt (dBm)', 'pt', 'lb-pt')}
              {field('Tx antenna gain Gt (dBi)', 'gt', 'lb-gt')}
              {field('Rx antenna gain Gr (dBi)', 'gr', 'lb-gr')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Frequency (MHz)', 'f', 'lb-f')}
              {field('Distance (km)', 'd', 'lb-d')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Cable and other losses (dB)', 'loss', 'lb-loss')}
              {field('Receiver sensitivity (dBm)', 'sens', 'lb-sens')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="lb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The level along the link (dBm)</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Level along the link: ${r.stages.map((s) => `${s.label} ${D(s.level)} dBm`).join(', ')}; sensitivity ${D(r.input.sens)} dBm.`}
              style={{ alignItems: 'center' }}
            >
              <Staircase r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="—" label="power and gains" />
              <LegendItem color={c.warning} mark="—" label="losses" />
              <LegendItem color={c.accent} mark="—" label="received power" />
              <LegendItem color={c.danger} mark="- -" label="sensitivity" />
            </Row>
            <T variant="h3">Received power against distance</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Received power falls 20 dB for every tenfold increase in distance and reaches the sensitivity at ${range(r.maxRange)}.`} style={{ alignItems: 'center' }}>
              <RangePlot r={r} width={width} />
            </View>
            <T variant="caption" tone="muted">The shaded part is where the link closes; the dot is this link.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Link budget working"
              header={['Quantity', 'Value']}
              rows={[
                ['Wavelength λ = c/f', `${F(r.lambda)} m`],
                ['FSPL = 20·log10(4πd/λ)', `${D(r.fspl)} dB`],
                ['EIRP = Pt + Gt', `${D(r.eirp)} dBm`],
                ['Received power Pr', `${D(r.pr)} dBm`],
                ['Pr in watts', fmtWatts(r.prWatts)],
                ['Fade margin Pr − sensitivity', `${D(r.margin)} dB`],
                ['Longest range (margin 0)', range(r.maxRange)],
              ]}
              testID="lb-working"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Work in decibels and the link budget is addition: Pr = Pt + Gt + Gr − FSPL − losses. dBm is power against 1 mW (0 dBm = 1 mW, 30 dBm = 1 W); dBi is gain against an isotropic antenna.'}</T>
            <T variant="small">{'Free-space path loss = 20·log10(d in km) + 20·log10(f in MHz) + 32.45 dB. Doubling the distance or the frequency costs about 6 dB; ten times the distance costs 20 dB.'}</T>
            <T variant="small">{'A link needs a fade margin above the sensitivity, often 10 to 20 dB, to survive rain, fading and walls.'}</T>
            <T variant="caption" tone="faint">{'Free space and line of sight only, in the far field. Ground reflection, obstacles, the Fresnel zone, rain, multipath fading and noise (the signal-to-noise ratio) are not modelled.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="linkbudget" />
      </Stack>
    </Screen>
  );
}
