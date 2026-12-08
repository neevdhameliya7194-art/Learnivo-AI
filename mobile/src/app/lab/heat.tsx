import { useState } from 'react';
import { View } from 'react-native';
import { parseHeatInput, showEng, showTemp, solveWall, type HeatResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

interface Fields {
  area: string;
  hot: string;
  cold: string;
  layers: string;
  h1: string;
  h2: string;
}
const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Brick wall', f: { area: '10', hot: '25', cold: '5', layers: 'brick 230 0.7', h1: '', h2: '' } },
  { label: 'Insulated wall with convection', f: { area: '1', hot: '22', cold: '-3', layers: 'brick 230 0.7\ninsulation 50 0.04\nplaster 12 0.5', h1: '8', h2: '25' } },
  { label: 'Furnace wall', f: { area: '2', hot: '900', cold: '60', layers: 'firebrick 200 1.2\ninsulating brick 100 0.15\nsteel 6 45', h1: '', h2: '' } },
  { label: 'Window glass', f: { area: '1.5', hot: '20', cold: '0', layers: 'glass 4 0.8', h1: '8', h2: '25' } },
];
const sameFields = (a: Fields, b: Fields) => (Object.keys(a) as (keyof Fields)[]).every((k) => a[k] === b[k]);

interface Shown {
  key: string;
  r: HeatResult;
}
const solve = (f: Fields): { shown?: Shown; error?: string } => {
  const p = parseHeatInput(f);
  if (!p.input) return { error: p.error };
  const i = p.input;
  return { shown: { key: [i.area, i.hot, i.cold, i.h1, i.h2, ...i.layers.map((l) => `${l.name}:${l.thickness}:${l.k}`)].join('|'), r: solveWall(i) } };
};

export default function HeatLab() {
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.f);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0]!.f).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const set = (key: keyof Fields) => (t: string) => setF((v) => ({ ...v, [key]: t }));

  return (
    <Screen title="Heat conduction" subtitle="Steady heat flow through a wall of several layers, by thermal resistances in series." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={sameFields(f, e.f)} onPress={() => setF(e.f)} testID={`heat-example-${i}`} />
              ))}
            </Row>
            <Input label="Layers from side 1 to side 2: name, thickness in mm, k in W/m·K" value={f.layers} onChangeText={set('layers')} multiline numberOfLines={4} autoCorrect={false} autoCapitalize="none" testID="heat-layers" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Area A (m²)" value={f.area} onChangeText={set('area')} keyboardType="decimal-pad" testID="heat-area" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Temperature, side 1 (°C)" value={f.hot} onChangeText={set('hot')} keyboardType="numbers-and-punctuation" testID="heat-hot" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Temperature, side 2 (°C)" value={f.cold} onChangeText={set('cold')} keyboardType="numbers-and-punctuation" testID="heat-cold" />
              </View>
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="h on side 1 (W/m²·K), optional" value={f.h1} onChangeText={set('h1')} keyboardType="decimal-pad" testID="heat-h1" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="h on side 2 (W/m²·K), optional" value={f.h2} onChangeText={set('h2')} keyboardType="decimal-pad" testID="heat-h2" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="heat-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'One layer per line, up to 6. Leave a convection coefficient h empty when the temperature given on that side is the surface temperature; fill it in when the temperature is that of the air or fluid.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="heat-answer" accessibilityLiveRegion="polite">
              {r.answerText}
            </T>
            <T variant="small" testID="heat-total">
              {r.totalLine}
            </T>
            <T variant="small" testID="heat-q">
              {r.qLine}
            </T>
            <T variant="small" testID="heat-flux">
              {r.fluxLine}
            </T>
            <T variant="small" testID="heat-u">
              {r.uLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Resistances</T>
            <MonoTable header={['Element', 'R (K/W)', 'Drop (°C)']} rows={r.rows.map((x) => [x.name, showEng(x.r), showTemp(x.drop)])} label="Each element of the wall with its thermal resistance and the temperature drop across it" testID="heat-table" />
            {r.rows.map((x, i) => (
              <T key={i} variant="small" testID={`heat-row-${i}`}>
                {x.name}: R = {x.formula} = {showEng(x.r)} K/W
              </T>
            ))}
            <T variant="small" tone="muted" testID="heat-control">
              {r.controlLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Temperatures through the wall</T>
            <MonoTable
              header={['Where', '°C']}
              rows={[[r.input.h1 > 0 ? 'Fluid on side 1' : 'Surface on side 1', showTemp(r.input.hot)], ...r.rows.map((x) => [x.afterLabel, showTemp(x.after)])]}
              label="The temperature at each surface and interface, from side 1 to side 2"
              testID="heat-temps"
            />
            <T variant="caption" tone="muted">
              {'Each drop is Q × R for that element, so the temperature falls fastest through the poorest conductor.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Fourier’s law for a flat layer: Q = kA(T₁ − T₂)/L. Written as Q = ΔT/R with R = L/(kA), heat flow behaves like current through resistors in series.'}</T>
            <T variant="small">{'Convection at a surface adds R = 1/(hA). The overall coefficient U collects everything into Q = UAΔT.'}</T>
            <T variant="caption" tone="faint">
              {'This is steady, one-dimensional conduction through flat layers in perfect contact, with constant conductivity. Cylinders and spheres, contact resistance, radiation, heat generation and warming-up over time are not here. Values are shown to five significant figures and temperatures to two decimal places.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="heat" />
      </Stack>
    </Screen>
  );
}
