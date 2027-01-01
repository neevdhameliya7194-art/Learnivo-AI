import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { GASMIX_GASES, gasMixShow, parseGasMix, solveGasMix, type GasMixResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'O₂ + N₂ + CH₄ by mass', basis: 'mass', parts: 'O2 8, N2 10, CH4 12', p: '100', t: '300' },
  { label: 'Air by moles', basis: 'mole', parts: 'N2 0.79, O2 0.21', p: '101.325', t: '300' },
  { label: 'Exhaust gas', basis: 'mole', parts: 'CO2 0.08, H2O 0.12, O2 0.05, N2 0.75', p: '100', t: '800' },
  { label: 'Hydrogen + methane', basis: 'mass', parts: 'H2 1, CH4 4', p: '500', t: '350' },
];

const BASES = [
  { id: 'mass', label: 'Amounts in kg' },
  { id: 'mole', label: 'Amounts in kmol' },
];

function Bars({ r, width, colors }: { r: GasMixResult; width: number; colors: string[] }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const left = 64;
  const bw = w - left - 6;
  const bar = (y: number, key: 'mf' | 'y', title: string) => {
    let x0 = left;
    return (
      <G>
        <SvgText x={4} y={y + 19} fontSize={11} fontWeight="700" fill={c.text}>
          {title}
        </SvgText>
        {r.rows.map((row, i) => {
          const wd = row[key] * bw;
          const x = x0;
          x0 += wd;
          return (
            <G key={row.id}>
              <Rect x={x} y={y} width={Math.max(0.5, wd)} height={28} fill={colors[i % colors.length]} fillOpacity={0.3} stroke={colors[i % colors.length]} strokeWidth={1.5} />
              {wd > 34 ? (
                <SvgText x={x + wd / 2} y={y + 18} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {`${Math.round(row[key] * 100)}%`}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    );
  };
  return (
    <Svg width={w} height={84}>
      <G>
        {bar(4, 'mf', 'Mass')}
        {bar(46, 'y', 'Moles')}
      </G>
    </Svg>
  );
}

export default function GasMixLab() {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning, c.danger, c.success, c.textMuted];
  const [basis, setBasis] = useState(EXAMPLES[0]!.basis);
  const [parts, setParts] = useState(EXAMPLES[0]!.parts);
  const [p, setP] = useState(EXAMPLES[0]!.p);
  const [t, setT] = useState(EXAMPLES[0]!.t);
  const [width, setWidth] = useState(320);
  const parsed = parseGasMix(basis, parts, p, t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GasMixResult>(() => solveGasMix(parseGasMix(EXAMPLES[0]!.basis, EXAMPLES[0]!.parts, EXAMPLES[0]!.p, EXAMPLES[0]!.t).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGasMix(parsed.values));
  const r = last;

  return (
    <Screen title="Ideal-gas mixtures" subtitle="Mass and mole fractions, apparent molar mass, Dalton's partial pressures, Amagat's partial volumes and the mixture's own R, cp and k." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={basis === e.basis && parts === e.parts && p === e.p && t === e.t}
                  onPress={() => {
                    setBasis(e.basis);
                    setParts(e.parts);
                    setP(e.p);
                    setT(e.t);
                  }}
                  testID={`gm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {BASES.map((b) => (
                <Chip key={b.id} label={b.label} selected={basis === b.id} onPress={() => setBasis(b.id)} testID={`gm-basis-${b.id}`} />
              ))}
            </Row>
            <Input label={`Gases and amounts (${GASMIX_GASES.map((g) => g.id).join(', ')})`} value={parts} onChangeText={setParts} autoCapitalize="none" autoCorrect={false} testID="gm-parts" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Pressure P (kPa)" value={p} onChangeText={setP} keyboardType="decimal-pad" testID="gm-p" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Temperature T (K)" value={t} onChangeText={setT} keyboardType="decimal-pad" testID="gm-t" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Each gas"
              header={['Gas', 'kg', 'kmol', 'Mass fr.', 'Mole fr.', 'P_i kPa', 'V_i m³']}
              rows={r.rows.map((x) => [x.id, gasMixShow(x.mass), gasMixShow(x.moles), gasMixShow(x.mf), gasMixShow(x.y), gasMixShow(x.partialP), gasMixShow(x.partialV)])}
              testID="gm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Mass share against mole share</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Two bars: mass fractions ${r.rows.map((x) => `${x.id} ${Math.round(x.mf * 100)}%`).join(', ')}; mole fractions ${r.rows.map((x) => `${x.id} ${Math.round(x.y * 100)}%`).join(', ')}.`}>
              <Bars r={r} width={width} colors={colors} />
            </View>
            <Row wrap gap={space.sm}>
              {r.rows.map((x, i) => (
                <LegendItem key={x.id} color={colors[i % colors.length]!} mark="■" label={x.label} />
              ))}
            </Row>
            <T variant="small">{'Light gases take a bigger share of the moles than of the mass. The mole bar is also the share of the pressure (Dalton) and of the volume (Amagat).'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'N_i = m_i / M_i     y_i = N_i / N     mf_i = m_i / m\nM = m / N = Σ y_i·M_i     R = Rᵤ / M\nDalton: P_i = y_i·P     Amagat: V_i = y_i·V\ncp = Σ mf_i·cp_i     cv = cp − R     k = cp / cv'}
            </T>
            <T variant="small">{'For ideal gases the mole fraction, pressure fraction and volume fraction are the same number. Mass-based properties (cp, cv, R per kg) average with mass fractions; molar ones average with mole fractions.'}</T>
            <T variant="caption" tone="faint">{'Ideal-gas behaviour and specific heats near 300 K are assumed for every gas, also at other temperatures. Real gases at high pressure need compressibility factors (Kay’s rule).'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="gasmix" />
      </Stack>
    </Screen>
  );
}
