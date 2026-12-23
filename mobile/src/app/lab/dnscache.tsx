import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { dnsParts, parseDns, solveDns, type DnsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { ttlA: '300', ttlNs: '3600', ttlTld: '86400', rtt: '5 40 50 80', move: '' };
const EXAMPLES = [
  { label: 'A morning online', queries: '0 www.learn.com\n60 www.learn.com\n100 mail.learn.com\n200 www.play.com\n400 www.learn.com\n500 www.learn.in', ...BASE },
  { label: 'The site moves', queries: '0 www.learn.com\n200 www.learn.com\n290 www.learn.com\n310 www.learn.com', ...BASE, move: '150' },
  { label: 'Short TTL', queries: '0 www.learn.com\n60 www.learn.com\n120 www.learn.com\n180 www.learn.com', ...BASE, ttlA: '30' },
  { label: 'No cache at all', queries: '0 www.learn.com\n60 www.learn.com\n120 www.learn.com', ...BASE, ttlA: '0', ttlNs: '0', ttlTld: '0' },
];

const row = 50;

/** Computer and resolver on the left, the three levels of servers on the right, then the cache. */
function Servers({ r, step, width }: { r: DnsResult; step: number; width: number }) {
  const { c } = useTheme();
  const q = r.rows[step]!;
  const { tld, domain } = dnsParts(q.name);
  const w = Math.min(150, width * 0.42);
  const right = width - w - 2;
  const levels = [
    { id: 'root', name: 'Root servers' },
    { id: 'tld', name: `Servers of .${tld}` },
    { id: 'auth', name: domain.length > 18 ? 'Domain server' : domain },
  ] as const;
  const mid = 8 + row + 19;
  const lw = Math.min(96, width * 0.28);
  const y0 = 8 + 3 * row + 24;
  return (
    <Svg width={width} height={y0 + 14 + Math.max(1, q.cache.length) * 24}>
      <Rect x={2} y={mid - 30} width={lw} height={60} rx={8} fill={c.accent} fillOpacity={0.16} stroke={c.accent} strokeWidth={2} />
      <SvgText x={2 + lw / 2} y={mid - 4} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        Resolver
      </SvgText>
      <SvgText x={2 + lw / 2} y={mid + 14} fontSize={12} textAnchor="middle" fill={c.text}>
        {`${q.ms} ms`}
      </SvgText>
      {levels.map((l, i) => {
        const at = q.steps.findIndex((s) => s.server === l.id);
        const y = 8 + i * row;
        const on = at >= 0;
        return (
          <G key={l.id}>
            <Rect x={right} y={y} width={w} height={38} rx={8} fill={on ? c.secondary : c.card} fillOpacity={on ? 0.18 : 1} stroke={on ? c.secondary : c.textMuted} strokeWidth={on ? 2.5 : 1} />
            <SvgText x={right + w / 2} y={y + 24} fontSize={12} fontWeight={on ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {l.name}
            </SvgText>
            {on ? (
              <G>
                <Line x1={2 + lw + 4} y1={mid + (i - 1) * 14} x2={right - 10} y2={y + 19} stroke={c.secondary} strokeWidth={2.5} />
                <Polygon points={`${right - 2},${y + 19} ${right - 12},${y + 13} ${right - 12},${y + 25}`} fill={c.secondary} />
                <SvgText x={right - 22} y={y + 19 + (i === 0 ? -8 : i === 1 ? -7 : 20)} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {at + 1}
                </SvgText>
              </G>
            ) : null}
          </G>
        );
      })}
      <SvgText x={2} y={y0} fontSize={12} fontWeight="700" fill={c.text}>
        {q.cache.length ? 'Cache of the resolver now' : 'The cache of the resolver is empty'}
      </SvgText>
      {q.cache.length ? (
        <SvgText x={width - 4} y={y0} fontSize={12} textAnchor="end" fill={c.text}>
          seconds left
        </SvgText>
      ) : null}
      {q.cache.map((x, i) => {
        const y = y0 + 8 + i * 24;
        const colour = x.type === 'NS' ? c.secondary : x.key === q.name && q.stale ? c.danger : c.accent;
        return (
          <G key={i}>
            <Rect x={1} y={y} width={width - 2} height={21} rx={5} fill={colour} fillOpacity={0.12} stroke={colour} strokeWidth={x.key === q.name ? 2 : 1} />
            <SvgText x={8} y={y + 15} fontSize={12} fill={c.text}>
              {x.type === 'A' ? `${x.key} → ${x.text}` : x.text}
            </SvgText>
            <SvgText x={width - 10} y={y + 15} fontSize={12} textAnchor="end" fill={c.text}>
              {x.left}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function DnsLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseDns(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DnsResult>(() => solveDns(parseDns(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDns(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const now = r.rows[s.index]!;
  const field = (key: 'ttlA' | 'ttlNs' | 'ttlTld' | 'rtt' | 'move', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`dn-${key}`} />
    </View>
  );

  return (
    <Screen title="DNS lookups" subtitle="From a name to an address, and why the second visit is faster." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`dn-example-${i}`} />
              ))}
            </Row>
            <Input label="Lookups: time in seconds and name" value={f.queries} onChangeText={(queries) => setF({ ...f, queries })} multiline autoCorrect={false} autoCapitalize="none" testID="dn-queries" />
            <Row gap={space.sm}>
              {field('ttlA', 'TTL, address (s)')}
              {field('ttlNs', 'TTL, domain (s)')}
            </Row>
            <Row gap={space.sm}>
              {field('ttlTld', 'TTL, top level (s)')}
              {field('move', 'First site moves at (s)')}
            </Row>
            {field('rtt', 'Round trips (ms): resolver, root, top level, domain')}
            <T variant="caption" tone="faint">
              TTL is the time to live: how long an answer may be kept. Leave the move empty if the site keeps its address.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${now.name} at ${now.t} seconds. ${now.steps.length ? `The resolver asks ${now.steps.map((x) => x.who).join(', then ')}.` : 'The resolver answers from its cache.'} ${now.ms} milliseconds. Cache: ${now.cache.map((x) => `${x.type === 'A' ? x.key : x.text}, ${x.left} seconds left`).join('; ') || 'empty'}.`}
            >
              <Servers r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="1" label="server asked, in this order" />
              <LegendItem color={c.accent} mark="■" label="address in the cache" />
              {now.stale ? <LegendItem color={c.danger} mark="!" label="address out of date" /> : null}
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="dn-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'root → top level (.com) → domain → address\nkeep each answer for its TTL'}
            </T>
            <T variant="small">The computer asks one resolver, and the resolver does the walking. The root and the top level never know the address; they only say whom to ask next.</T>
            <T variant="small">Referrals are kept too. So a new name in a known domain needs just one question, and the root is asked very rarely.</T>
            <T variant="small">A long TTL saves time and traffic. A short TTL lets a site move quickly. Before a planned move, the owner lowers the TTL first.</T>
            <T variant="caption" tone="faint">
              One resolver with its own cache. Browsers and computers keep a cache as well. The domain is taken as the last two parts of a name, so names such as those under .co.in, which have one more level, are shortened. The addresses are made up, and every record is counted from the moment of the lookup.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dnscache" />
      </Stack>
    </Screen>
  );
}
