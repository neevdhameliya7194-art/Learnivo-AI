import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { SPLIT_SHOWN, parseCidr, splitEqual, subnetInfo, toIp, maskOf, vlsm, type Cidr, type SubnetRow } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

type Mode = 'one' | 'equal' | 'vlsm';
const MODES: { value: Mode; label: string }[] = [
  { value: 'one', label: 'One address' },
  { value: 'equal', label: 'Equal subnets' },
  { value: 'vlsm', label: 'VLSM (by hosts)' },
];
const START = '192.168.10.70/26';

/** "Hostel 100, Lab 25" or "100 50 25 10", one need per comma or line. */
function parseNeeds(text: string): { name?: string; hosts: number }[] | null {
  const parts = text.split(/[,\n;]+/).map((p) => p.trim()).filter(Boolean);
  const out: { name?: string; hosts: number }[] = [];
  for (const p of parts) {
    const m = /^(?:(.*?)[\s:=]+)?(\d{1,9})$/.exec(p);
    if (m) {
      out.push({ name: m[1]?.trim() || undefined, hosts: Number(m[2]) });
      continue;
    }
    // "100 50 25 10" with spaces only
    if (/^\d+(\s+\d+)+$/.test(p)) p.split(/\s+/).forEach((n) => out.push({ hosts: Number(n) }));
    else return null;
  }
  return out;
}

function Fact({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={{ minWidth: 140, flexGrow: 1 }}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="bodyStrong" testID={testID} selectable>
        {value}
      </T>
    </View>
  );
}

function SubnetCard({ r }: { r: SubnetRow }) {
  const { c } = useTheme();
  return (
    <View style={{ borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: space.sm, gap: 2 }} testID="sub-row">
      <T variant="bodyStrong" selectable>
        {r.name}: {r.network}/{r.prefix}
      </T>
      <T variant="small" tone="muted" selectable>
        Hosts {r.firstHost} to {r.lastHost} · broadcast {r.broadcast}
      </T>
      <T variant="caption" tone="muted">
        Mask {r.mask} · {r.usable.toLocaleString('en-US')} usable{r.needed === undefined ? '' : ` · ${r.needed} needed, ${r.usable - r.needed} spare`}
      </T>
    </View>
  );
}

