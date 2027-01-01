import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseResNum, RESNUM_EXAMPLES, solveResNum, type ResNumChannel, type ResNumOp, type ResNumResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { moduli: string; a: string; b: string; op: ResNumOp };
const OPS: { op: ResNumOp; label: string }[] = [
  { op: '+', label: 'A + B' },
  { op: '−', label: 'A − B' },
  { op: '×', label: 'A × B' },
];

/** One channel as a clock with m hours; the hand points at the resulting remainder. */
function Dial({ ch, op }: { ch: ResNumChannel; op: ResNumOp }) {
  const { c } = useTheme();
  const at = (k: number, radius: number) => {
    const angle = (2 * Math.PI * k) / ch.m - Math.PI / 2;
    return [55 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)] as const;
  };
  const [hx, hy] = at(ch.rc, 26);
  return (
    <Svg width={110} height={128}>
      <G>
        <Circle cx={55} cy={50} r={40} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={1.6} />
        {Array.from({ length: ch.m }, (_, k) => {
          const [x1, y1] = at(k, 40);
          const [x2, y2] = at(k, 35);
          return <Line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.textMuted} strokeWidth={ch.m > 24 ? 0.8 : 1.4} />;
        })}
        <Line x1={55} y1={50} x2={hx} y2={hy} stroke={c.accent} strokeWidth={3} strokeLinecap="round" />
        <Circle cx={hx} cy={hy} r={4.5} fill={c.accent} />
        <SvgText x={55} y={107} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`mod ${ch.m}`}
        </SvgText>
        <SvgText x={55} y={123} fontSize={12} textAnchor="middle" fill={c.text}>
          {`${ch.ra} ${op} ${ch.rb} → ${ch.rc}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ moduli: e.moduli, a: e.a, b: e.b, op: e.op });
const START = pickFields(RESNUM_EXAMPLES[0]!);
const parse = (f: Fields) => parseResNum(f.moduli, f.a, f.b, f.op);

export default function ResNumLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const parsed = parse(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ResNumResult>(() => solveResNum(parse(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveResNum(parsed.values));
  const r = last;
  const { op } = r.input;
  const widest = Math.max(...r.channels.map((x) => x.bits));

  return (
    <Screen title="Residue number system" subtitle="Keep a number as its remainders. Each small channel then adds or multiplies alone, and no carry runs between them." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RESNUM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`rn-example-${i}`} />
              ))}
            </Row>
            <Input label="Moduli, no two with a common factor" value={f.moduli} onChangeText={(t) => setF({ ...f, moduli: t })} testID="rn-moduli" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="A" value={f.a} onChangeText={(t) => setF({ ...f, a: t })} keyboardType="number-pad" testID="rn-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="B" value={f.b} onChangeText={(t) => setF({ ...f, b: t })} keyboardType="number-pad" testID="rn-b" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {OPS.map((o, i) => (
                <Chip key={o.op} label={o.label} selected={f.op === o.op} onPress={() => setF({ ...f, op: o.op })} testID={`rn-op-${i}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rn-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One clock for each modulus</T>
            <View accessible accessibilityRole="image" accessibilityLabel={r.channels.map((x) => `Modulo ${x.m}: ${x.ra} ${op} ${x.rb} gives ${x.rc}.`).join(' ')} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
              {r.channels.map((x) => (
                <Dial key={x.m} ch={x} op={op} />
              ))}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="↑" label="remainder of the result" />
              <LegendItem color={c.secondary} mark="○" label="all remainders, 0 at the top" />
            </Row>
            <T variant="small" testID="rn-width">{`The widest channel handles ${widest} bits. One ordinary number up to ${r.range - 1} needs ${(r.range - 1).toString(2).length} bits, and its carry may run through all of them.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Reading the number back</T>
            <MonoTable
              label="Chinese remainder theorem"
              header={['m', 'rest', 'M÷m', 'inverse', 'product']}
              rows={r.channels.map((x) => [String(x.m), String(x.rc), String(x.part), String(x.inverse), String(x.term)])}
              testID="rn-table"
            />
            <T variant="small" testID="rn-sum">{`M = ${r.input.moduli.join(' × ')} = ${r.range}. The products add up to ${r.sum}, and ${r.sum} mod ${r.range} = ${r.back}.`}</T>
            <T variant="caption" tone="muted">
              {'The inverse is the number that turns M÷m into 1 modulo m.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Add, subtract and multiply each remainder on its own. If the true result lies from 0 to M − 1, the remainders name it and nothing else.'}</T>
            <T variant="small">{'Outside that range the answer comes out wrong with no warning. A designer has to choose moduli whose product is large enough.'}</T>
            <T variant="small">{'Comparing two numbers, finding the sign and dividing are hard in this system. It suits long chains of multiply and add, as in digital filters and cryptography.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: whole numbers from 0 to M − 1, with no signed range and no division. The lab checks for overflow with ordinary arithmetic, which real residue hardware cannot do cheaply.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="resnum" />
      </Stack>
    </Screen>
  );
}
