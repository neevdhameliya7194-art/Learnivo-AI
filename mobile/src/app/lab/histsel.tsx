import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtHistSel, HISTSEL_OPS, histTest, parseHistSel, solveHistSel, type HistBucket, type HistSelOp, type HistSelResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { values: string; buckets: string; op: HistSelOp; c: string; d: string };

const SKEWED = '3 5 7 8 8 9 10 10 10 11 12 12 13 14 15 15 16 18 21 25 30 34 41 48 55 62 70 85 90 99';

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Skewed marks, A ≤ 15', f: { values: SKEWED, buckets: '5', op: '<=', c: '15', d: '' } },
  { label: 'Equality, A = 10', f: { values: SKEWED, buckets: '5', op: '=', c: '10', d: '' } },
  { label: 'A range in the tail', f: { values: SKEWED, buckets: '5', op: 'between', c: '30', d: '60' } },
  { label: 'Few buckets, A ≤ 15', f: { values: SKEWED, buckets: '3', op: '<=', c: '15', d: '' } },
];

const OP_LABEL: Record<HistSelOp, string> = { '=': '=', '<': '<', '<=': '≤', '>': '>', '>=': '≥', between: 'between' };
const f4 = fmtHistSel;

/** Bars whose area is the bucket count (height = rows per whole number), the predicate shaded, and the rows as ticks. */
function HistChart({ r, buckets, color, width }: { r: HistSelResult; buckets: HistBucket[]; color: string; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 170;
  const left = 14;
  const right = w - 14;
  const top = 18;
  const bottom = h - 40;
  const span = r.max - r.min + 1;
  const X = (v: number) => left + ((v - r.min) / span) * (right - left);
  const dens = buckets.map((b) => b.count / (b.hi - b.lo + 1));
  const maxD = Math.max(...dens) || 1;
  const Y = (d: number) => bottom - (d / maxD) * (bottom - top);
  const { op, c: k, d } = r.input;
  const lo = op === '=' || op === '>=' || op === 'between' ? k : op === '>' ? Math.floor(k) + 1 : r.min;
  const hi = op === '=' ? k + 1 : op === '<' ? Math.ceil(k) : op === '<=' ? Math.floor(k) + 1 : op === 'between' ? Math.floor(d) + 1 : r.max + 1;
  const a = Math.max(r.min, lo);
  const b = Math.min(r.max + 1, hi);
  return (
    <Svg width={w} height={h}>
      {b > a ? <Rect x={X(a)} y={top - 8} width={X(b) - X(a)} height={bottom - top + 8} fill={c.warning} fillOpacity={0.18} /> : null}
      {buckets.map((bk, i) => (
        <G key={`${bk.lo}-${bk.hi}-${i}`}>
          <Rect x={X(bk.lo)} y={Y(dens[i]!)} width={Math.max(1, X(bk.hi + 1) - X(bk.lo))} height={bottom - Y(dens[i]!)} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={1.2} />
          <SvgText x={(X(bk.lo) + X(bk.hi + 1)) / 2} y={Y(dens[i]!) - 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {String(bk.count)}
          </SvgText>
        </G>
      ))}
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      {r.input.values.map((v, i) => (
        <Line key={`t${i}`} x1={X(v + 0.5)} y1={bottom + 3} x2={X(v + 0.5)} y2={bottom + 11} stroke={histTest(op, k, d, v) ? c.danger : c.textMuted} strokeWidth={1.5} />
      ))}
      <SvgText x={left} y={bottom + 24} fontSize={9} fill={c.text}>
        {f4(r.min)}
      </SvgText>
      <SvgText x={right} y={bottom + 24} fontSize={9} textAnchor="end" fill={c.text}>
        {f4(r.max)}
      </SvgText>
      <SvgText x={(left + right) / 2} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        value of A (bar area = rows in the bucket)
      </SvgText>
    </Svg>
  );
}

function bucketRows(bs: HistBucket[]) {
  return bs.map((b) => [`${f4(b.lo)}–${f4(b.hi)}`, String(b.count), `${b.match}/${b.hi - b.lo + 1}`, f4(b.estimate)]);
}

export default function HistSelLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseHistSel(f.values, f.buckets, f.op, f.c, f.d);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HistSelResult>(() => solveHistSel(parseHistSel(e0.f.values, e0.f.buckets, e0.f.op, e0.f.c, e0.f.d).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHistSel(parsed.values));
  const r = last;

  return (
    <Screen title="Histogram estimates" subtitle="How a query optimiser estimates the rows a WHERE clause returns: equi-width and equi-depth histograms against the true count and the catalogue-only guess." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`hg-example-${k}`} />
              ))}
            </Row>
            <Input label="Values of column A (whole numbers)" value={f.values} onChangeText={(v) => setF({ ...f, values: v })} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 72 }} testID="hg-values" />
            <T variant="smallStrong">WHERE A …</T>
            <Row wrap gap={space.xs}>
              {HISTSEL_OPS.map((op) => (
                <Chip key={op} label={OP_LABEL[op]} selected={f.op === op} onPress={() => setF({ ...f, op })} testID={`hg-op-${op === '<' ? 'lt' : op === '<=' ? 'le' : op === '>' ? 'gt' : op === '>=' ? 'ge' : op === '=' ? 'eq' : 'between'}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label={f.op === 'between' ? 'From c' : 'Constant c'} value={f.c} onChangeText={(v) => setF({ ...f, c: v })} keyboardType="numbers-and-punctuation" testID="hg-c" />
              </View>
              {f.op === 'between' ? (
                <View style={{ flexBasis: 100, flexGrow: 1 }}>
                  <Input label="To d" value={f.d} onChangeText={(v) => setF({ ...f, d: v })} keyboardType="numbers-and-punctuation" testID="hg-d" />
                </View>
              ) : null}
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Buckets (2 to 10)" value={f.buckets} onChangeText={(v) => setF({ ...f, buckets: v })} keyboardType="number-pad" testID="hg-buckets" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Equi-width: ${r.input.buckets} equal ranges`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Equi-width histogram: ${r.equiWidth.map((b) => `${f4(b.lo)} to ${f4(b.hi)}, ${b.count} rows`).join('; ')}. Estimate ${f4(r.widthEstimate)} rows.`}
              style={{ alignItems: 'center' }}
            >
              <HistChart r={r} buckets={r.equiWidth} color={c.secondary} width={width} />
            </View>
            <MonoTable label="Equi-width buckets" header={['bucket', 'rows', 'match', 'adds']} rows={bucketRows(r.equiWidth)} testID="hg-width" />
            <T variant="h3">{`Equi-depth: ${r.input.buckets} equal counts`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Equi-depth histogram: ${r.equiDepth.map((b) => `${f4(b.lo)} to ${f4(b.hi)}, ${b.count} rows`).join('; ')}. Estimate ${f4(r.depthEstimate)} rows.`} style={{ alignItems: 'center' }}>
              <HistChart r={r} buckets={r.equiDepth} color={c.accent} width={width} />
            </View>
            <MonoTable label="Equi-depth buckets" header={['bucket', 'rows', 'match', 'adds']} rows={bucketRows(r.equiDepth)} testID="hg-depth" />
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="equi-width bucket" />
              <LegendItem color={c.accent} mark="■" label="equi-depth bucket" />
              <LegendItem color={c.warning} mark="■" label={`where ${r.predicate}`} />
              <LegendItem color={c.danger} mark="|" label="a row that matches" />
            </Row>
            <T variant="caption" tone="muted">“match” is how many whole numbers of the bucket satisfy the condition, out of all of them; the bucket adds that share of its rows.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Estimates against the truth</T>
            <MonoTable
              label="Estimates"
              header={['method', 'rows', 'error']}
              rows={[
                ['true count', String(r.trueCount), '—'],
                ['catalogue only', f4(r.catalogue), f4(r.catalogue - r.trueCount)],
                ['equi-width', f4(r.widthEstimate), f4(r.widthEstimate - r.trueCount)],
                ['equi-depth', f4(r.depthEstimate), f4(r.depthEstimate - r.trueCount)],
              ]}
              testID="hg-estimates"
            />
            <T variant="small" testID="hg-catalogue">{`Catalogue only (N = ${r.n}, V(A) = ${r.distinct}, min ${f4(r.min)}, max ${f4(r.max)}): ${r.catalogueHow} = ${f4(r.catalogue)} rows.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Without a histogram an optimiser assumes values are spread evenly: N/V(A) rows for A = c, and a share of min…max for a range. Skewed data breaks that badly.'}</T>
            <T variant="small">{'Equi-width buckets cover equal ranges, so dense regions get one coarse bucket and sparse tails waste the rest. Equi-depth buckets hold equal numbers of rows, so they are narrow where the data is dense and estimates there are sharper.'}</T>
            <T variant="small">{'Inside a bucket the rows are again assumed to be spread evenly, so a condition that cuts a bucket takes the matching share of its count.'}</T>
            <T variant="caption" tone="faint">{'Whole-number values only. In an equi-depth histogram a repeated value can sit in two neighbouring buckets, as here. Real systems also keep most-common-value lists, distinct counts per bucket and samples, which are not modelled.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="histsel" />
      </Stack>
    </Screen>
  );
}
