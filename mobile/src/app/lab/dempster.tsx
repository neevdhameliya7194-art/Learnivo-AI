import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { DEMPSTER_EXAMPLES, dsName, fmtMass, parseDempster, solveDempster, type DsResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { frame: string; one: string; two: string };

/** For each answer, three bars: source 1, source 2 and both together. */
function Bars({ r, width }: { r: DsResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const [L, barH, gap] = [78, 13, 5];
  const block = 3 * (barH + gap) + 14;
  const X = (v: number) => L + v * (w - L - 14);
  const H = r.single.length * block;
  return (
    <Svg width={w} height={H + 22}>
      <G>
        {[0, 0.5, 1].map((v) => (
          <G key={v}>
            <Line x1={X(v)} x2={X(v)} y1={2} y2={H} stroke={c.border} strokeWidth={1.2} />
            <SvgText x={X(v)} y={H + 15} fontSize={11} textAnchor="middle" fill={c.textMuted}>
              {String(v)}
            </SvgText>
          </G>
        ))}
        {r.single.map((s, i) => {
          const y = i * block + 6;
          const bars = [
            { name: '1', range: s.one, tone: c.textMuted },
            { name: '2', range: s.two, tone: c.textMuted },
            { name: 'both', range: [s.belief, s.plausibility] as [number, number], tone: c.accent },
          ];
          return (
            <G key={s.name}>
              <SvgText x={8} y={y + 1.5 * (barH + gap)} fontSize={17} fontWeight="700" fill={c.text}>
                {s.name}
              </SvgText>
              {bars.map((b, j) => {
                const top = y + j * (barH + gap);
                return (
                  <G key={b.name}>
                    <SvgText x={L - 8} y={top + 10.5} fontSize={11} textAnchor="end" fill={c.text}>
                      {b.name}
                    </SvgText>
                    <Rect x={X(0)} y={top} width={Math.max(0, X(b.range[1]) - X(0))} height={barH} rx={3} fill={b.tone} fillOpacity={0.18} stroke={b.tone} strokeWidth={1} />
                    <Rect x={X(0)} y={top} width={Math.max(0, X(b.range[0]) - X(0))} height={barH} rx={3} fill={b.tone} />
                    {b.range[1] < 1e-9 ? <Line x1={X(0)} x2={X(0)} y1={top} y2={top + barH} stroke={b.tone} strokeWidth={3} /> : null}
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ frame: e.frame, one: e.one, two: e.two });
const START = pickFields(DEMPSTER_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseDempster(f.frame, f.one, f.two);
  return v.values ? { r: solveDempster(v.values) } : { error: v.error };
};

export default function DempsterLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DsResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { frame, one, two } = r.input;
  const name = (set: number) => dsName(set, frame);
  const lead = r.masses[0]!;
  const parts = r.cells.filter((x) => x.set === lead.set);
  const kept = 1 - r.conflict;

  return (
    <Screen title="Dempster–Shafer evidence" subtitle="Combine two uncertain sources, when each may say “one of these” or simply “I don’t know”." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {DEMPSTER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`ds-example-${i}`} />
              ))}
            </Row>
            <Input label="Possible answers, one letter each (2 to 4)" value={f.frame} onChangeText={(t) => setF({ ...f, frame: t })} autoCapitalize="characters" autoCorrect={false} testID="ds-frame" />
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 140, flexGrow: 1 }}>
                <Input label="Source 1: set and mass" value={f.one} onChangeText={(t) => setF({ ...f, one: t })} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 88 }} testID="ds-one" />
              </View>
              <View style={{ flexBasis: 140, flexGrow: 1 }}>
                <Input label="Source 2: set and mass" value={f.two} onChangeText={(t) => setF({ ...f, two: t })} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 88 }} testID="ds-two" />
              </View>
            </Row>
            <T variant="small" tone="muted">
              {'FC 0.3 means: 0.3 of the belief says “F or C”. What is left over goes to Θ, all the answers together: “I don’t know”.'}
            </T>
            {now.error ? (
              <T variant="small" tone="danger" testID="ds-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ds-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Belief and plausibility</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={r.single.map((s) => `${s.name}: from ${fmtMass(s.belief)} to ${fmtMass(s.plausibility)}`).join('. ')} style={{ alignItems: 'center' }}>
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="belief: must be this answer" />
              <LegendItem color={c.textMuted} mark="□" label="up to plausibility: could be" />
            </Row>
            <MonoTable label="Belief and plausibility of each answer" header={['Answer', 'Belief', 'Plausibility']} rows={r.single.map((s) => [s.name, fmtMass(s.belief), fmtMass(s.plausibility)])} testID="ds-single" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Dempster’s rule</T>
            <T variant="small">1. Multiply every mass of source 1 by every mass of source 2. The product belongs to the answers both sets share.</T>
            <MonoTable
              label="Products of the masses"
              header={['', ...two.map((q) => `${name(q.set)} ${fmtMass(q.m)}`)]}
              rows={one.map((p, i) => [`${name(p.set)} ${fmtMass(p.m)}`, ...two.map((_, j) => r.cells.find((x) => x.row === i && x.col === j)!).map((x) => `${name(x.set)} ${fmtMass(x.m)}`)])}
              testID="ds-products"
            />
            <T variant="small" testID="ds-conflict">{r.conflict < 1e-12 ? '2. No pair of sets is without a common answer, so there is no conflict: K = 0.' : `2. Products with nothing in common (∅) are conflict: K = ${fmtMass(r.conflict)}.`}</T>
            <T variant="small" testID="ds-lead">{`3. Add up equal sets and divide by 1 − K = ${fmtMass(kept)}. For ${name(lead.set)}: ${parts.length > 1 ? `(${parts.map((x) => fmtMass(x.m)).join(' + ')})` : fmtMass(parts[0]!.m)} ÷ ${fmtMass(kept)} = ${fmtMass(lead.m)}.`}</T>
            <MonoTable label="Combined masses" header={['Set', 'Mass']} rows={r.masses.map((m) => [name(m.set), fmtMass(m.m)])} testID="ds-masses" />
            {r.conflict > 0.9 ? (
              <T variant="small" tone="danger" testID="ds-warning">
                The sources disagree on almost everything, so this result rests on the tiny part they share. Do not trust it without checking the sources.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Bel(S) = masses of sets inside S\nPl(S)  = masses of sets touching S\nPl(S)  = 1 − Bel(not S)'}
            </T>
            <T variant="small">{'Probability must split doubt between the answers. Here, doubt can stay on a set, so “I don’t know” is different from “equally likely”. The gap between belief and plausibility shows what is still unknown.'}</T>
            <T variant="small">{'When every mass is on a single answer, the rule gives the same result as Bayes’ rule with equal starting chances.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: two sources and at most four answers. The sources must be independent. With strong conflict the rule can give all the belief to an answer both sources thought unlikely, as Zadeh pointed out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dempster" />
      </Stack>
    </Screen>
  );
}
