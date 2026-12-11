import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { FF_INPUTS, FF_KINDS, parseFfconv, solveFfconv, type FfconvEquation, type FfconvResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'D from JK', source: 'JK', target: 'D' },
  { label: 'JK from SR', source: 'SR', target: 'JK' },
  { label: 'T from D', source: 'D', target: 'T' },
];

/** Target inputs and Q go into the logic, the logic drives the flip-flop you have, Q feeds back. */
function Block({ r, width }: { r: FfconvResult; width: number }) {
  const { c } = useTheme();
  const tIn = FF_INPUTS[r.input.target];
  const sIn = FF_INPUTS[r.input.source];
  const h = 190;
  const logicX = 70;
  const logicW = Math.max(90, width * 0.32);
  const ffX = logicX + logicW + 50;
  const ffW = Math.min(90, width - ffX - 40);
  const inY = (i: number, k: number) => 40 + ((i + 1) * 90) / (k + 1);
  const qY = 70;
  return (
    <Svg width={width} height={h}>
      <G>
        <Rect x={logicX} y={30} width={logicW} height={110} rx={8} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeWidth={1.5} />
        <SvgText x={logicX + logicW / 2} y={24} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          Logic
        </SvgText>
        {r.equations.map((e, i) => (
          <SvgText key={e.input} x={logicX + logicW / 2} y={inY(i, sIn.length) + 4} fontSize={10} textAnchor="middle" fill={c.text}>
            {`${e.input} = ${e.sop}`}
          </SvgText>
        ))}
        {tIn.map((name, i) => (
          <G key={name}>
            <Line x1={14} y1={inY(i, tIn.length)} x2={logicX} y2={inY(i, tIn.length)} stroke={c.text} strokeWidth={1.5} />
            <SvgText x={10} y={inY(i, tIn.length) - 5} fontSize={11} fontWeight="700" fill={c.text}>
              {name}
            </SvgText>
          </G>
        ))}
        <Rect x={ffX} y={30} width={ffW} height={110} rx={8} fill={c.accent} fillOpacity={0.14} stroke={c.accent} strokeWidth={1.5} />
        <SvgText x={ffX + ffW / 2} y={24} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`${r.input.source} flip-flop`}
        </SvgText>
        {sIn.map((name, i) => (
          <G key={name}>
            <Line x1={logicX + logicW} y1={inY(i, sIn.length)} x2={ffX} y2={inY(i, sIn.length)} stroke={c.text} strokeWidth={1.5} />
            <SvgText x={ffX + 6} y={inY(i, sIn.length) + 4} fontSize={11} fill={c.text}>
              {name}
            </SvgText>
          </G>
        ))}
        <Polygon points={`${ffX},${126} ${ffX + 8},${132} ${ffX},${138}`} fill="none" stroke={c.text} strokeWidth={1} />
        <Line x1={ffX - 20} y1={132} x2={ffX} y2={132} stroke={c.text} strokeWidth={1.5} />
        <SvgText x={ffX - 22} y={136} fontSize={10} textAnchor="end" fill={c.text}>
          clock
        </SvgText>
        <Line x1={ffX + ffW} y1={qY} x2={width - 8} y2={qY} stroke={c.text} strokeWidth={1.5} />
        <SvgText x={width - 10} y={qY - 5} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
          Q
        </SvgText>
        <Line x1={ffX + ffW + 14} y1={qY} x2={ffX + ffW + 14} y2={170} stroke={c.danger} strokeWidth={1.5} />
        <Line x1={ffX + ffW + 14} y1={170} x2={logicX + logicW / 2} y2={170} stroke={c.danger} strokeWidth={1.5} />
        <Line x1={logicX + logicW / 2} y1={170} x2={logicX + logicW / 2} y2={140} stroke={c.danger} strokeWidth={1.5} />
        <SvgText x={logicX + logicW / 2 + 6} y={160} fontSize={10} fill={c.text}>
          Q fed back
        </SvgText>
      </G>
    </Svg>
  );
}

