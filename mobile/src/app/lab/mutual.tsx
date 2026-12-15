import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MUTUAL_CONNS, MUTUAL_EXAMPLES, parseMutual, sig4, solveMutual, type MutualConn, type MutualResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const R = 10;
/** A coil drawn as four loops from (x, y) to (x + 80, y). */
const coilPath = (x: number, y: number) => `M ${x} ${y}` + ` a ${R} ${R} 0 0 1 ${2 * R} 0`.repeat(4);

function Coil({ x, y, dot, label, color }: { x: number; y: number; dot: 'left' | 'right'; label: string; color: string }) {
  const { c } = useTheme();
  return (
    <G>
      <Path d={coilPath(x, y)} stroke={color} strokeWidth={2.5} fill="none" />
      <Circle cx={dot === 'left' ? x + 2 : x + 78} cy={y - 18} r={4} fill={c.text} />
      <SvgText x={x + 40} y={y - 16} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
}

/** The two coils wired for the chosen connection, with their dots. */
function Wiring({ r, width }: { r: MutualResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 480);
  const h = (w * 150) / 340;
  const conn = r.input.conn;
  const aiding = conn === 'sa' || conn === 'pa';
  const wire = { stroke: c.text, strokeWidth: 1.5 };
  return (
    <Svg width={w} height={h} viewBox="0 0 340 150">
      {conn[0] === 's' ? (
        <G>
          <Line x1={24} y1={80} x2={60} y2={80} {...wire} />
          <Line x1={140} y1={80} x2={200} y2={80} {...wire} />
          <Line x1={280} y1={80} x2={316} y2={80} {...wire} />
          <Coil x={60} y={80} dot="left" label="L1" color={c.accent} />
          <Coil x={200} y={80} dot={aiding ? 'left' : 'right'} label="L2" color={c.secondary} />
          <Line x1={60} y1={92} x2={280} y2={92} stroke={c.textMuted} strokeWidth={1.5} />
          <Line x1={60} y1={97} x2={280} y2={97} stroke={c.textMuted} strokeWidth={1.5} />
          <SvgText x={170} y={122} fontSize={12} textAnchor="middle" fill={c.text}>
            {`M = ${sig4(r.M)} mH (k = ${sig4(r.input.k)})`}
          </SvgText>
          <SvgText x={34} y={70} fontSize={12} textAnchor="middle" fill={c.text}>
            I →
          </SvgText>
        </G>
      ) : (
        <G>
          <Line x1={24} y1={85} x2={50} y2={85} {...wire} />
          <Line x1={290} y1={85} x2={316} y2={85} {...wire} />
          <Line x1={50} y1={50} x2={50} y2={120} {...wire} />
          <Line x1={290} y1={50} x2={290} y2={120} {...wire} />
          <Line x1={50} y1={50} x2={130} y2={50} {...wire} />
          <Line x1={210} y1={50} x2={290} y2={50} {...wire} />
          <Line x1={50} y1={120} x2={130} y2={120} {...wire} />
          <Line x1={210} y1={120} x2={290} y2={120} {...wire} />
          <Coil x={130} y={50} dot="left" label="L1" color={c.accent} />
          <Coil x={130} y={120} dot={aiding ? 'left' : 'right'} label="L2" color={c.secondary} />
          <Line x1={130} y1={62} x2={210} y2={62} stroke={c.textMuted} strokeWidth={1.5} />
          <Line x1={130} y1={67} x2={210} y2={67} stroke={c.textMuted} strokeWidth={1.5} />
          <SvgText x={250} y={140} fontSize={12} textAnchor="middle" fill={c.text}>
            {`M = ${sig4(r.M)} mH`}
          </SvgText>
          <SvgText x={30} y={75} fontSize={12} textAnchor="middle" fill={c.text}>
            I →
          </SvgText>
        </G>
      )}
      <Circle cx={22} cy={conn[0] === 's' ? 80 : 85} r={3.5} fill={c.text} />
      <Circle cx={318} cy={conn[0] === 's' ? 80 : 85} r={3.5} fill={c.text} />
    </Svg>
  );
}

const SHORT: Record<MutualConn, [string, string]> = { sa: ['series', 'aiding'], so: ['series', 'opposing'], pa: ['parallel', 'aiding'], po: ['parallel', 'opposing'] };

/** The equivalent inductance of all four connections, the chosen one highlighted. */
function Bars({ r, width }: { r: MutualResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 480);
  const h = (w * 190) / 340;
  const top = Math.max(r.L.sa, r.input.L1 + r.input.L2, 1e-9);
  const base = 150;
  const scale = 110 / top;
  const ref = base - (r.input.L1 + r.input.L2) * scale;
  return (
    <Svg width={w} height={h} viewBox="0 0 340 190">
      <Line x1={20} y1={base} x2={330} y2={base} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={20} y1={ref} x2={330} y2={ref} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" />
      <SvgText x={328} y={ref - 4} fontSize={10} textAnchor="end" fill={c.text}>
        L1 + L2
      </SvgText>
      {MUTUAL_CONNS.map((x, i) => {
        const v = r.L[x.id];
        const bh = Math.max(v * scale, 1);
        const cx = 60 + i * 75;
        const on = x.id === r.input.conn;
        const col = on ? c.accent : c.secondary;
        return (
          <G key={x.id}>
            <Rect x={cx - 22} y={base - bh} width={44} height={bh} fill={col} fillOpacity={on ? 0.45 : 0.18} stroke={col} strokeWidth={on ? 2 : 1} />
            <SvgText x={cx} y={base - bh - 6} fontSize={11} fontWeight={on ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
              {sig4(v)}
            </SvgText>
            <SvgText x={cx} y={base + 16} fontSize={11} textAnchor="middle" fill={c.text}>
              {SHORT[x.id][0]}
            </SvgText>
            <SvgText x={cx} y={base + 30} fontSize={11} textAnchor="middle" fill={c.text}>
              {SHORT[x.id][1]}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

type Form = { L1: string; L2: string; k: string; I: string; conn: string };
const pickForm = (e: (typeof MUTUAL_EXAMPLES)[number]): Form => ({ L1: e.L1, L2: e.L2, k: e.k, I: e.I, conn: e.conn });
const first: Form = pickForm(MUTUAL_EXAMPLES[0]);
const solve = (f: Form) => {
  const p = parseMutual(f.L1, f.L2, f.k, f.I, f.conn);
  return p.values ? { r: solveMutual(p.values) } : { error: p.error };
};

function Field({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={value} onChangeText={onChange} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );
}

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export default function MutualLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MutualResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const connName = MUTUAL_CONNS.find((x) => x.id === r.input.conn)!.name;

  return (
    <Screen title="Coupled coils" subtitle="Mutual inductance of two coils on one core: M from k, the dot convention, and the inductance in series or parallel, aiding or opposing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MUTUAL_EXAMPLES.map((e, i) => {
                const f = pickForm(e);
                return <Chip key={e.label} label={e.label} selected={(Object.keys(f) as (keyof Form)[]).every((k) => form[k] === f[k])} onPress={() => setForm(f)} testID={`mi-example-${i}`} />;
              })}
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="L1 (mH)" value={form.L1} onChange={set('L1')} testID="mi-l1" />
              <Field label="L2 (mH)" value={form.L2} onChange={set('L2')} testID="mi-l2" />
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="Coupling coefficient k" value={form.k} onChange={set('k')} testID="mi-k" />
              <Field label="Current I (A)" value={form.I} onChange={set('I')} testID="mi-i" />
            </Row>
            <T variant="smallStrong">Connection</T>
            <Row wrap gap={space.xs}>
              {MUTUAL_CONNS.map((x) => (
                <Chip key={x.id} label={cap(x.name)} selected={form.conn === x.id} onPress={() => set('conn')(x.id)} testID={`mi-conn-${x.id}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="mi-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mi-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{cap(connName)}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Coils of ${sig4(r.input.L1)} and ${sig4(r.input.L2)} millihenries on one core, joined in ${connName}. The current enters the dotted end of L1 and ${r.input.conn === 'sa' || r.input.conn === 'pa' ? 'the dotted end of L2 too' : 'the undotted end of L2'}.`}
            >
              <Wiring r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="●" label="dotted end" />
              <LegendItem color={c.textMuted} mark="═" label="shared core" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All four connections (mH)</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Equivalent inductance: series aiding ${sig4(r.L.sa)}, series opposing ${sig4(r.L.so)}, parallel aiding ${sig4(r.L.pa)}, parallel opposing ${sig4(r.L.po)} millihenries.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="chosen connection" />
              <LegendItem color={c.secondary} mark="■" label="other connections" />
              <LegendItem color={c.textMuted} mark="┄" label="L1 + L2 with no coupling" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`mi-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'M = k√(L1 L2), and k can never be more than 1. A dot marks the end of each coil where entering current makes flux in the same direction: current into both dots (aiding) adds 2M, into one dot and out of the other (opposing) takes 2M away.'}</T>
            <T variant="small">{'To measure M, connect the coils in series both ways round: M = (L_aiding − L_opposing)/4.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal coils: no winding resistance, no core loss and no saturation, so k and the inductances stay the same at every current.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mutual" />
      </Stack>
    </Screen>
  );
}
