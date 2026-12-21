import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSemijoin, solveSemijoin, type SemijoinResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Semijoin wins', r: '1 2 3 4 5 6 7 8 9 10', s: '2 4 4 6 11 13', wR: '100', wS: '50', wA: '4' },
  { label: 'Every R tuple matches', r: '1 2 3', s: '1 2 3 1 2 3', wR: '20', wS: '200', wA: '10' },
  { label: 'Employees and 2 departments', r: '1 1 2 2 2 3 4 4 5 5 5 5', s: '1 4', wR: '100', wS: '40', wA: '4' },
];

/** The join values of R and S as cells: R tuples that survive the semijoin and the values π_A(S) carries across. */
function Sites({ r, width }: { r: SemijoinResult; width: number }) {
  const { c } = useTheme();
  const cell = 26;
  const gap = 3;
  const labelW = 70;
  const perRow = Math.max(4, Math.min(12, Math.floor((width - labelW - 4) / (cell + gap))));
  const rowsOf = (n: number) => Math.max(1, Math.ceil(n / perRow));
  const groups = [
    { label: 'R (site 1)', values: r.input.r, hit: r.kept },
    { label: 'π_A(S)', values: r.projection, hit: r.projection.map(() => true) },
    { label: 'S (site 2)', values: r.input.s, hit: r.input.s.map(() => false) },
  ];
  let y = 4;
  const placed = groups.map((g) => {
    const top = y;
    y += rowsOf(g.values.length) * (cell + gap) + 10;
    return { ...g, top };
  });
  const natural = labelW + perRow * (cell + gap);
  const h = y;
  return (
    <Svg width={Math.min(width, natural)} height={h} viewBox={`0 0 ${natural} ${h}`}>
      <G>
        {placed.map((g, k) => (
          <G key={g.label}>
            <SvgText x={0} y={g.top + 17} fontSize={11} fill={c.text} fontWeight="700">
              {g.label}
            </SvgText>
            {g.values.map((v, i) => {
              const x = labelW + (i % perRow) * (cell + gap);
              const yy = g.top + Math.floor(i / perRow) * (cell + gap);
              const color = k === 1 ? c.secondary : c.accent;
              return (
                <G key={`${g.label}${i}`}>
                  <Rect x={x} y={yy} width={cell} height={cell} rx={4} fill={g.hit[i] ? color : 'none'} fillOpacity={g.hit[i] ? 0.25 : 1} stroke={g.hit[i] ? color : c.textMuted} strokeWidth={1} strokeDasharray={k === 0 && !g.hit[i] ? '3 2' : undefined} />
                  <SvgText x={x + cell / 2} y={yy + 17} fontSize={10} fill={c.text} textAnchor="middle">
                    {v.length > 3 ? `${v.slice(0, 3)}…` : v}
                  </SvgText>
                </G>
              );
            })}
            {k < placed.length - 1 ? <Line x1={0} y1={placed[k + 1]!.top - 5} x2={natural} y2={placed[k + 1]!.top - 5} stroke={c.textMuted} strokeWidth={0.5} /> : null}
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** Bytes sent by each strategy as horizontal bars, split into its transfers. */
function Costs({ r, width }: { r: SemijoinResult; width: number }) {
  const { c } = useTheme();
  const labelW = 92;
  const barH = 22;
  const natural = Math.max(260, Math.min(width, 520));
  const max = Math.max(1, ...r.costs.map((x) => x.total));
  const span = natural - labelW - 56;
  const short = { semijoin: 'Semijoin', shipR: 'Ship R', shipS: 'Ship S + result' } as const;
  const h = r.costs.length * (barH + 12) + 4;
  return (
    <Svg width={natural} height={h} viewBox={`0 0 ${natural} ${h}`}>
      <G>
        {r.costs.map((cost, k) => {
          const y = 4 + k * (barH + 12);
          let x = labelW;
          return (
            <G key={cost.strategy}>
              <SvgText x={0} y={y + 15} fontSize={11} fill={c.text} fontWeight={cost.strategy === r.best ? '700' : '400'}>
                {short[cost.strategy]}
              </SvgText>
              {cost.transfers.map((t, i) => {
                const w = (t.bytes / max) * span;
                const rect = <Rect key={t.what} x={x} y={y} width={Math.max(w, t.bytes ? 1 : 0)} height={barH} fill={i === 0 ? c.accent : c.secondary} fillOpacity={0.3} stroke={i === 0 ? c.accent : c.secondary} strokeWidth={1} />;
                x += w;
                return rect;
              })}
              <SvgText x={x + 4} y={y + 15} fontSize={11} fill={c.text}>
                {cost.total}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function SemijoinLab() {
  const { c } = useTheme();
  const first = EXAMPLES[0]!;
  const [rText, setR] = useState(first.r);
  const [sText, setS] = useState(first.s);
  const [wR, setWR] = useState(first.wR);
  const [wS, setWS] = useState(first.wS);
  const [wA, setWA] = useState(first.wA);
  const [width, setWidth] = useState(320);
  const parsed = parseSemijoin(rText, sText, wR, wS, wA);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SemijoinResult>(() => solveSemijoin(parseSemijoin(first.r, first.s, first.wR, first.wS, first.wA).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSemijoin(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setR(e.r);
    setS(e.s);
    setWR(e.wR);
    setWS(e.wS);
    setWA(e.wA);
  };

  return (
    <Screen title="Semijoin in distributed queries" subtitle="R is at site 1 and S at site 2. Count the bytes each plan sends to get R ⋈ S at site 2, and see when a semijoin pays off." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={rText === e.r && sText === e.s && wR === e.wR && wS === e.wS && wA === e.wA} onPress={() => load(e)} testID={`sj-example-${i}`} />
              ))}
            </Row>
            <Input label="Join values of R's tuples (site 1)" value={rText} onChangeText={setR} autoCapitalize="none" testID="sj-r" />
            <Input label="Join values of S's tuples (site 2)" value={sText} onChangeText={setS} autoCapitalize="none" testID="sj-s" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, minWidth: 90 }}>
                <Input label="R tuple (bytes)" value={wR} onChangeText={setWR} keyboardType="number-pad" testID="sj-wr" />
              </View>
              <View style={{ flexGrow: 1, minWidth: 90 }}>
                <Input label="S tuple (bytes)" value={wS} onChangeText={setWS} keyboardType="number-pad" testID="sj-ws" />
              </View>
              <View style={{ flexGrow: 1, minWidth: 90 }}>
                <Input label="Join attribute (bytes)" value={wA} onChangeText={setWA} keyboardType="number-pad" testID="sj-wa" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sj-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sj-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Which tuples move</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`R has ${r.input.r.length} tuples, ${r.reducedCount} of them match one of the ${r.projection.length} distinct join values of S.`}
            >
              <Sites r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="R tuple kept by R ⋉ S" />
              <LegendItem color={c.textMuted} mark="▢" label="R tuple dropped (dashed)" />
              <LegendItem color={c.secondary} mark="■" label="Join value sent to site 1" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Bytes sent by each plan</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={r.costs.map((x) => `${x.name}: ${x.total} bytes`).join('; ')}>
              <Costs r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="First transfer" />
              <LegendItem color={c.secondary} mark="■" label="Second transfer" />
            </Row>
            <Stack gap={space.xs} testID="sj-plans">
              {r.costs.map((cost) => (
                <T key={cost.strategy} variant="small">
                  {`${cost.name}: ${cost.transfers.map((t) => `${t.what} ${t.count} × ${t.each} = ${t.bytes}`).join(', then ')}. Total ${cost.total} bytes.`}
                </T>
              ))}
              <T variant="small">{`R ⋈ S has ${r.joinCount} tuples of ${r.joinWidth} bytes (the join attribute is stored once).`}</T>
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'R ⋉ S keeps the tuples of R that have a partner in S, with R’s columns only. Sending just the join column of S lets site 1 throw away the rest of R before anything big crosses the network.'}</T>
            <T variant="small">{'The semijoin pays off when few R tuples match (a selective join) and the join column is narrow. When almost every tuple matches, the extra trip for π_A(S) is wasted and shipping R whole is cheaper.'}</T>
            <T variant="small">{'Semijoins are not symmetric: R ⋉ S and S ⋉ R reduce different relations, and a distributed optimiser compares both directions.'}</T>
            <T variant="caption" tone="faint">
              {'Counts bytes sent only: fixed tuple widths, no message headers, local processing or response time, and the result is wanted at S’s site. Real optimisers (such as SDD-1) also estimate sizes from statistics instead of knowing every value.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="semijoin" />
      </Stack>
    </Screen>
  );
}
