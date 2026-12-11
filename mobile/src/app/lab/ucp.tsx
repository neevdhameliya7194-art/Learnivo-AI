import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseUcp, showUcp, solveUcp, UCP_ENV, UCP_TECH, type UcpResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  simple: string;
  average: string;
  complex: string;
  useCases: string;
  tech: string;
  env: string;
  hours: string;
}
const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Every factor average', f: { simple: '2', average: '2', complex: '3', useCases: '3 5 8 2 6 10 4', tech: '3 3 3 3 3 3 3 3 3 3 3 3 3', env: '3 3 3 3 3 3 3 3', hours: '20' } },
  { label: 'Online shop', f: { simple: '2', average: '1', complex: '4', useCases: '2 4 6 9 3 5 12 7 4 3', tech: '4 3 5 2 1 3 4 1 3 2 5 2 1', env: '3 2 4 3 4 2 0 1', hours: '20' } },
  { label: 'Small library app', f: { simple: '1', average: '1', complex: '1', useCases: '2 3 3 4 5', tech: '0 2 3 1 1 3 4 0 2 0 1 0 0', env: '4 3 4 4 5 4 0 1', hours: '20' } },
  { label: 'Hard project, 28 h per point', f: { simple: '0', average: '2', complex: '5', useCases: '8 9 12 6 10 4 15 7', tech: '5 4 3 5 2 1 2 3 4 5 4 3 2', env: '1 1 2 2 2 1 4 4', hours: '28' } },
];

/** UAW and UUCW stacked as UUCP, then scaled by TCF and by ECF to give UCP. */
function Waterfall({ r, width }: { r: UcpResult; width: number }) {
  const { c } = useTheme();
  const rows = [
    { label: 'UUCP', parts: [{ v: r.uaw, color: c.secondary }, { v: r.uucw, color: c.accent }], total: r.uucp },
    { label: '× TCF', parts: [{ v: r.uucp * r.tcf, color: c.warning }], total: r.uucp * r.tcf },
    { label: '× ECF', parts: [{ v: r.ucp, color: c.accent }], total: r.ucp },
  ];
  const left = 52;
  const right = 60;
  const max = Math.max(...rows.map((x) => x.total)) * 1.05;
  const bx = (v: number) => (v / max) * Math.max(20, width - left - right);
  const rowH = 40;
  const height = rows.length * rowH + 24;
  return (
    <Svg width={width} height={height}>
      <G>
        {rows.map((row, i) => {
          const y = 8 + i * rowH;
          let x = left;
          return (
            <G key={row.label}>
              <SvgText x={0} y={y + 18} fontSize={11} fill={c.text} fontWeight="bold">
                {row.label}
              </SvgText>
              {row.parts.map((p, k) => {
                const w = bx(p.v);
                const el = <Rect key={k} x={x} y={y} width={Math.max(1, w)} height={26} fill={p.color} fillOpacity={0.3} stroke={p.color} strokeWidth={1.5} />;
                x += w;
                return el;
              })}
              <SvgText x={x + 6} y={y + 18} fontSize={11} fill={c.text}>
                {showUcp(row.total)}
              </SvgText>
            </G>
          );
        })}
        <Line x1={left + bx(r.uucp)} y1={4} x2={left + bx(r.uucp)} y2={height - 16} stroke={c.text} strokeOpacity={0.4} strokeDasharray="3 3" />
        <SvgText x={left} y={height - 4} fontSize={9} fill={c.text}>
          {`TCF ${showUcp(r.tcf)}, ECF ${showUcp(r.ecf)}; dashed line = UUCP`}
        </SvgText>
      </G>
    </Svg>
  );
}

function FactorTable({ title, factors, ratings, total, testID }: { title: string; factors: { id: string; name: string; weight: number }[]; ratings: number[]; total: number; testID: string }) {
  return (
    <Stack gap={2}>
      <T variant="smallStrong">{title}</T>
      {factors.map((f, i) => (
        <T key={f.id} variant="caption" testID={testID}>
          {`${f.id} ${f.name}: weight ${showUcp(f.weight)} × rating ${ratings[i]} = ${showUcp(f.weight * ratings[i]!)}`}
        </T>
      ))}
      <T variant="caption">{`Sum = ${showUcp(total)}`}</T>
    </Stack>
  );
}

export default function UcpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseUcp(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<UcpResult>(() => solveUcp(parseUcp(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveUcp(parsed.values));
  const r = last;
  const field = (key: keyof Fields, label: string, basis = 100, numeric = true) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: basis }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType={numeric ? 'number-pad' : 'default'} autoCorrect={false} testID={`uc-${key}`} />
    </View>
  );

  return (
    <Screen title="Use case points" subtitle="Estimate size and effort from use cases: actor and use case weights, technical and environmental factors, then UCP and person-hours." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`uc-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('simple', 'Simple actors (API)')}
              {field('average', 'Average actors (protocol)')}
              {field('complex', 'Complex actors (person, GUI)')}
            </Row>
            {field('useCases', 'Transactions in each use case', 240, false)}
            {field('tech', 'Technical ratings T1 to T13 (0 to 5)', 240, false)}
            {field('env', 'Environmental ratings E1 to E8 (0 to 5)', 240, false)}
            {field('hours', 'Person-hours per use case point', 140, false)}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="uc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Ratings: 0 means no influence, 3 average, 5 strong. Karner suggested 20 person-hours per point; 28 is often used when the environment is poor.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="uc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="uc-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">From unadjusted points to UCP</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`UUCP ${r.uucp} (UAW ${r.uaw} plus UUCW ${r.uucw}), times TCF ${showUcp(r.tcf)} gives ${showUcp(r.uucp * r.tcf)}, times ECF ${showUcp(r.ecf)} gives ${showUcp(r.ucp)} use case points.`}
            >
              <Waterfall r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Actor weight UAW" />
              <LegendItem color={c.accent} mark="■" label="Use case weight UUCW; final UCP" />
              <LegendItem color={c.warning} mark="■" label="After the technical factor" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <FactorTable title="Technical factors" factors={UCP_TECH} ratings={r.input.tech} total={r.tFactor} testID="uc-tech-row" />
            <FactorTable title="Environmental factors" factors={UCP_ENV} ratings={r.input.env} total={r.eFactor} testID="uc-env-row" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Actors: simple (another system through an API) 1, average (a protocol or text interface) 2, complex (a person using a GUI) 3. Use cases: up to 3 transactions 5, 4 to 7 10, more than 7 15.'}</T>
            <T variant="small">{'TCF = 0.6 + 0.01 × Σ(weight × rating) over 13 technical factors, so 0.6 to 1.3. ECF = 1.4 − 0.03 × Σ(weight × rating) over 8 environmental factors; part-time staff and a difficult language have negative weights, so they raise ECF.'}</T>
            <T variant="small">{'UCP = (UAW + UUCW) × TCF × ECF; effort = UCP × hours per point. Like function points, it can be estimated from requirements, before any code exists.'}</T>
            <T variant="caption" tone="faint">
              {'Karner’s original weights and thresholds. Counting transactions is a judgement call, and the hours per point should be calibrated on past projects; this is an estimate, not a promise. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ucp" />
      </Stack>
    </Screen>
  );
}
