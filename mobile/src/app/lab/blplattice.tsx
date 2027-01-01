import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BLP_EXAMPLES, BLP_LEVELS, BLP_POLICIES, blpName, parseBlp, solveBlp, type BlpLabel, type BlpPolicy, type BlpFields, type BlpResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const ROW = 58;

/** Levels as floors; the action is an arrow from the giver of information to the receiver. */
function Floors({ r, at }: { r: BlpResult; at: number }) {
  const { c } = useTheme();
  const { people, files } = r.input;
  const s = r.steps[at]!;
  const H = ROW * BLP_LEVELS.length + 6;
  const spot = (list: BlpLabel[], i: number, x0: number, w: number) => {
    const same = list.map((q, k) => ({ q, k })).filter(({ q }) => q.level === list[i]!.level);
    const j = same.findIndex(({ k }) => k === i);
    const h = Math.min(24, (ROW - 8) / same.length);
    return { x: x0, y: (BLP_LEVELS.length - 1 - list[i]!.level) * ROW + 6 + (ROW - 6 - h * same.length) / 2 + j * h, w, h: h - 2 };
  };
  const box = (list: BlpLabel[], i: number, x0: number, active: boolean) => {
    const b = spot(list, i, x0, 84);
    const tone = active ? (s.allowed ? c.accent : c.danger) : c.textMuted;
    return (
      <G key={`${x0}-${i}`}>
        <Rect x={b.x} y={b.y} width={b.w} height={b.h} rx={5} fill={tone} fillOpacity={active ? 0.2 : 0.08} stroke={tone} strokeWidth={active ? 2 : 1} />
        <SvgText x={b.x + b.w / 2} y={b.y + b.h / 2 + 3.5} fontSize={Math.min(12, b.h)} fontWeight={active ? '700' : '400'} textAnchor="middle" fill={c.text}>
          {list[i]!.name}
        </SvgText>
      </G>
    );
  };
  const p = spot(people, s.act.who, 72, 84);
  const f = spot(files, s.act.file, 238, 84);
  const right = { x: p.x + p.w + 4, y: p.y + p.h / 2 };
  const left = { x: f.x - 4, y: f.y + f.h / 2 };
  const [a, b] = s.act.kind === 'read' ? [left, right] : [right, left];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
  const tone = s.allowed ? c.accent : c.danger;
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  return (
    <Svg width={W} height={H}>
      <G>
        {BLP_LEVELS.map((l, i) => {
          const y = (BLP_LEVELS.length - 1 - i) * ROW + 3;
          return (
            <G key={l}>
              <Rect x={1} y={y + 1} width={W - 2} height={ROW - 2} rx={6} fill={c.secondary} fillOpacity={0.05 + 0.05 * i} />
              <SvgText x={7} y={y + ROW / 2 + 4} fontSize={11} fontWeight="700" fill={c.text}>
                {l}
              </SvgText>
            </G>
          );
        })}
        {people.map((_, i) => box(people, i, 72, i === s.act.who))}
        {files.map((_, i) => box(files, i, 238, i === s.act.file))}
        <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={tone} strokeWidth={2.5} strokeDasharray={s.allowed ? undefined : '5 4'} />
        <Path d={`M ${b.x} ${b.y} L ${b.x - 9 * ux + 5 * uy} ${b.y - 9 * uy - 5 * ux} L ${b.x - 9 * ux - 5 * uy} ${b.y - 9 * uy + 5 * ux} Z`} fill={tone} />
        {s.allowed ? null : <Path d={`M ${mx - 8} ${my - 8} L ${mx + 8} ${my + 8} M ${mx - 8} ${my + 8} L ${mx + 8} ${my - 8}`} stroke={tone} strokeWidth={3.5} />}
      </G>
    </Svg>
  );
}

const POLICY_NOTE: Record<BlpPolicy, string> = {
  blp: 'Bell–LaPadula protects secrets: read at your level or below, write at your level or above.',
  biba: 'Biba protects correctness, and the levels now mean trust: read at your level or above, write at your level or below.',
  none: 'Everyone may do everything. Watch where the contents go.',
};

const START = BLP_EXAMPLES[0]!.fields;

export default function BlpLab() {
  const { c } = useTheme();
  const [t, setT] = useState<BlpFields>(START);
  const parsed = parseBlp(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BlpResult>(() => solveBlp(parseBlp(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBlp(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const names = (v: number[]) => v.map((i) => r.input.files[i]!.name).join(', ') || '—';

  return (
    <Screen title="Security levels" subtitle="No secrets downwards, or no dirt upwards. Two sets of rules, exactly opposite." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BLP_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`blp-example-${i}`} />
              ))}
            </Row>
            <Input label="People and their levels" value={t.people} onChangeText={(people) => setT({ ...t, people })} autoCorrect={false} testID="blp-people" />
            <Input label="Files and their levels" value={t.files} onChangeText={(files) => setT({ ...t, files })} autoCorrect={false} testID="blp-files" />
            <Input label="Actions: name reads or writes file" value={t.acts} onChangeText={(acts) => setT({ ...t, acts })} autoCorrect={false} testID="blp-acts" />
            <Row wrap gap={space.xs}>
              {BLP_POLICIES.map((q) => (
                <Chip key={q.id} label={q.label} selected={t.policy === q.id} onPress={() => setT({ ...t, policy: q.id })} testID={`blp-policy-${q.id}`} />
              ))}
            </Row>
            <T variant="small" tone="muted" testID="blp-rule">
              {POLICY_NOTE[t.policy]}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="blp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="blp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One action at a time</T>
            <View accessible accessibilityRole="image" accessibilityLabel={now.note} style={{ alignItems: 'center' }}>
              <Floors r={r} at={s.index} />
            </View>
            <T variant="small" tone="muted">
              {'People on the left, files on the right. The arrow shows which way the information moves.'}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="→" label="allowed" />
              <LegendItem color={c.danger} mark="✕" label="refused" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Whose contents could be where now?</T>
            <MonoTable label="Contents each person and file may hold after this step" header={['holder', 'label', 'may hold']} rows={[...r.input.people.map((q, i) => [q.name, blpName(q), names(now.personHas[i]!)]), ...r.input.files.map((q, i) => [q.name, blpName(q), names(now.fileHas[i]!)])]} testID="blp-table" />
            <T variant="small">{'A person who has read a file could write any of it later, by mistake or because a program they run is a Trojan horse. That is why writing down is forbidden, even to honest people.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"A ⊒ B: level(A) ≥ level(B)\n       and topics(A) contain topics(B)\nBell–LaPadula: read S ⊒ O, write O ⊒ S\nBiba:          read O ⊒ S, write S ⊒ O"}
            </T>
            <T variant="small">{"With ordinary file permissions the owner decides. Here the system decides, and nobody can give a secret away."}</T>
            <T variant="small">{"Two labels can be impossible to compare: Secret (navy) and Secret (air) may not read each other."}</T>
            <T variant="small">{"Bell–LaPadula says nothing about damage: a Public user may write into a TopSecret file. Biba stops that, but says nothing about secrets."}</T>
            <T variant="caption" tone="faint">
              {"Write means adding to a file without seeing it; a program that reads and writes needs equal labels. Levels are fixed here, and hidden ways to signal (covert channels) are not covered. Under Biba the same four names stand for levels of trust."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="blplattice" />
      </Stack>
    </Screen>
  );
}