export default function SubnetLab() {
  const [mode, setMode] = useState<Mode>('one');
  const [text, setText] = useState(START);
  const [count, setCount] = useState('4');
  const [needs, setNeeds] = useState('Hostel 100, Library 50, Lab 25, Office 10');
  const parsed = useMemo(() => parseCidr(text), [text]);
  // The last valid address stays on screen while a mistake is being corrected.
  const [cidr, setCidr] = useState<Cidr>(() => parseCidr(START).cidr!);
  if (parsed.cidr && (parsed.cidr.ip !== cidr.ip || parsed.cidr.prefix !== cidr.prefix)) setCidr(parsed.cidr);

  // The single-address example is too small to divide, so dividing starts from a /24.
  const pick = (m: Mode) => {
    if (m !== 'one' && text === START) setText('192.168.1.0/24');
    setMode(m);
  };

  const info = useMemo(() => subnetInfo(cidr), [cidr]);
  const base = `${toIp((cidr.ip & maskOf(cidr.prefix)) >>> 0)}/${cidr.prefix}`;
  const equal = useMemo(() => (mode === 'equal' ? splitEqual(cidr, /^\d+$/.test(count.trim()) ? Number(count) : NaN) : null), [mode, cidr, count]);
  const variable = useMemo(() => {
    if (mode !== 'vlsm') return null;
    const list = parseNeeds(needs);
    return list ? vlsm(cidr, list) : { error: 'Write each need as a number of hosts, with an optional name: Hostel 100, Lab 25.' };
  }, [mode, cidr, needs]);

  return (
    <Screen title="IP subnetting" subtitle="Network, broadcast and host range for any IPv4 address, equal subnets, and VLSM, with the working." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => pick(m.value)} testID={`sub-mode-${m.value}`} />
              ))}
            </Row>
            <Input label={mode === 'one' ? 'Address with prefix or mask' : 'Network to divide'} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} error={parsed.error} testID="sub-address" />
            {mode === 'equal' ? <Input label="How many subnets?" value={count} onChangeText={setCount} keyboardType="number-pad" error={equal?.error} testID="sub-count" /> : null}
            {mode === 'vlsm' ? <Input label="Hosts needed in each subnet (a name is optional)" value={needs} onChangeText={setNeeds} multiline autoCapitalize="none" error={variable?.error} testID="sub-needs" /> : null}
            <T variant="caption" tone="faint">
              Accepted: 192.168.10.70/26, or 192.168.10.70 255.255.255.192. Without a prefix the old class default is used.
            </T>
          </Stack>
        </Card>

        {mode === 'one' ? (
          <>
            <Card accent>
              <Stack gap={space.sm}>
                <Row wrap>
                  <T variant="h3" style={{ flex: 1 }} testID="sub-network">
                    Network {info.network}/{info.prefix}
                  </T>
                  <Badge label={`Class ${info.ipClass}`} tone="secondary" />
                </Row>
                <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
                  <Fact label="Subnet mask" value={info.mask} testID="sub-mask" />
                  <Fact label="Wildcard mask" value={info.wildcard} />
                  <Fact label="Broadcast" value={info.broadcast} testID="sub-broadcast" />
                  <Fact label="First host" value={info.firstHost} testID="sub-first" />
                  <Fact label="Last host" value={info.lastHost} testID="sub-last" />
                  <Fact label="Usable hosts" value={`${info.usable.toLocaleString('en-US')} of ${info.total.toLocaleString('en-US')}`} testID="sub-usable" />
                </Row>
                <T variant="small" tone="muted" testID="sub-role">
                  {info.address} is {info.role === 'host address' ? 'a host address' : `the ${info.role}`} in this subnet. {info.kind}.
                </T>
              </Stack>
            </Card>
            <Card>
              <Stack gap={space.xs}>
                <T variant="h3">Working</T>
                {info.steps.map((s, i) => (
                  <T key={i} variant="small" testID="sub-step">
                    {s}
                  </T>
                ))}
              </Stack>
            </Card>
            <Card>
              <Stack gap={space.xs}>
                <T variant="h3">In binary</T>
                <T variant="caption" tone="muted">
                  Address
                </T>
                <T variant="mono" testID="sub-binary">
                  {info.binary.address}
                </T>
                <T variant="caption" tone="muted">
                  Mask ({info.prefix} ones)
                </T>
                <T variant="mono">{info.binary.mask}</T>
                <T variant="caption" tone="muted">
                  Network (address AND mask)
                </T>
                <T variant="mono">{info.binary.network}</T>
              </Stack>
            </Card>
          </>
        ) : null}

        {mode === 'equal' && equal?.rows ? (
          <>
            <Card accent>
              <Stack gap={space.xs}>
                <T variant="h3" testID="sub-equal-summary">
                  {equal.made} subnets of /{equal.newPrefix} from {base}
                </T>
                {equal.steps!.map((s, i) => (
                  <T key={i} variant="small" testID="sub-step">
                    {s}
                  </T>
                ))}
              </Stack>
            </Card>
            <Card>
              <Stack gap={space.sm}>
                {equal.rows.map((r) => (
                  <SubnetCard key={r.network} r={r} />
                ))}
                {equal.made! > SPLIT_SHOWN ? (
                  <T variant="caption" tone="faint">
                    Showing the first {SPLIT_SHOWN} of {equal.made!.toLocaleString('en-US')} subnets. The rest continue in the same pattern.
                  </T>
                ) : null}
              </Stack>
            </Card>
          </>
        ) : null}

        {mode === 'vlsm' && variable && 'rows' in variable && variable.rows ? (
          <>
            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="sub-vlsm-summary">
                  {variable.rows.length} subnet{variable.rows.length === 1 ? '' : 's'} inside {base}
                </T>
                {variable.rows.map((r) => (
                  <SubnetCard key={r.network} r={r} />
                ))}
              </Stack>
            </Card>
            <Card>
              <Stack gap={space.xs}>
                <T variant="h3">Working</T>
                {variable.steps!.map((s, i) => (
                  <T key={i} variant="small" testID="sub-step">
                    {s}
                  </T>
                ))}
              </Stack>
            </Card>
          </>
        ) : null}
        <PractiseLink topics="subnet" />
      </Stack>
    </Screen>
  );
}
