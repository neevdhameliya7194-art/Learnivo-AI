import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ipBits, parseLpm, solveLpm, type LpmResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; routes: string; addrs: string }[] = [
  { label: 'ISP table with a default', routes: '200.23.16.0/20 R1; 200.23.18.0/23 R2; 0.0.0.0/0 ISP', addrs: '200.23.18.5 200.23.20.1 10.0.0.1' },
  { label: 'No default route', routes: '10.0.0.0/8 A; 172.16.0.0/12 B', addrs: '192.168.1.1 172.31.255.255' },
  { label: 'Four /24s → one /22', routes: '198.51.100.0/24 A; 198.51.101.0/24 A; 198.51.102.0/24 A; 198.51.103.0/24 A', addrs: '198.51.102.9 198.51.104.1' },
  { label: 'Nested routes', routes: '10.0.0.0/8 core; 10.20.0.0/16 east; 10.20.30.0/24 lab; 10.20.30.128/25 wifi; 0.0.0.0/0 web', addrs: '10.20.30.200 10.20.30.7 10.20.99.1 10.99.0.1' },
];

/** The destination's 32 bits, with one bar per route covering its prefix: matches, mismatches and the winner. */
function Bits({ r, pick, width }: { r: LpmResult; pick: number; width: number }) {
  const { c } = useTheme();
  const res = r.results[pick]!;
  const bits = ipBits(res.address);
  const left = 4;
  const cell = (width - left - 4) / 32;
  const bitH = 18;
  const rowH = 32;
  const top = 30;
  const h = top + bitH + rowH * r.input.routes.length + 8;
  return (
    <Svg width={width} height={h}>
      <SvgText x={left} y={12} fontSize={10} fontWeight="700" fill={c.text}>
        {`${res.addressText} in binary`}
      </SvgText>
      {[8, 16, 24].map((b) => (
        <Line key={b} x1={left + b * cell} y1={top - 8} x2={left + b * cell} y2={h - 4} stroke={c.text} strokeOpacity={0.35} strokeWidth={1} />
      ))}
      {[0, 8, 16, 24].map((b) => (
        <SvgText key={b} x={left + b * cell + 2} y={top - 2} fontSize={8} fill={c.text}>
          {`bit ${b}`}
        </SvgText>
      ))}
      <G>
        {bits.map((bit, i) => (
          <G key={i}>
            <Rect x={left + i * cell + 0.5} y={top} width={cell - 1} height={bitH - 2} fill={c.secondary} fillOpacity={bit ? 0.35 : 0.08} />
            <SvgText x={left + i * cell + cell / 2} y={top + 12} fontSize={cell >= 9 ? 9 : 7} textAnchor="middle" fill={c.text}>
              {String(bit)}
            </SvgText>
          </G>
        ))}
      </G>
      <G>
        {r.input.routes.map((route, k) => {
          const y = top + bitH + rowH * k;
          const diff = res.firstDiff[k]!;
          const match = diff === -1;
          const win = k === res.chosen;
          const colour = win ? c.warning : match ? c.accent : c.textFaint;
          return (
            <G key={route.text}>
              <SvgText x={left} y={y + 12} fontSize={9} fontWeight={win ? '700' : '400'} fill={c.text}>
                {`${route.text} → ${route.hop}${win ? '  (used)' : match ? '  (matches)' : `  (differs at bit ${diff})`}`}
              </SvgText>
              {route.len > 0 ? (
                <Rect x={left} y={y + 16} width={route.len * cell} height={10} rx={3} fill={colour} fillOpacity={win ? 0.4 : 0.2} stroke={colour} strokeWidth={win ? 2.5 : 1} />
              ) : (
                <Line x1={left + 1} y1={y + 15} x2={left + 1} y2={y + 27} stroke={colour} strokeWidth={3} />
              )}
              {!match ? (
                <SvgText x={left + diff * cell + cell / 2} y={y + 25} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.danger}>
                  ✗
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function LpmLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [routes, setRoutes] = useState(e0.routes);
  const [addrs, setAddrs] = useState(e0.addrs);
  const [pick, setPick] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseLpm(routes, addrs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LpmResult>(() => solveLpm(parseLpm(e0.routes, e0.addrs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveLpm(parsed.values));
    setPick(0);
  }
  const r = last;
  const sel = Math.min(pick, r.results.length - 1);
  const res = r.results[sel]!;

  return (
    <Screen title="Longest prefix match" subtitle="How a router forwards each destination: every matching route, the most specific one that wins, and route aggregation." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={routes === e.routes && addrs === e.addrs}
                  onPress={() => {
                    setRoutes(e.routes);
                    setAddrs(e.addrs);
                  }}
                  testID={`lpm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Forwarding table: prefix and next hop, separated by ;" value={routes} onChangeText={setRoutes} autoCapitalize="none" multiline testID="lpm-routes" />
            <Input label="Destination addresses" value={addrs} onChangeText={setAddrs} autoCapitalize="none" testID="lpm-addrs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lpm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lpm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.aggregate ? (
              <T variant="small" testID="lpm-aggregate">
                {r.aggregate.exact
                  ? `The ${r.input.routes.filter((x) => x.len > 0).length} non-default routes fill ${r.aggregate.text} exactly, so if they share a next hop one route can replace them all.`
                  : `The smallest block covering the non-default routes is ${r.aggregate.text}, but they fill only ${r.aggregate.covered} of its ${r.aggregate.size} addresses, so one route would also send traffic they do not cover.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Bit by bit</T>
            <Row wrap gap={space.xs}>
              {r.results.map((x, i) => (
                <Chip key={`${x.addressText}-${i}`} label={x.addressText} selected={i === sel} onPress={() => setPick(i)} testID={`lpm-addr-${i}`} />
              ))}
            </Row>
            <T variant="small" testID="lpm-note">
              {res.note}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The 32 bits of ${res.addressText} with one bar per route covering its prefix. ${res.note}`}
            >
              <Bits r={r} pick={sel} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▬" label="Prefix matches" />
              <LegendItem color={c.warning} mark="▬" label="Longest match (used)" />
              <LegendItem color={c.danger} mark="✗" label="First bit that differs" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A route a.b.c.d/n matches when the first n bits of the destination equal the first n bits of the route. Of all matching routes, the router uses the one with the longest prefix: the most specific.'}</T>
            <T variant="small">{'0.0.0.0/0 is the default route: zero bits to compare, so it matches everything and wins only when nothing else matches. Without it, an unmatched packet is dropped.'}</T>
            <T variant="small">{'Aggregation (supernetting): 2ᵏ contiguous, aligned blocks of the same size combine into one prefix k bits shorter, such as four /24s into a /22. A more specific route can still override part of the aggregate.'}</T>
            <T variant="caption" tone="faint">
              {'IPv4 only. Ties cannot happen because a table holds each prefix once. Real routers also weigh administrative distance and metrics when the same prefix is learned from several sources.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lpm" />
      </Stack>
    </Screen>
  );
}
