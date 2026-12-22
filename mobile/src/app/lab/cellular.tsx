import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { cellularGroup, parseCellular, showCellular, solveCellular, type CellularResult, type CellularSectors } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  i: number;
  j: number;
  channels: string;
  radius: string;
  cells: string;
  exponent: string;
  wanted: string;
  sectors: CellularSectors;
}

const EXAMPLES: (Form & { label: string })[] = [
  { label: 'Classic N = 7', i: 2, j: 1, channels: '490', radius: '2', cells: '70', exponent: '4', wanted: '18', sectors: 1 },
  { label: 'N = 4 with 3 sectors', i: 2, j: 0, channels: '395', radius: '1', cells: '100', exponent: '4', wanted: '18', sectors: 3 },
  { label: 'City, n = 3', i: 2, j: 1, channels: '360', radius: '1.5', cells: '60', exponent: '3', wanted: '15', sectors: 1 },
];
const FIELDS = ['i', 'j', 'channels', 'radius', 'cells', 'exponent', 'wanted', 'sectors'] as const;
const HEIGHT = 300;

/** The honeycomb: equal numbers share channels, and the six nearest repeats of the middle cell are joined to it. */
function Honeycomb({ r, width }: { r: CellularResult; width: number }) {
  const { c } = useTheme();
  const { i, j } = r.input;
  const size = Math.min(24, (Math.min(width, HEIGHT) / 2 - 4) / (r.q + 0.9));
  const at = (q: number, p: number) => ({ x: width / 2 + size * Math.sqrt(3) * (q + p / 2), y: HEIGHT / 2 + size * 1.5 * p });
  const reach = Math.ceil(width / size / 1.5) + 1;
  const cells: { q: number; p: number; x: number; y: number; group: number }[] = [];
  for (let p = -reach; p <= reach; p++)
    for (let q = -2 * reach; q <= 2 * reach; q++) {
      const { x, y } = at(q, p);
      if (x > -size && x < width + size && y > -size && y < HEIGHT + size) cells.push({ q, p, x, y, group: cellularGroup(i, j, q, p) });
    }
  const home = cellularGroup(i, j, 0, 0);
  const near = (z: { x: number; y: number }) => Math.hypot(z.x - width / 2, z.y - HEIGHT / 2);
  // One cell of every group, as close to the middle as possible: one cluster.
  const cluster = new Map<number, (typeof cells)[number]>();
  for (const z of cells) if (!cluster.has(z.group) || near(z) < near(cluster.get(z.group)!) - 1e-6) cluster.set(z.group, z);
  const D = r.q * size;
  const hex = (x: number, y: number) => Array.from({ length: 6 }, (_, k) => `${(x + size * Math.sin((k * Math.PI) / 3)).toFixed(1)},${(y + size * Math.cos((k * Math.PI) / 3)).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={HEIGHT}>
      {cells.map((z) => {
        const same = z.group === home;
        const mine = cluster.get(z.group) === z;
        const col = same ? c.accent : c.secondary;
        return (
          <G key={`${z.q},${z.p}`}>
            <Polygon points={hex(z.x, z.y)} fill={same || mine ? col : c.cardAlt} fillOpacity={same ? 0.35 : mine ? 0.2 : 0.5} stroke={same ? c.accent : c.textFaint} strokeWidth={same ? 1.8 : 0.7} />
            {size >= 9 ? (
              <SvgText x={z.x} y={z.y + 4} fontSize={Math.min(12, size * 0.8)} fontWeight={same ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {String(z.group + 1)}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      {cells
        .filter((z) => z.group === home && near(z) > 1 && near(z) < D + 1)
        .map((z) => {
          const u = { x: (z.x - width / 2) / D, y: (z.y - HEIGHT / 2) / D };
          return <Line key={`${z.q},${z.p}`} x1={width / 2 + u.x * size * 0.6} y1={HEIGHT / 2 + u.y * size * 0.6} x2={z.x - u.x * size * 0.6} y2={z.y - u.y * size * 0.6} stroke={c.danger} strokeWidth={1.8} strokeDasharray="5 3" />;
        })}
    </Svg>
  );
}

export default function CellularLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCellular(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CellularResult>(() => solveCellular(parseCellular(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCellular(parsed.values));
  const r = last;

  return (
    <Screen title="Cellular frequency reuse" subtitle="The same channels are used again a few cells away. How far is far enough?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, k) => (
                <Chip key={x.label} label={x.label} selected={FIELDS.every((z) => f[z] === x[z])} onPress={() => setF(x)} testID={`cr-example-${k}`} />
              ))}
            </Row>
            <T variant="smallStrong">Shift i: cells along a row</T>
            <Row wrap gap={space.xs}>
              {[0, 1, 2, 3, 4].map((n) => (
                <Chip key={n} label={`i = ${n}`} selected={f.i === n} onPress={() => setF({ ...f, i: n })} testID={`cr-i-${n}`} />
              ))}
            </Row>
            <T variant="smallStrong">Shift j: then turn 60° and go j cells</T>
            <Row wrap gap={space.xs}>
              {[0, 1, 2, 3, 4].map((n) => (
                <Chip key={n} label={`j = ${n}`} selected={f.j === n} onPress={() => setF({ ...f, j: n })} testID={`cr-j-${n}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {([1, 3, 6] as const).map((n) => (
                <Chip key={n} label={n === 1 ? 'No sectors' : `${n} sectors`} selected={f.sectors === n} onPress={() => setF({ ...f, sectors: n })} testID={`cr-sectors-${n}`} />
              ))}
            </Row>
            <Input label="Channels in all" value={f.channels} onChangeText={(channels) => setF({ ...f, channels })} keyboardType="number-pad" testID="cr-channels" />
            <Input label="Cell radius R (km)" value={f.radius} onChangeText={(radius) => setF({ ...f, radius })} keyboardType="decimal-pad" testID="cr-radius" />
            <Input label="Cells in the network" value={f.cells} onChangeText={(cells) => setF({ ...f, cells })} keyboardType="number-pad" testID="cr-cells" />
            <Input label="Path-loss exponent n" value={f.exponent} onChangeText={(exponent) => setF({ ...f, exponent })} keyboardType="decimal-pad" testID="cr-exponent" />
            <Input label="SIR wanted (dB)" value={f.wanted} onChangeText={(wanted) => setF({ ...f, wanted })} keyboardType="decimal-pad" testID="cr-wanted" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Honeycomb of cells numbered 1 to ${r.cluster} by channel group. The six nearest cells with the same number as the middle one are ${showCellular(r.distance)} km from it.`}
            >
              <Honeycomb r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="Same channels as the middle cell" />
              <LegendItem color={c.secondary} mark="2" label="The rest of one cluster" />
              <LegendItem color={c.danger} mark="┄" label="Reuse distance D" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, k) => (
              <T key={k} variant="small" testID="cr-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every cluster size</T>
            <MonoTable
              label="Cluster sizes with their SIR"
              header={['N', 'i, j', 'channels/cell', 'SIR dB', 'enough?']}
              rows={r.options.map((o) => [String(o.n), `${o.i}, ${o.j}`, showCellular(r.input.channels / o.n), o.db.toFixed(2).replace('-', '−'), o.db >= r.input.wanted - 1e-9 ? 'yes' : 'no'])}
              testID="cr-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'N = i² + ij + j²\nD/R = √(3N)\nSIR = (D/R)ⁿ / 6'}
            </T>
            <T variant="small">A small cluster gives each cell more channels, but the same channels come back sooner and interfere more. The cell radius does not change the SIR: shrink every cell and D shrinks with it. That is why splitting cells adds capacity.</T>
            <T variant="small">Sectors point the antennas, so each one hears fewer of the co-channel cells. The SIR rises, which may allow a smaller cluster, but every sector has fewer channels to share.</T>
            <T variant="caption" tone="faint">
              Only the six nearest co-channel cells are counted, all taken to be D away, with equal power and no fading. A phone at the edge of its cell is nearer to some of them, so the true SIR there is a little lower. Networks since 3G often reuse every channel in every cell and handle the interference in other ways.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cellular" />
      </Stack>
    </Screen>
  );
}
