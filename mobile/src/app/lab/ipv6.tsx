import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { IPV6_EXAMPLES, parseIpv6, solveIpv6, type Ipv6Result } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The 8 groups in two rows of four: the prefix bits tinted teal, the rest indigo, the :: run dashed. */
function GroupMap({ r, width }: { r: Ipv6Result; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 480);
  const gap = 6;
  const bw = (w - gap * 3) / 4;
  const bh = 58;
  const prefix = r.input.prefix;
  const h = 2 * bh + gap + 4;
  return (
    <Svg width={w} height={h}>
      {r.input.groups.map((g, i) => {
        const x = (i % 4) * (bw + gap);
        const y = Math.floor(i / 4) * (bh + gap) + 2;
        const netBits = prefix === null ? 0 : Math.max(0, Math.min(16, prefix - 16 * i));
        const inRun = r.zeroRun.length > 0 && i >= r.zeroRun.start && i < r.zeroRun.start + r.zeroRun.length;
        const netW = (bw * netBits) / 16;
        return (
          <G key={i}>
            {prefix !== null && netBits < 16 ? <Rect x={x + netW} y={y} width={bw - netW} height={bh} fill={c.secondary} fillOpacity={0.18} /> : null}
            {netBits > 0 ? <Rect x={x} y={y} width={netW} height={bh} fill={c.accent} fillOpacity={0.25} /> : null}
            <Rect x={x} y={y} width={bw} height={bh} rx={6} fill="none" stroke={inRun ? c.danger : c.border} strokeWidth={inRun ? 2 : 1} strokeDasharray={inRun ? '5 3' : undefined} />
            <SvgText x={x + bw / 2} y={y + 25} fontSize={15} fontWeight="bold" fontFamily="monospace" textAnchor="middle" fill={c.text}>
              {g.toString(16).padStart(4, '0')}
            </SvgText>
            <SvgText x={x + bw / 2} y={y + 45} fontSize={10} textAnchor="middle" fill={c.textMuted}>
              {`bits ${16 * i}–${16 * i + 15}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Label above value, so long addresses wrap instead of running off a phone screen. */
function Details({ rows, testID }: { rows: [string, string][]; testID: string }) {
  return (
    <View testID={testID} style={{ gap: space.xs }}>
      {rows.map(([k, v]) => (
        <View key={k}>
          <T variant="caption" tone="muted">
            {k}
          </T>
          <T variant="small" style={{ fontFamily: 'monospace' }}>
            {v}
          </T>
        </View>
      ))}
    </View>
  );
}

const solve = (address: string, mac: string) => {
  const p = parseIpv6(address, mac);
  return p.values ? { r: solveIpv6(p.values) } : { error: p.error };
};

export default function Ipv6Lab() {
  const { c } = useTheme();
  const [address, setAddress] = useState<string>(IPV6_EXAMPLES[0].address);
  const [mac, setMac] = useState<string>(IPV6_EXAMPLES[0].mac);
  const [width, setWidth] = useState(320);
  const now = solve(address, mac);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Ipv6Result>(() => solve(IPV6_EXAMPLES[0].address, IPV6_EXAMPLES[0].mac).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const n = r.network;

  return (
    <Screen title="IPv6 addresses" subtitle="Shorten and expand 128-bit addresses, name the address type, split off the network prefix, and build an EUI-64 interface ID from a MAC address." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {IPV6_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={address === e.address && mac === e.mac}
                  onPress={() => {
                    setAddress(e.address);
                    setMac(e.mac);
                  }}
                  testID={`v6-example-${i}`}
                />
              ))}
            </Row>
            <Input label="IPv6 address, with an optional /prefix length" value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="v6-address" />
            <Input label="MAC address for EUI-64 (optional)" value={mac} onChangeText={setMac} autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="v6-mac" />
            {now.error ? (
              <T variant="small" tone="danger" testID="v6-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="v6-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted" testID="v6-type-note">
              {r.typeNote}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The 8 groups</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Eight 16-bit groups: ${r.full}.${n ? ` The first ${n.prefix} bits are the network prefix.` : ''}${r.zeroRun.length ? ` Groups ${r.zeroRun.start + 1} to ${r.zeroRun.start + r.zeroRun.length} are the zero run written as ::.` : ''}`}
            >
              <GroupMap r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {n ? <LegendItem color={c.accent} mark="■" label={`network prefix (${n.prefix} bits)`} /> : null}
              {n ? <LegendItem color={c.secondary} mark="■" label={`interface part (${n.hostBits} bits)`} /> : null}
              {r.zeroRun.length ? <LegendItem color={c.danger} mark="┅" label="zero run written as ::" /> : null}
            </Row>
            <T variant="smallStrong">Shortening it, step by step</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`v6-step-${i}`}>
                {`${i + 1}. ${s}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Details</T>
            <Details
              rows={[
                ['Full form', r.full],
                ['Compressed', r.compressed],
                ...(n
                  ? ([
                      ['Network', n.network],
                      ['First address', n.first],
                      ['Last address', n.last],
                      ['Addresses', n.addresses],
                      ['/64 subnets', n.subnets64 ?? 'none: longer than /64'],
                    ] as [string, string][])
                  : []),
                ['Solicited-node multicast', r.solicited ?? 'only for unicast'],
              ]}
              testID="v6-table"
            />
          </Stack>
        </Card>

        {r.eui ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">EUI-64 from the MAC address</T>
              <T variant="small">{'Split the 48-bit MAC in half, put ff:fe in the middle, and flip bit 7 of the first byte (the universal/local bit).'}</T>
              <T variant="small" testID="v6-flip">
                {r.eui.flipped}
              </T>
              <Details
                rows={[
                  ['Interface ID', r.eui.interfaceId],
                  ['SLAAC address', r.eui.slaac ?? 'none (needs /64)'],
                  ['Link-local', r.eui.linkLocal],
                ]}
                testID="v6-eui"
              />
              <T variant="caption" tone="faint">
                {r.eui.note}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'128 bits = 8 groups of 16 bits, written in hex. Leading zeros in a group can go, and :: can replace one run of zero groups, only once per address.'}</T>
            <T variant="small">{'A typical global address is a /48 site prefix, a 16-bit subnet ID and a 64-bit interface ID, so a /48 holds 65,536 /64 subnets. There is no broadcast: multicast (ff00::/8) does that job.'}</T>
            <T variant="small">{'EUI-64 puts the MAC address inside the IPv6 address, which lets a device be tracked across networks; many systems now use random (privacy) interface IDs instead.'}</T>
            <T variant="caption" tone="faint">
              {'This lab knows the main address ranges, not every special-purpose block in the IANA registry. The compressed form follows RFC 5952, but IPv4-mapped addresses are shown in hex rather than with a dotted tail.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ipv6" />
      </Stack>
    </Screen>
  );
}
