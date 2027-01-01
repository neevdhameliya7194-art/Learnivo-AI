import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtSteamCal, parseSteamCal, solveSteamCal, STEAMCAL_EXAMPLES, type SteamCalResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { hf1: string; hfg1: string; hg2: string; tsat2: string; t2: string; cp: string; water: string; steam: string };

/** The enthalpy scale before the valve, and the same level after it. */
function Levels({ r, width }: { r: SteamCalResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const f = fmtSteamCal;
  const { hf1, hfg1, hg2 } = r.input;
  // Only the top part of the wet range matters, so the scale starts at 70% dry.
  const lowX = Math.min(0.7, r.xMin - 0.1);
  const lo = hf1 + lowX * hfg1;
  const hi = hf1 + hfg1;
  const [y0, y1] = [26, 206];
  const Y = (h: number) => y1 - ((h - lo) / (hi - lo)) * (y1 - y0);
  const [a, b, bar] = [w * 0.14, w * 0.6, w * 0.2];
  const h = r.h2;
  const xs = [0, 1, 2, 3].map((i) => lowX + ((1 - lowX) * i) / 3);
  return (
    <Svg width={w} height={232}>
      <G>
        <Rect x={a} y={y0} width={bar} height={y1 - y0} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={1.6} />
        {xs.map((x) => (
          <G key={x}>
            <Line x1={a - 5} x2={a} y1={Y(hf1 + x * hfg1)} y2={Y(hf1 + x * hfg1)} stroke={c.textMuted} strokeWidth={1.4} />
            <SvgText x={a - 8} y={Y(hf1 + x * hfg1) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
              {x.toFixed(2)}
            </SvgText>
          </G>
        ))}
        <SvgText x={a - 8} y={14} fontSize={12} textAnchor="end" fill={c.text}>
          x
        </SvgText>
        <Rect x={b} y={y0} width={bar} height={Y(hg2) - y0} fill={c.warning} fillOpacity={0.18} stroke={c.warning} strokeWidth={1.6} />
        <Rect x={b} y={Y(hg2)} width={bar} height={y1 - Y(hg2)} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={1.6} />
        <SvgText x={b + bar + 5} y={Y(hg2) + 13} fontSize={11} fill={c.text}>
          dry
        </SvgText>
        {h === null ? null : (
          <G>
            <Line x1={a} x2={b - 9} y1={Y(h)} y2={Y(h)} stroke={c.accent} strokeWidth={2.6} />
            <Path d={`M${b - 1},${Y(h)} l-9,-5 v10 z`} fill={c.accent} />
            <Circle cx={a + bar / 2} cy={Y(h)} r={5.5} fill={c.accent} />
            <SvgText x={(a + bar + b) / 2} y={Y(h) - 8} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`h ${f(h)}`}
            </SvgText>
          </G>
        )}
        <SvgText x={a + bar / 2} y={224} fontSize={12} textAnchor="middle" fill={c.text}>
          before valve
        </SvgText>
        <SvgText x={b + bar / 2} y={224} fontSize={12} textAnchor="middle" fill={c.text}>
          after valve
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ hf1: e.hf1, hfg1: e.hfg1, hg2: e.hg2, tsat2: e.tsat2, t2: e.t2, cp: e.cp, water: e.water, steam: e.steam });
const START = pickFields(STEAMCAL_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseSteamCal(f);
  return v.values ? { r: solveSteamCal(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'hf1', label: 'hf before, kJ/kg' },
  { key: 'hfg1', label: 'hfg before, kJ/kg' },
  { key: 'hg2', label: 'hg after, kJ/kg' },
  { key: 'tsat2', label: 'Boiling point after, °C' },
  { key: 't2', label: 'Thermometer, °C' },
  { key: 'cp', label: 'cp of steam, kJ/kg·K' },
  { key: 'water', label: 'Water caught, kg' },
  { key: 'steam', label: 'Steam that went on, kg' },
];

export default function SteamCalLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SteamCalResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const m = fmtSteamCal;
  const { hf1, hfg1, hg2, tsat2, t2, cp, water, steam } = r.input;

  return (
    <Screen title="Steam dryness: throttling calorimeter" subtitle="A thermometer cannot tell wet steam from dry. Let the steam down through a valve first, and it can." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {STEAMCAL_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`sd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" testID={`sd-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="caption" tone="muted">
              Take hf, hfg, hg and the boiling point from your steam tables at the two pressures.
            </T>
            {now.error ? (
              <T variant="small" tone="danger" testID="sd-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Same enthalpy on both sides</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.h2 === null ? 'The steam after the valve is still in the wet range, so its enthalpy is not known.' : `Enthalpy ${m(r.h2)} kJ/kg before and after the valve. Before it that is wet steam of dryness ${m(r.xt!)}, after it superheated steam.`}
              style={{ alignItems: 'center' }}
            >
              <Levels r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="□" label="wet steam" />
              <LegendItem color={c.warning} mark="□" label="superheated steam" />
              {r.h2 === null ? null : <LegendItem color={c.accent} mark="→" label="through the valve at constant enthalpy" />}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.h2 === null || r.xt === null || r.x === null ? (
              <T variant="small" testID="sd-wet">{`The thermometer shows the boiling point, ${m(t2)} °C. That is the same for any mixture of water and steam, so the enthalpy after the valve is not known. Put a separator in front, or let the steam down to a lower pressure.`}</T>
            ) : (
              <>
                <T variant="small" testID="sd-h2">{`1. Superheat after the valve: ${m(t2)} − ${m(tsat2)} = ${m(r.superheat)} °C. So h = ${m(hg2)} + ${m(cp)} × ${m(r.superheat)} = ${m(r.h2)} kJ/kg.`}</T>
                <T variant="small" testID="sd-xt">{`2. Before the valve hf + x·hfg is the same: x = (${m(r.h2)} − ${m(hf1)}) ÷ ${m(hfg1)} = ${m(r.xt)}.`}</T>
                {water > 0 ? <T variant="small" testID="sd-x">{`3. Of ${m(steam + water)} kg in all, ${m(r.xt)} × ${m(steam)} = ${m(r.xt * steam)} kg is dry steam. In the pipe x = ${m(r.x)}.`}</T> : null}
              </>
            )}
            <T variant="small" testID="sd-min">{`The valve alone can measure steam down to x = (${m(hg2)} − ${m(hf1)}) ÷ ${m(hfg1)} = ${m(r.xMin)}. Wetter steam stays wet after it.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'hf₁ + x·hfg₁ = hg₂ + cp(T₂ − Tsat₂)\nx = xt · ms ÷ (ms + mw)'}
            </T>
            <T variant="small">{'In wet steam, pressure and temperature go together, so they say nothing about dryness. After the valve the steam is superheated, and its temperature fixes its enthalpy.'}</T>
            <T variant="small">{'Read the thermometer only when it shows at least about 5 °C of superheat. For wetter steam, use a separator first and combine the two results.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: no heat lost, no change in speed, steady flow, one fixed cp for the superheated steam, and a separator that catches only water. A sample may be wetter or drier than the pipe as a whole.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="steamcal" />
      </Stack>
    </Screen>
  );
}
