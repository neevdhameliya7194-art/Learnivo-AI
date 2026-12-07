import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { DISK_INFO, diskSchedule, parseDisk, type DiskAlgorithm } from '@learnivo/shared';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

const START = { requests: '98 183 37 122 14 124 65 67', head: '53', max: '199' };
const ALGOS: DiskAlgorithm[] = ['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'];
const SWEEPS: DiskAlgorithm[] = ['scan', 'cscan', 'look', 'clook'];

export default function DiskLab() {
  const { c } = useTheme();
  const [requests, setRequests] = useState(START.requests);
  const [head, setHead] = useState(START.head);
  const [max, setMax] = useState(START.max);
  const [algo, setAlgo] = useState<DiskAlgorithm>('fcfs');
  const [dir, setDir] = useState<'up' | 'down'>('up');
  const parsed = useMemo(() => parseDisk(requests, head, max), [requests, head, max]);
  const [input, setInput] = useState(() => parseDisk(START.requests, START.head, START.max));
  if (!parsed.error && JSON.stringify(parsed) !== JSON.stringify(input)) setInput(parsed);
  const up = dir === 'up';
  const r = useMemo(() => diskSchedule(input.requests, input.head, input.max, algo, up), [input, algo, up]);
  const all = useMemo(() => ALGOS.map((a) => ({ a, total: diskSchedule(input.requests, input.head, input.max, a, up).total })), [input, up]);
  const best = Math.min(...all.map((x) => x.total));
  const [width, setWidth] = useState(320);
  const rowH = 26;
  const pad = 14;
  const x = (cyl: number) => pad + (cyl / input.max) * (width - pad * 2);
  const height = pad * 2 + (r.path.length - 1) * rowH;

  return (
    <Screen title="Disk scheduling" subtitle="Total head movement for FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Input label="Requested cylinders, in arrival order" value={requests} onChangeText={setRequests} testID="disk-requests" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Head starts at" value={head} onChangeText={setHead} keyboardType="number-pad" testID="disk-head" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Last cylinder" value={max} onChangeText={setMax} keyboardType="number-pad" testID="disk-max" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="disk-error">
                {parsed.error}
              </T>
            ) : null}
            <Row wrap gap={space.xs}>
              {ALGOS.map((a) => (
                <Chip key={a} label={DISK_INFO[a].name} selected={algo === a} onPress={() => setAlgo(a)} testID={`disk-${a}`} />
              ))}
            </Row>
            {SWEEPS.includes(algo) ? (
              <Segmented<'up' | 'down'>
                options={[
                  { value: 'up', label: 'Head moving up' },
                  { value: 'down', label: 'Head moving down (to 0)' },
                ]}
                value={dir}
                onChange={setDir}
              />
            ) : null}
            <T variant="small" tone="muted">
              {DISK_INFO[algo].rule}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="disk-total">
              Total head movement: {r.total} cylinders
            </T>
            <T variant="small" tone="muted" testID="disk-order">
              Order: {r.path.join(' → ')}
            </T>
            <View onLayout={(e) => setWidth(Math.max(240, e.nativeEvent.layout.width))}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="caption" tone="muted">
                  0
                </T>
                <T variant="caption" tone="muted">
                  cylinder
                </T>
                <T variant="caption" tone="muted">
                  {input.max}
                </T>
              </Row>
              <View accessible accessibilityRole="image" accessibilityLabel={`Head movement chart. The head visits, in order: ${r.path.join(', ')}. Total ${r.total} cylinders.`}>
                <Svg width={width} height={height}>
                  <Line x1={pad} y1={2} x2={width - pad} y2={2} stroke={c.border} strokeWidth={2} />
                  {r.moves.map((m, i) => (
                    <Line key={i} x1={x(m.from)} y1={pad + i * rowH} x2={x(m.to)} y2={pad + (i + 1) * rowH} stroke={m.jump ? c.textFaint : c.accent} strokeWidth={2} strokeDasharray={m.jump ? '5 4' : undefined} />
                  ))}
                  {r.path.map((p, i) => {
                    const served = i === 0 || r.moves[i - 1]!.served;
                    return <Circle key={i} cx={x(p)} cy={pad + i * rowH} r={i === 0 ? 6 : 4.5} fill={served ? (i === 0 ? c.secondary : c.accent) : c.card} stroke={served ? c.card : c.textFaint} strokeWidth={1.5} />;
                  })}
                </Svg>
              </View>
            </View>
            <T variant="caption" tone="faint">
              Time runs downwards. The larger dot is where the head starts; a hollow dot is the end of the disk (nothing served there); a dashed line is a jump back.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant={i === r.steps.length - 1 ? 'smallStrong' : 'small'} testID="disk-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Same requests, every algorithm</T>
            {all.map(({ a, total }) => (
              <Row key={a} style={{ justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: c.border }}>
                <T variant={a === algo ? 'smallStrong' : 'small'}>
                  {DISK_INFO[a].name}
                  {total === best ? ' · least movement' : ''}
                </T>
                <T variant="small" testID={`disk-compare-${a}`}>
                  {total} cylinders
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              C-SCAN and C-LOOK count the jump back as head movement here, as most textbooks do. Some exam solutions leave it out; say which you are using.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="disk" />
      </Stack>
    </Screen>
  );
}
