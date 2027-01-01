import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseMac, solveMac, type MacResult, type MacStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'First frames', hosts: 'A1 B2 C3 D3', age: '300', events: 'A>B B>A A>B C>D D>C A>*' },
  { label: 'Forgetting', hosts: 'A1 B2 C3 D4', age: '300', events: 'B>A A>B t200 B>D t200 C>A C>B' },
  { label: 'A laptop moves', hosts: 'A1 B2 C3', age: '300', events: 'B>A A>B mB4 A>B B>C A>B' },
];

/** The switch in the middle, its ports below, the hosts under their port. */
function Network({ r, step, width }: { r: MacResult; step: MacStep; width: number }) {
  const { c } = useTheme();
  const w = width / r.ports.length;
  const x = (port: number) => (r.ports.indexOf(port) + 0.5) * w;
  const deep = Math.max(1, ...r.steps.flatMap((s) => r.ports.map((p) => s.hosts.filter((h) => h.port === p).length)));
  const color = step.action === 'flood' ? c.warning : c.accent;
  return (
    <Svg width={width} height={112 + deep * 38}>
      <Rect x={4} y={6} width={width - 8} height={46} rx={8} fill={c.textMuted} fillOpacity={0.12} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={width / 2} y={24} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        switch
      </SvgText>
      {r.ports.map((p) => {
        const isIn = p === step.inPort;
        const isOut = step.outPorts.includes(p);
        const here = step.hosts.filter((h) => h.port === p);
        return (
          <G key={p}>
            <SvgText x={x(p)} y={45} fontSize={12} textAnchor="middle" fill={c.text}>
              {String(p)}
            </SvgText>
            <Line x1={x(p)} y1={52} x2={x(p)} y2={here.length ? 98 + (here.length - 1) * 38 : 66} stroke={isIn ? c.secondary : isOut ? color : c.textMuted} strokeWidth={isIn || isOut ? 4 : 1.5} />
            {isIn || isOut ? (
              <SvgText x={x(p) + 7} y={79} fontSize={16} fontWeight="700" fill={c.text}>
                {isIn ? '↑' : '↓'}
              </SvgText>
            ) : null}
            {here.map((h, i) => (
              <G key={h.name}>
                <Circle cx={x(p)} cy={108 + i * 38} r={15} fill={c.card} />
                <Circle cx={x(p)} cy={108 + i * 38} r={15} fill={h.name === step.from ? c.secondary : h.name === step.to ? c.accent : c.textMuted} fillOpacity={h.name === step.from || h.name === step.to ? 0.3 : 0.08} stroke={h.name === step.from ? c.secondary : h.name === step.to ? c.accent : c.textMuted} strokeWidth={h.name === step.from || h.name === step.to ? 3 : 1.5} />
                <SvgText x={x(p)} y={113 + i * 38} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {h.name}
                </SvgText>
              </G>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export default function MacSwitchLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseMac(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<MacResult>(() => solveMac(parseMac(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveMac(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const field = (key: keyof typeof e0, label: string) => <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} autoCapitalize="none" autoCorrect={false} testID={`ms-${key}`} />;

  return (
    <Screen title="Learning switch" subtitle="Nobody tells a switch where the computers are. It finds out by listening." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ms-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 2 }}>{field('hosts', 'Hosts and ports')}</View>
              <View style={{ flex: 1 }}>{field('age', 'Ageing (s)')}</View>
            </Row>
            {field('events', 'What happens')}
            <T variant="caption" tone="muted">
              {'A>B = frame from A to B, A>* = broadcast, t60 = wait 60 s, mB4 = plug B into port 4. Hosts on the same port share a hub.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ms-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ms-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Hosts and ports: ${step.hosts.map((h) => `${h.name} on ${h.port}`).join(', ')}.${step.inPort ? ` The frame comes in on port ${step.inPort} and leaves on ${step.outPorts.join(', ') || 'no port'}.` : ''}`}
            >
              <Network r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="↑" label="sender" />
              <LegendItem color={c.accent} mark="↓" label="forwarded" />
              <LegendItem color={c.warning} mark="↓" label="flooded" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Address table now</T>
            <MonoTable label="Address table of the switch" header={['host', 'port', 'seconds old']} rows={step.table.length ? step.table.map((t) => [t.host, String(t.port), String(step.time - t.at)]) : [['–', '–', '–']]} testID="ms-table" />
            <T variant="small" testID="ms-copies">
              {`In all, the switch sent ${r.copies} cop${r.copies === 1 ? 'y' : 'ies'}. A hub, which always repeats to every other port, would have sent ${r.hubCopies}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Learn from the sender, decide by the receiver.</T>
            <T variant="small">Known on another port: forward. Known on the same port: drop. Unknown or broadcast: flood.</T>
            <T variant="small">Flooding is safe but wasteful. After one answer from the receiver it stops.</T>
            <T variant="small">Entries get old and are forgotten (300 s is the usual setting), so a host that moved is found again.</T>
            <T variant="caption" tone="faint">
              Real tables hold 48-bit MAC addresses. With loops between switches a flooded frame would circle for ever; the Spanning Tree lab shows the cure. VLANs and full tables are not shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="macswitch" />
      </Stack>
    </Screen>
  );
}
