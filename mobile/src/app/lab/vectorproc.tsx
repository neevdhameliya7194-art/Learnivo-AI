import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { VECTOR_UNITS, parseVector, solveVector, type VectorResult, type VectorUnit } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const DAXPY = 'LV V1, Rx\nMULVS V2, V1, F0\nLV V3, Ry\nADDVV V4, V2, V3\nSV Ry, V4';
const EXAMPLES = [
  { label: 'DAXPY: Y = aX + Y', code: DAXPY, memPorts: 1, chaining: true },
  { label: 'No chaining', code: DAXPY, memPorts: 1, chaining: false },
  { label: 'Three memory units', code: DAXPY, memPorts: 3, chaining: true },
  { label: 'Sum and product', code: 'LV V1, Ra\nLV V2, Rb\nMULVV V3, V1, V2\nADDVV V4, V1, V2\nSV Rc, V3\nSV Rd, V4', memPorts: 1, chaining: true },
];

/** One strip on a time axis: a bar for each instruction, its start-up shown darker, convoys divided by lines. */
function Timeline({ r, width }: { r: VectorResult; width: number }) {
  const { c } = useTheme();
  const colour: Record<VectorUnit, string> = { mem: c.secondary, add: c.accent, mul: c.warning, div: c.danger };
  const n = Math.min(r.input.n, r.input.mvl);
  const begins = r.convoys.map((_, i) => r.convoys.slice(0, i).reduce((s, x) => s + x.startup + n, 0));
  const total = r.convoys.reduce((s, x) => s + x.startup + n, 0);
  const [left, right, row] = [4, width - 8, 36];
  const X = (t: number) => left + (t / total) * (right - left);
  const base = 8 + r.timing.length * row;
  return (
    <Svg width={width} height={base + 34}>
      {r.timing.map((x, i) => {
        const start = begins[x.convoy]! + x.offset;
        const up = VECTOR_UNITS[x.instr.unit].startup;
        const fill = colour[x.instr.unit];
        const late = X(start) > width * 0.55;
        return (
          <G key={i}>
            <SvgText x={late ? X(start + up + n) - 4 : X(start) + 4} y={18 + i * row} fontSize={11} fontWeight="700" textAnchor={late ? 'end' : 'start'} fill={c.text}>
              {x.instr.text}
            </SvgText>
            <Rect x={X(start)} y={22 + i * row} width={X(start + up + n) - X(start)} height={12} rx={2} fill={fill} fillOpacity={0.25} stroke={fill} strokeWidth={1} />
            <Rect x={X(start)} y={22 + i * row} width={X(start + up) - X(start)} height={12} rx={2} fill={fill} />
          </G>
        );
      })}
      {[...begins, total].map((t, i) => (
        <G key={i}>
          <Line x1={X(t)} y1={6} x2={X(t)} y2={base + 4} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 4" />
          <SvgText x={X(t)} y={base + 17} fontSize={11} textAnchor={i === 0 ? 'start' : i === begins.length ? 'end' : 'middle'} fill={c.text}>
            {String(t)}
          </SvgText>
        </G>
      ))}
      <SvgText x={(left + right) / 2} y={base + 31} fontSize={11} textAnchor="middle" fill={c.text}>
        cycles in one strip
      </SvgText>
    </Svg>
  );
}

export default function VectorLab() {
  const { c } = useTheme();
  const [code, setCode] = useState(DAXPY);
  const [n, setN] = useState('200');
  const [mvl, setMvl] = useState('64');
  const [overhead, setOverhead] = useState('15');
  const [memPorts, setMemPorts] = useState(1);
  const [chaining, setChaining] = useState(true);
  const [width, setWidth] = useState(320);
  const parsed = parseVector({ code, n, mvl, overhead, memPorts, chaining });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VectorResult>(() => solveVector(parseVector({ code: DAXPY, n: '200', mvl: '64', overhead: '15', memPorts: 1, chaining: true }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVector(parsed.values));
  const r = last;

  return (
    <Screen title="Vector processor: convoys and chimes" subtitle="One instruction works on a whole array. How long does the loop take?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={code === x.code && memPorts === x.memPorts && chaining === x.chaining}
                  onPress={() => {
                    setCode(x.code);
                    setMemPorts(x.memPorts);
                    setChaining(x.chaining);
                  }}
                  testID={`vp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Vector code, one instruction on each line" value={code} onChangeText={setCode} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="characters" testID="vp-code" />
            <Row wrap gap={space.sm}>
              {[
                { label: 'Elements n', value: n, set: setN, id: 'n' },
                { label: 'Register length', value: mvl, set: setMvl, id: 'mvl' },
                { label: 'Loop overhead', value: overhead, set: setOverhead, id: 'overhead' },
              ].map((x) => (
                <View key={x.id} style={{ flexGrow: 1, flexBasis: 100 }}>
                  <Input label={x.label} value={x.value} onChangeText={x.set} keyboardType="number-pad" testID={`vp-${x.id}`} />
                </View>
              ))}
            </Row>
            <T variant="smallStrong">Load/store units</T>
            <Row wrap gap={space.xs}>
              {[1, 2, 3].map((k) => (
                <Chip key={k} label={String(k)} selected={memPorts === k} onPress={() => setMemPorts(k)} testID={`vp-ports-${k}`} />
              ))}
              <Chip label={chaining ? 'Chaining on' : 'Chaining off'} selected={chaining} onPress={() => setChaining(!chaining)} testID="vp-chaining" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {`Start-up cycles: ${Object.values(VECTOR_UNITS).map((u) => `${u.name} ${u.startup}`).join(', ')}. There is one add, one multiply and one divide unit.`}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">{`The first strip, ${Math.min(r.input.n, r.input.mvl)} elements`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline of one strip. ${r.convoys.map((x, i) => `Convoy ${i + 1}: ${x.items.map((k) => r.timing[k]!.instr.text).join(', ')}`).join('; ')}.`}
            >
              <Timeline r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="▬" label="Load/store" />
              <LegendItem color={c.accent} mark="▬" label="Add" />
              <LegendItem color={c.warning} mark="▬" label="Multiply" />
              <LegendItem color={c.danger} mark="▬" label="Divide" />
              <LegendItem color={c.textMuted} mark="┊" label="New convoy" />
            </Row>
            <T variant="caption" tone="faint">
              The solid part of a bar is start-up. After it, one result comes out every cycle.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="vp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'T(n) = ⌈n/MVL⌉ (T_loop + T_start) + n · T_chime'}
            </T>
            <T variant="small">A convoy is a set of vector instructions that can run together. Two instructions that need the same unit cannot share a convoy. The time for one convoy to pass over a vector is a chime.</T>
            <T variant="small">Chaining passes each result on as soon as it appears, so an instruction need not wait for the whole vector it reads. Without it, every dependence starts a new convoy.</T>
            <T variant="small">An array longer than a register is cut into strips, and each strip pays the loop overhead and start-up again.</T>
            <T variant="caption" tone="faint">
              A model for exercises: convoys do not overlap, instructions stay in order, memory never stalls, and an instruction that writes a register still in use starts a new convoy. Scalar work inside the loop belongs to the loop overhead.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vectorproc" />
      </Stack>
    </Screen>
  );
}