/** A K-map of one source input: target inputs and Q, covered cells tinted. */
function KMap({ r, eq }: { r: FfconvResult; eq: FfconvEquation }) {
  const { c } = useTheme();
  const three = r.vars.length === 3;
  const cols = three ? [0, 1, 3, 2] : [0, 1];
  const colLabel = three ? ['00', '01', '11', '10'] : ['0', '1'];
  const cell = (row: number, col: number) => (three ? (row << 2) | col : (row << 1) | col);
  const value = (i: number) => (eq.dontCares.includes(i) ? 'X' : r.rows[i]!.source[FF_INPUTS[r.input.source].indexOf(eq.input)] === '1' ? '1' : '0');
  const size = 34;
  const left = 34;
  const top = 34;
  const w = left + cols.length * size + 4;
  const h = top + 2 * size + 4;
  return (
    <Stack gap={4}>
      <T variant="smallStrong">{`${eq.input} = ${eq.sop}`}</T>
      <Svg width={w} height={h}>
        <G>
          <SvgText x={2} y={12} fontSize={10} fill={c.text}>
            {`${r.vars[0]} \\ ${r.vars.slice(1).join('')}`}
          </SvgText>
          {colLabel.map((l, j) => (
            <SvgText key={l} x={left + j * size + size / 2} y={top - 6} fontSize={10} textAnchor="middle" fill={c.text}>
              {l}
            </SvgText>
          ))}
          {[0, 1].map((row) => (
            <G key={row}>
              <SvgText x={left - 10} y={top + row * size + size / 2 + 4} fontSize={10} textAnchor="middle" fill={c.text}>
                {String(row)}
              </SvgText>
              {cols.map((col, j) => {
                const i = cell(row, col);
                const on = eq.ones.includes(i);
                return (
                  <G key={col}>
                    <Rect x={left + j * size} y={top + row * size} width={size} height={size} fill={on ? c.accent : c.card} fillOpacity={on ? 0.22 : 1} stroke={c.border} strokeWidth={1} />
                    <SvgText x={left + j * size + size / 2} y={top + row * size + size / 2 + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {value(i)}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          ))}
        </G>
      </Svg>
    </Stack>
  );
}

function Cell({ text, strong, testID }: { text: string; strong?: boolean; testID?: string }) {
  return (
    <View style={{ width: 46, paddingVertical: 4 }}>
      <T variant={strong ? 'smallStrong' : 'small'} testID={testID}>
        {text}
      </T>
    </View>
  );
}

export default function FfconvLab() {
  const { c } = useTheme();
  const [source, setSource] = useState(EXAMPLES[0]!.source);
  const [target, setTarget] = useState(EXAMPLES[0]!.target);
  const [width, setWidth] = useState(320);
  const parsed = parseFfconv(source, target);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FfconvResult>(() => solveFfconv(parseFfconv('JK', 'D').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFfconv(parsed.values));
  const r = last;
  const tIn = FF_INPUTS[r.input.target];
  const sIn = FF_INPUTS[r.input.source];

  return (
    <Screen title="Flip-flop conversion" subtitle="Build an SR, JK, D or T flip-flop from another kind: the conversion table, K-maps, the logic and a check that it works." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={source === e.source && target === e.target}
                  onPress={() => {
                    setSource(e.source);
                    setTarget(e.target);
                  }}
                  testID={`ff-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Flip-flop you have</T>
            <Row wrap gap={space.xs}>
              {FF_KINDS.map((k) => (
                <Chip key={k} label={k} selected={source === k} onPress={() => setSource(k)} testID={`ff-src-${k}`} />
              ))}
            </Row>
            <T variant="smallStrong">Flip-flop to build</T>
            <Row wrap gap={space.xs}>
              {FF_KINDS.map((k) => (
                <Chip key={k} label={k} selected={target === k} onPress={() => setTarget(k)} testID={`ff-tgt-${k}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ff-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ff-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ff-check">
              {r.works
                ? `Check: the finished circuit gives the right next state on all ${r.rows.filter((x) => x.next !== null).length} allowed rows.`
                : 'Check: the finished circuit does not match the table.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Conversion table</T>
            <T variant="caption" tone="muted">
              {`Q+ comes from the ${r.input.target} characteristic table; the ${sIn.join(' and ')} column${sIn.length > 1 ? 's come' : ' comes'} from the ${r.input.source} excitation table for Q → Q+.`}
            </T>
            <View style={{ borderRadius: radius.sm, overflow: 'hidden' }}>
              <Row gap={0} style={{ backgroundColor: c.cardAlt }}>
                {[...tIn, 'Q', 'Q+', ...sIn, 'Built'].map((h) => (
                  <Cell key={h} text={h} strong />
                ))}
              </Row>
              {r.rows.map((row) => (
                <Row key={row.index} gap={0} testID="ff-row">
                  {row.inputs.map((v, i) => (
                    <Cell key={`i${i}`} text={String(v)} />
                  ))}
                  <Cell text={String(row.q)} />
                  <Cell text={row.next === null ? '—' : String(row.next)} strong />
                  {row.source.map((v, i) => (
                    <Cell key={`s${i}`} text={v} strong />
                  ))}
                  <Cell text={row.built === null ? 'not allowed' : row.built === row.next ? `${row.built} ✓` : `${row.built} ✗`} />
                </Row>
              ))}
            </View>
            {r.rows.some((x) => x.next === null) ? (
              <T variant="caption" tone="faint">
                S = R = 1 is not allowed for an SR flip-flop, so those rows are don’t-cares (X).
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">K-maps</T>
            <Row wrap gap={space.lg}>
              {r.equations.map((e) => (
                <KMap key={e.input} r={r} eq={e} />
              ))}
            </Row>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Cells the simplified expression makes 1" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circuit</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The ${tIn.join(' and ')} input${tIn.length > 1 ? 's' : ''} and the fed-back Q go into logic giving ${r.equations.map((e) => `${e.input} = ${e.sop}`).join(' and ')}, which drives the ${r.input.source} flip-flop.`}
            >
              <Block r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Added logic" />
              <LegendItem color={c.accent} mark="■" label="Flip-flop you have" />
              <LegendItem color={c.danger} mark="—" label="Q fed back" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Method: list every target input and Q, write Q+ from the target’s characteristic table, then the inputs the flip-flop you have needs for Q → Q+ from its excitation table. Simplify each on a K-map, using X as don’t-care.'}</T>
            <T variant="small">{"Excitation tables: JK 0→0 = 0X, 0→1 = 1X, 1→0 = X1, 1→1 = X0. SR 0→0 = 0X, 0→1 = 10, 1→0 = 01, 1→1 = X0. D = Q+. T = Q ⊕ Q+."}</T>
            <T variant="small">{"Classic results: D from JK is J = D, K = D'; T from JK is J = K = T; T from D is D = T ⊕ Q; JK from D is D = JQ' + K'Q."}</T>
            <T variant="caption" tone="faint">
              {'Edge-triggered flip-flops with one clock; preset, clear and timing (setup and hold) are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ffconv" />
      </Stack>
    </Screen>
  );
}
