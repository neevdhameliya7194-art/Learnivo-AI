import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseTruss, solveTruss, trussNum, type TrussResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Triangle', joints: 'A 0 0, B 4 0, C 2 3', members: 'AB BC CA', supports: 'A pin, B roller', loads: 'C 0 −10' },
  { label: 'Zero-force member', joints: 'A 0 0, B 3 0, C 6 0, D 3 4', members: 'AB BC CD DA BD', supports: 'A pin, C roller', loads: 'D 0 −12' },
  { label: 'Pratt truss', joints: 'A 0 0, B 3 0, C 6 0, D 9 0, E 6 3, F 3 3', members: 'AB BC CD DE EF FA BF CE BE', supports: 'A pin, D roller', loads: 'B 0 −10, C 0 −10' },
];

const W = 320;
const H = 260;
const PAD = 46;

function TrussDrawing({ r, current }: { r: TrussResult; current: number }) {
  const { c } = useTheme();
  const js = r.input.joints;
  const xs = js.map((j) => j.x);
  const ys = js.map((j) => j.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((W - 2 * PAD) / Math.max(x1 - x0, 1e-9), (H - 2 * PAD) / Math.max(y1 - y0, 1e-9));
  const X = (x: number) => PAD + (x - x0) * k + (W - 2 * PAD - (x1 - x0) * k) / 2;
  const Y = (y: number) => H - PAD - (y - y0) * k - (H - 2 * PAD - (y1 - y0) * k) / 2;
  const colour = (state: string) => (state === 'tension' ? c.accent : state === 'compression' ? c.danger : c.textFaint);
  return (
    <Svg width={W} height={H}>
      {r.members.map((m) => {
        const a = js[m.a]!;
        const b = js[m.b]!;
        return <Line key={m.name} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} stroke={colour(m.state)} strokeWidth={m.a === current || m.b === current ? 4 : 2.5} strokeDasharray={m.state === 'zero' ? '5,4' : undefined} />;
      })}
      {r.members.map((m) => {
        const a = js[m.a]!;
        const b = js[m.b]!;
        const t = trussNum(m.force);
        const mx = (X(a.x) + X(b.x)) / 2;
        const my = (Y(a.y) + Y(b.y)) / 2;
        return (
          <G key={`l${m.name}`}>
            <Rect x={mx - t.length * 3.4 - 3} y={my - 8} width={t.length * 6.8 + 6} height={15} rx={3} fill={c.card} fillOpacity={0.9} />
            <SvgText x={mx} y={my + 4} fontSize={10.5} fontWeight="700" textAnchor="middle" fill={c.text}>
              {t}
            </SvgText>
          </G>
        );
      })}
      {r.reactions.map((s) => {
        const j = js[s.joint]!;
        const x = X(j.x);
        const y = Y(j.y);
        return s.kind === 'pin' ? (
          <Polygon key={`s${s.name}`} points={`${x},${y + 4} ${x - 9},${y + 18} ${x + 9},${y + 18}`} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} />
        ) : (
          <Circle key={`s${s.name}`} cx={x} cy={y + 11} r={6} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} />
        );
      })}
      {r.input.loads.map((l) => {
        const j = js[l.joint]!;
        const len = Math.hypot(l.fx, l.fy) || 1;
        const ux = l.fx / len;
        const uy = -l.fy / len;
        const x = X(j.x);
        const y = Y(j.y);
        // On the bottom chord a downward load hangs below the joint, clear of the members; elsewhere the arrow comes in from outside.
        const hang = j.y === y0 && uy > 0;
        const [tx, ty, hx, hy] = hang ? [x + ux * 6, y + uy * 6, x + ux * 30, y + uy * 30] : [x - ux * 30, y - uy * 30, x - ux * 6, y - uy * 6];
        const [lx, ly] = hang ? [hx + ux * 12, hy + uy * 12] : [(tx + hx) / 2 + uy * 26, (ty + hy) / 2 - ux * 12];
        return (
          <G key={`f${l.joint}`}>
            <Line x1={tx} y1={ty} x2={hx - ux * 2} y2={hy - uy * 2} stroke={c.warning} strokeWidth={2.5} />
            <Polygon points={`${hx + ux * 2},${hy + uy * 2} ${hx - ux * 6 - uy * 4},${hy - uy * 6 + ux * 4} ${hx - ux * 6 + uy * 4},${hy - uy * 6 - ux * 4}`} fill={c.warning} />
            <SvgText x={lx} y={ly + 4} fontSize={10.5} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`${trussNum(len)} kN`}
            </SvgText>
          </G>
        );
      })}
      {js.map((j, i) => (
        <G key={j.name}>
          <Circle cx={X(j.x)} cy={Y(j.y)} r={i === current ? 8 : 5} fill={i === current ? c.text : c.card} stroke={c.text} strokeWidth={1.5} />
          <SvgText x={X(j.x) - 12} y={Y(j.y) - 8} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {j.name}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function TrussLab() {
  const { c } = useTheme();
  const [joints, setJoints] = useState(EXAMPLES[0]!.joints);
  const [members, setMembers] = useState(EXAMPLES[0]!.members);
  const [supports, setSupports] = useState(EXAMPLES[0]!.supports);
  const [loads, setLoads] = useState(EXAMPLES[0]!.loads);
  const parsed = parseTruss(joints, members, supports, loads);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TrussResult>(() => {
    const e = EXAMPLES[0]!;
    return solveTruss(parseTruss(e.joints, e.members, e.supports, e.loads).values!);
  });
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTruss(parsed.values));
  const r = last;
  const s = useStepper(r.joints.length, JSON.stringify(r.input));
  const jc = r.joints[s.index]!;
  const note = `Joint ${jc.name}: ${jc.terms.join('; ')}. ΣFx = ${trussNum(jc.sumX)}, ΣFy = ${trussNum(jc.sumY)}.`;
  const { m, r: rr, j } = r.degree;

  return (
    <Screen title="Trusses: method of joints" subtitle="Member forces in a plane pin-jointed truss: tension or compression, the support reactions, and the balance of forces at every joint." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={joints === e.joints && members === e.members && supports === e.supports && loads === e.loads}
                  onPress={() => {
                    setJoints(e.joints);
                    setMembers(e.members);
                    setSupports(e.supports);
                    setLoads(e.loads);
                  }}
                  testID={`tr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Joints: name x y in metres (up to 10)" value={joints} onChangeText={setJoints} autoCapitalize="characters" autoCorrect={false} testID="tr-joints" />
            <Input label="Members: AB BC … (or A-B)" value={members} onChangeText={setMembers} autoCapitalize="characters" autoCorrect={false} testID="tr-members" />
            <Input label="Supports: joint pin or joint roller (roller on level ground)" value={supports} onChangeText={setSupports} autoCorrect={false} testID="tr-supports" />
            <Input label="Loads: joint Fx Fy in kN (up and right positive)" value={loads} onChangeText={setLoads} autoCapitalize="characters" autoCorrect={false} testID="tr-loads" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted" testID="tr-degree">
              {`m + r = ${m} + ${rr} = ${m + rr} = 2j = ${2 * j}: statically determinate.`}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Truss drawing. ${r.members.map((x) => `${x.name} ${trussNum(Math.abs(x.force))} kN ${x.state}`).join(', ')}. Joint ${jc.name} is highlighted.`} style={{ alignItems: 'center' }}>
              <TrussDrawing r={r} current={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="T" label="Tension (+)" />
              <LegendItem color={c.danger} mark="C" label="Compression (−)" />
              <LegendItem color={c.textFaint} mark="0" label="Zero-force" />
              <LegendItem color={c.warning} mark="↓" label="Load" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Member forces</T>
            <MonoTable label="Member forces" header={['Member', 'Length m', 'Force kN', 'State']} rows={r.members.map((x) => [x.name, trussNum(x.length), trussNum(x.force), x.state])} testID="tr-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each joint gives two equations, ΣFx = 0 and ΣFy = 0. A truss is statically determinate when m + r = 2j (m members, r reaction components, j joints).'}</T>
            <T variant="small">{'By hand, find the reactions from the whole truss first, then start at a joint with only two unknown members. Assume every member is in tension; a negative answer means compression.'}</T>
            <T variant="small">{'Zero-force members: at an unloaded joint with two members that are not in line, both carry nothing; with three members, two of them in line, the third carries nothing.'}</T>
            <T variant="caption" tone="faint">
              {'Members are straight two-force members joined by frictionless pins, loads act only at joints, and self-weight is ignored. A roller here rests on level ground, so it pushes only vertically. All equations are solved together, which gives the same answers as working joint by joint.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="truss" />
      </Stack>
    </Screen>
  );
}
