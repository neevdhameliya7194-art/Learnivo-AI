import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { NAT_EXAMPLES, parseNat, showNatSocket, solveNat, type NatResult, type NatRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function Arrow({ x1, y1, x2, y2, color, dashed }: { x1: number; y1: number; x2: number; y2: number; color: string; dashed?: boolean }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = (d: number, s: number) => `${x2 - 9 * Math.cos(a) + s * 5 * Math.sin(a) * d},${y2 - 9 * Math.sin(a) - s * 5 * Math.cos(a) * d}`;
  return (
    <G>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={2.5} strokeDasharray={dashed ? '5 4' : undefined} />
      <Polygon points={`${x2},${y2} ${p(1, 1)} ${p(1, -1)}`} fill={color} />
    </G>
  );
}

/** Inside hosts on the left, the router in the middle and internet hosts on the right, with the current packet's path. */
function Network({ r, row, width }: { r: NatResult; row: NatRow; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 520);
  const inside = [...new Set(r.input.events.map((e) => (e.dir === 'out' ? e.src.ip : null)).filter((x): x is string => !!x))];
  const outside = [...new Set(r.input.events.map((e) => (e.dir === 'out' ? e.dst.ip : e.src.ip)))];
  const gap = 34;
  const h = Math.max(inside.length, outside.length, r.publicIps.length + 1, 2) * gap + 30;
  const nw = w * 0.31;
  const rw = w * 0.26;
  const yOf = (list: string[], ip: string) => {
    const k = Math.max(0, list.indexOf(ip));
    const top = (h - 20 - list.length * gap) / 2 + 20;
    return top + k * gap + gap / 2;
  };
  const rx = w / 2;
  const ry = (h + 20) / 2;
  const lx = nw + 2;
  const ox = w - nw - 2;
  const hostIp = row.dir === 'out' ? row.before.src.ip : row.after?.dst.ip ?? null;
  const remoteIp = row.dir === 'out' ? row.before.dst.ip : row.before.src.ip;
  const ok = row.action !== 'dropped';
  const node = (x: number, y: number, label: string, active: boolean, key: string) => (
    <G key={key}>
      <Rect x={x} y={y - 12} width={nw - 4} height={24} rx={5} fill={active ? c.accent : c.cardAlt} fillOpacity={active ? 0.2 : 1} stroke={active ? c.accent : c.border} strokeWidth={active ? 2 : 1} />
      <SvgText x={x + (nw - 4) / 2} y={y + 4} fontSize={10} fontWeight={active ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
  const routerTop = ry - ((r.publicIps.length + 1) * 15) / 2 - 6;
  const routerH = (r.publicIps.length + 1) * 15 + 12;
  return (
    <Svg width={w} height={h}>
      <SvgText x={nw / 2} y={12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Inside (private)
      </SvgText>
      <SvgText x={w - nw / 2} y={12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Internet
      </SvgText>
      {row.dir === 'out' ? (
        <G>
          <Arrow x1={lx} y1={yOf(inside, row.before.src.ip)} x2={rx - rw / 2} y2={ry} color={ok ? c.accent : c.danger} dashed={!ok} />
          {ok ? <Arrow x1={rx + rw / 2} y1={ry} x2={ox} y2={yOf(outside, remoteIp)} color={c.accent} /> : null}
        </G>
      ) : (
        <G>
          <Arrow x1={ox} y1={yOf(outside, remoteIp)} x2={rx + rw / 2} y2={ry} color={ok ? c.secondary : c.danger} dashed={!ok} />
          {ok && hostIp ? <Arrow x1={rx - rw / 2} y1={ry} x2={lx} y2={yOf(inside, hostIp)} color={c.secondary} /> : null}
        </G>
      )}
      {inside.map((ip) => node(2, yOf(inside, ip), ip, ip === hostIp, `i${ip}`))}
      {outside.map((ip) => node(w - nw - 2 + 4, yOf(outside, ip), ip, ip === remoteIp, `o${ip}`))}
      <Rect x={rx - rw / 2} y={routerTop} width={rw} height={routerH} rx={6} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeWidth={1.5} />
      <SvgText x={rx} y={routerTop + 16} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        NAT router
      </SvgText>
      {r.publicIps.map((ip, i) => (
        <SvgText key={ip} x={rx} y={routerTop + 31 + i * 15} fontSize={9} textAnchor="middle" fill={c.text}>
          {ip}
        </SvgText>
      ))}
    </Svg>
  );
}

type Form = { mode: string; publicIp: string; pool: string; startPort: string; events: string };
const fromExample = (i: number): Form => {
  const e = NAT_EXAMPLES[i]!;
  return { mode: e.mode, publicIp: e.publicIp, pool: e.pool, startPort: e.startPort, events: e.events };
};
const first = fromExample(0);
const solve = (f: Form) => {
  const p = parseNat(f.mode, f.publicIp, f.pool, f.startPort, f.events);
  return p.values ? { r: solveNat(p.values) } : { error: p.error };
};
const pkt = (x: { src: { ip: string; port: number }; dst: { ip: string; port: number } }) => `${showNatSocket(x.src)} → ${showNatSocket(x.dst)}`;

export default function NatLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NatResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const pat = r.input.mode === 'pat';

  return (
    <Screen title="NAT and port translation" subtitle="How many devices share one public address: follow each packet through the router, see the address (and port) it is given, and which replies get back in." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {NAT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(form) === JSON.stringify(fromExample(i))} onPress={() => setForm(fromExample(i))} testID={`nat-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="PAT (one address, many ports)" selected={form.mode === 'pat'} onPress={() => setForm((f) => ({ ...f, mode: 'pat' }))} testID="nat-pat" />
              <Chip label="Dynamic NAT (address pool)" selected={form.mode === 'pool'} onPress={() => setForm((f) => ({ ...f, mode: 'pool' }))} testID="nat-pool" />
            </Row>
            <Input label={form.mode === 'pool' ? 'First public address of the pool' : 'Public address'} value={form.publicIp} onChangeText={set('publicIp')} keyboardType="numbers-and-punctuation" autoCapitalize="none" autoCorrect={false} testID="nat-public" />
            {form.mode === 'pool' ? (
              <Input label="Addresses in the pool (1 to 8)" value={form.pool} onChangeText={set('pool')} keyboardType="number-pad" testID="nat-poolsize" />
            ) : (
              <Input label="First public port to hand out" value={form.startPort} onChangeText={set('startPort')} keyboardType="number-pad" testID="nat-start" />
            )}
            <Input label={'Packets in order, one per line: "out inside:port > server:port" or "in server:port > public:port"'} value={form.events} onChangeText={set('events')} multiline autoCapitalize="none" autoCorrect={false} testID="nat-events" />
            {now.error ? (
              <T variant="small" tone="danger" testID="nat-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nat-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Packet ${row.step}, ${row.dir === 'out' ? 'going out' : 'coming in'}: ${pkt(row.before)}${row.after ? `, rewritten to ${pkt(row.after)}` : ', dropped at the router'}.`}
            >
              <Network r={r} row={row} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="going out" />
              <LegendItem color={c.secondary} mark="←" label="reply coming in" />
              <LegendItem color={c.danger} mark="┅" label="dropped" />
            </Row>
            <T variant="small" testID="nat-before">{`Arrives: ${pkt(row.before)}`}</T>
            <T variant="smallStrong" testID="nat-after">
              {row.after ? `Leaves: ${pkt(row.after)}` : 'Dropped at the router.'}
            </T>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">NAT table at the end</T>
            {r.entries.length ? (
              <MonoTable
                label="NAT translation table"
                header={pat ? ['#', 'Inside', 'Public', 'Sent to'] : ['#', 'Inside host', 'Public address', 'Sent to']}
                rows={r.entries.map((e, i) => [String(i + 1), pat ? showNatSocket(e.inside) : e.inside.ip, pat ? showNatSocket(e.outside) : e.outside.ip, e.remotes.join(' ')])}
                testID="nat-table"
              />
            ) : (
              <T variant="small" tone="muted" testID="nat-table">
                The table is empty: no packet has gone out yet.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Private ranges (RFC 1918): 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16. They are not routed on the internet, so the router swaps them for its public address on the way out.'}</T>
            <T variant="small">{'PAT (NAPT, "NAT overload") tells hosts apart by port: up to about 64,000 connections share one address. Dynamic NAT gives each host a whole public address from a pool, so the pool limits how many hosts can be online at once.'}</T>
            <T variant="small">{'A reply gets in only because an entry exists. An unsolicited packet has no entry and is dropped, which is why a server behind NAT needs port forwarding (a static entry).'}</T>
            <T variant="caption" tone="faint">
              {'Entries never time out here, the checksum update is not shown, and replies must come from the exact address and port that was contacted (port-restricted filtering). Real routers differ in how they pick ports and filter.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nat" />
      </Stack>
    </Screen>
  );
}
