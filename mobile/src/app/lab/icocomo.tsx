import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { IC_DRIVERS, IC_MODES, IC_NOMINAL, IC_RATINGS, icMultiplier, parseICocomo, showIc, solveICocomo, type CocomoMode, type IcDriverId, type IcRating, type IcResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; kloc: string; mode: CocomoMode; changes: Partial<Record<IcDriverId, IcRating>> };
const EXAMPLES: Ex[] = [
  { label: 'Embedded controller, 10 KLOC', kloc: '10', mode: 'embedded', changes: { RELY: 'VH', CPLX: 'H', ACAP: 'H', TOOL: 'L' } },
  { label: 'All nominal, organic 32 KLOC', kloc: '32', mode: 'organic', changes: {} },
  { label: 'Strong team, 50 KLOC', kloc: '50', mode: 'semidetached', changes: { ACAP: 'VH', PCAP: 'VH', AEXP: 'H', MODP: 'H', TOOL: 'H' } },
];

/** Each multiplier as a bar from 1: right of the line raises effort, left lowers it (log scale). */
function Tornado({ r, width }: { r: IcResult; width: number }) {
  const { c } = useTheme();
  const rowH = 20;
  const label = 46;
  const mid = label + (width - label) / 2;
  const half = (width - label) / 2 - 6;
  const span = Math.log(1.7);
  const x = (m: number) => mid + (Math.log(m) / span) * half;
  const rows = [...IC_DRIVERS.map((d) => ({ id: d.id as string, m: icMultiplier(d.id, r.input.ratings[d.id])! })), { id: 'EAF', m: r.eaf }];
  return (
    <Svg width={width} height={rows.length * rowH + 8}>
      <Line x1={mid} y1={0} x2={mid} y2={rows.length * rowH + 4} stroke={c.textMuted} strokeWidth={1} />
      {rows.map((row, i) => {
        const y = i * rowH + 4;
        const m = Math.min(Math.max(row.m, 1 / 1.7), 1.7);
        const up = row.m > 1;
        const eaf = row.id === 'EAF';
        return (
          <G key={row.id}>
            <SvgText x={2} y={y + 13} fontSize={10} fontWeight={eaf ? '700' : '400'} fill={c.text}>
              {row.id}
            </SvgText>
            {row.m !== 1 ? <Rect x={Math.min(x(m), mid)} y={y + 3} width={Math.abs(x(m) - mid)} height={rowH - 6} rx={3} fill={up ? c.danger : c.accent} fillOpacity={eaf ? 0.6 : 0.3} stroke={up ? c.danger : c.accent} strokeWidth={1} /> : null}
            <SvgText x={up ? Math.min(x(m), width - 30) - 4 : Math.max(x(m), label + 30) + 4} y={y + 13} fontSize={10} textAnchor={up ? 'end' : 'start'} fill={c.text}>
              {row.m === 1 ? '' : showIc(row.m)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ICocomoLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kloc, setKloc] = useState(e0.kloc);
  const [mode, setMode] = useState<CocomoMode>(e0.mode);
  const [ratings, setRatings] = useState<Record<IcDriverId, IcRating>>({ ...IC_NOMINAL, ...e0.changes });
  const [width, setWidth] = useState(320);
  const parsed = parseICocomo(kloc, mode, ratings);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IcResult>(() => solveICocomo(parseICocomo(e0.kloc, e0.mode, { ...IC_NOMINAL, ...e0.changes }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveICocomo(parsed.values));
  const r = last;
  const isEx = (e: Ex) => kloc === e.kloc && mode === e.mode && JSON.stringify(ratings) === JSON.stringify({ ...IC_NOMINAL, ...e.changes });

  return (
    <Screen title="Intermediate COCOMO" subtitle="Effort and schedule from the size and 15 cost drivers: nominal effort times the effort adjustment factor." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={isEx(e)}
                  onPress={() => {
                    setKloc(e.kloc);
                    setMode(e.mode);
                    setRatings({ ...IC_NOMINAL, ...e.changes });
                  }}
                  testID={`ic-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Size in KLOC" value={kloc} onChangeText={setKloc} keyboardType="decimal-pad" testID="ic-kloc" />
            <Row wrap gap={space.xs}>
              {IC_MODES.map((m) => (
                <Chip key={m.id} label={`${m.name} (a = ${m.a}, b = ${m.b})`} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`ic-mode-${m.id}`} />
              ))}
            </Row>
            {IC_DRIVERS.map((d) => (
              <View key={d.id} style={{ gap: 4 }}>
                <T variant="smallStrong">{`${d.id} · ${d.name}`}</T>
                <Row wrap gap={space.xs}>
                  {IC_RATINGS.map((x, k) =>
                    d.m[k] === null ? null : (
                      <Chip key={x.id} label={`${x.id} ${d.m[k]}`} selected={ratings[d.id] === x.id} onPress={() => setRatings((o) => ({ ...o, [d.id]: x.id }))} testID={`ic-${d.id}-${x.id}`} />
                    ),
                  )}
                </Row>
              </View>
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ic-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ic-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ic-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each driver does to the effort</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Cost-driver multipliers: ${r.changed.length ? r.changed.map((d) => `${d.id} ${d.m}`).join(', ') : 'all nominal'}. EAF ${showIc(r.eaf)}.`}
            >
              <Tornado r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="■" label="Above 1: more effort" />
              <LegendItem color={c.accent} mark="■" label="Below 1: less effort" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Intermediate COCOMO: E = a·KLOC^b × EAF, where the EAF multiplies the 15 cost-driver values (all 1 at nominal). Capable, experienced people and good tools push the EAF below 1; high reliability, complexity and tight hardware push it above.'}</T>
            <T variant="small">{'Schedule: D = 2.5·E^d months with d = 0.38, 0.35 or 0.32, so doubling effort does not double the time.'}</T>
            <T variant="caption" tone="faint">
              {"Uses Boehm's 1981 intermediate COCOMO table and coefficients. It is a rough estimate calibrated on old projects; COCOMO II uses different drivers and scale factors, which this lab does not do."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="icocomo" />
      </Stack>
    </Screen>
  );
}
