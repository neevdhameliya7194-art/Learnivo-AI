import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { OMEGA_SIZES, omegaShareText, omegaShuffle, parseOmega, solveOmega, type OmegaResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Bit reversal', n: '8', requests: '0 4 2 6 1 5 3 7' },
  { label: 'Shift by one', n: '8', requests: '1 2 3 4 5 6 7 0' },
  { label: 'Two requests clash', n: '8', requests: '0→1, 4→0' },
  { label: '16 inputs', n: '16', requests: '0→15, 8→14, 1→3' },
];

/** The network: shuffle wiring, the switch boxes, and the messages of one pass. */
function Network({ r, pass, width }: { r: OmegaResult; pass: number; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const b = r.bits;
  const w = Math.max(280, Math.min(width, 520));
  const gy = n === 16 ? 16 : n === 8 ? 26 : 40;
  const top = 16;
  const h = top * 2 + (n - 1) * gy;
  const L = 24;
  const R = 24;
  const per = (w - L - R) / b;
  const xa = (s: number) => L + s * per;
  const xb = (s: number) => L + s * per + per * 0.55;
  const xc = (s: number) => L + (s + 1) * per;
  const y = (p: number) => top + p * gy;
  const fs = n === 16 ? 9 : 11;
  const mine = r.routes.filter((x) => x.pass === pass || (x.pass > pass && x.blockedAt.length >= pass));
  const lines = Array.from({ length: n }, (_, p) => p);
  return (
    <Svg width={w} height={h} accessibilityLabel={`Omega network with ${n} inputs and ${b} stages. Pass ${pass}: ${r.passes[pass - 1]!.note}`}>
      <G>
        {Array.from({ length: b }, (_, s) => (
          <G key={`s${s}`}>
            {lines.map((p) => (
              <Line key={p} x1={xa(s)} y1={y(p)} x2={xb(s)} y2={y(omegaShuffle(p, b))} stroke={c.textFaint} strokeWidth={1} />
            ))}
            {Array.from({ length: n / 2 }, (_, k) => (
              <Rect key={k} x={xb(s)} y={y(2 * k) - gy * 0.35} width={xc(s) - xb(s)} height={gy * 1.7} rx={3} fill={c.card} stroke={c.textMuted} strokeWidth={1} />
            ))}
          </G>
        ))}
        {mine.map((m) => {
          const blocked = m.pass !== pass;
          const pts: string[] = [`${L - 4},${y(m.source)}`];
          let line = m.source;
          for (const hp of m.hops) {
            pts.push(`${xa(hp.stage - 1)},${y(line)}`, `${xb(hp.stage - 1)},${y(hp.inLine)}`);
            if (blocked && hp.stage === m.blockedAt[pass - 1]) break;
            pts.push(`${xc(hp.stage - 1)},${y(hp.outLine)}`);
            line = hp.outLine;
          }
          if (!blocked) pts.push(`${w - R + 4},${y(m.destination)}`);
          return <Polyline key={`${m.source}`} points={pts.join(' ')} fill="none" stroke={blocked ? c.danger : c.accent} strokeWidth={2.5} strokeDasharray={blocked ? '5 3' : undefined} />;
        })}
        {lines.map((p) => (
          <G key={`l${p}`}>
            <SvgText x={L - 8} y={y(p) + 4} fontSize={fs} fill={c.text} textAnchor="end">
              {String(p)}
            </SvgText>
            <SvgText x={w - R + 8} y={y(p) + 4} fontSize={fs} fill={c.text} textAnchor="start">
              {String(p)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const solve = (n: string, requests: string) => {
  const p = parseOmega(n, requests);
  return p.values ? { r: solveOmega(p.values) } : { error: p.error };
};

export default function OmegaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [requests, setRequests] = useState(e0.requests);
  const [width, setWidth] = useState(320);
  const now = solve(n, requests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OmegaResult>(() => solve(e0.n, e0.requests).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const pass = r.passes[s.index]!;
  const stages = Array.from({ length: r.bits }, (_, i) => `Stage ${i + 1}`);

  return (
    <Screen title="Omega network routing" subtitle="A multistage interconnection network of 2×2 switches after perfect shuffles: route messages by their destination bits and see which ones block each other." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && requests === e.requests}
                  onPress={() => {
                    setN(e.n);
                    setRequests(e.requests);
                  }}
                  testID={`om-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Inputs and outputs</T>
            <Row wrap gap={space.xs}>
              {OMEGA_SIZES.map((k) => (
                <Chip key={k} label={`${k}×${k}`} selected={n === String(k)} onPress={() => setN(String(k))} testID={`om-n-${k}`} />
              ))}
            </Row>
            <Input label="Requests as source→destination (first listed wins a clash), or a destination for every input" value={requests} onChangeText={setRequests} autoCorrect={false} autoCapitalize="none" testID="om-requests" />
            {now.error ? (
              <T variant="small" tone="danger" testID="om-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="om-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="om-size">
              {`${r.input.n} inputs need log₂ ${r.input.n} = ${r.bits} stages of ${r.input.n / 2} switches: ${r.switches} switches in all, against ${r.input.n * r.input.n} crosspoints in ${r.input.n === 8 ? 'an' : 'a'} ${r.input.n}×${r.input.n} crossbar.`}
            </T>
            {r.share !== undefined ? (
              <T variant="small" testID="om-share">
                {omegaShareText(r)}
              </T>
            ) : null}
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Network r={r} pass={pass.pass} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Gets through in this pass" />
              <LegendItem color={c.danger} mark="- -" label="Blocked at a switch" />
              <LegendItem color={c.textFaint} mark="—" label="Perfect-shuffle wiring" />
            </Row>
            <StepControls s={s} note={pass.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Each message, stage by stage</T>
            <MonoTable label="For each message, the line it enters and leaves each switch on, the switch setting, and the pass it goes in" header={['Message', ...stages, 'Pass']} rows={r.routes.map((m) => [`${m.source}→${m.destination}`, ...m.hops.map((hp) => `${hp.inLine}→${hp.outLine} ${hp.setting === 'straight' ? '=' : '×'}`), String(m.pass)])} testID="om-routes" />
            <T variant="caption" tone="faint">
              {'In each stage cell: the line entering the switch after the shuffle → the line leaving it; = is straight, × is exchange. The destination in binary, read from the left, picks upper (0) or lower (1) at each stage.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An omega network has log₂ N stages of N/2 two-by-two switches, each stage fed by a perfect shuffle. Destination-tag routing needs no table: at stage i the i-th bit of the destination, most significant first, picks the upper or lower output.'}</T>
            <T variant="small">{'There is exactly one path from each input to each output, so the network is blocking: two messages that need the same link cannot both go. One pass realises only 2^((N/2)·log₂ N) of the N! permutations; others need several passes, or a rearrangeable network such as Beneš with 2·log₂ N − 1 stages.'}</T>
            <T variant="caption" tone="faint">
              {'Switches here only go straight or exchange (no broadcast), messages have no buffers, and a clash is settled by the order of the list. Real networks may queue, retry or combine requests.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="omega" />
      </Stack>
    </Screen>
  );
}
