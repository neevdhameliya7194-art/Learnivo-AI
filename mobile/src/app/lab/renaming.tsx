import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';
import { parseRenaming, solveRenaming, type DepKind, type RenResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook (floating point)', code: 'DIV F0, F2, F4\nADD F6, F0, F8\nSW F6, 0(R1)\nSUB F8, F10, F14\nMUL F6, F10, F8' },
  { label: 'Two loads, one register', code: 'LW R1, 0(R2)\nADD R3, R1, R4\nLW R1, 4(R2)\nADD R5, R1, R4\nSW R3, 0(R6)\nSW R5, 4(R6)' },
  { label: 'Only true dependences', code: 'ADD R1, R2, R3\nSUB R4, R1, R5\nAND R6, R1, R7\nOR R8, R1, R9' },
  { label: 'Read and write the same', code: 'MUL R1, R2, R3\nADD R2, R1, R4\nSUB R1, R5, R6\nADD R1, R1, R2' },
];

/** The code one instruction per row, with an arc on the right for every dependence. */
function Arcs({ r, after, width }: { r: RenResult; after: boolean; width: number }) {
  const { c } = useTheme();
  const rowH = 30;
  const top = 8;
  const lines = after ? r.renamed : r.input.instrs.map((x) => x.text);
  const deps = after ? r.deps.filter((d) => d.kind === 'RAW') : r.deps;
  const textW = Math.min(190, Math.max(...lines.map((l) => l.length)) * 7.4 + 30);
  const x0 = textW + 4;
  const room = Math.max(40, width - x0 - 30);
  const height = top + lines.length * rowH + 6;
  const style: Record<DepKind, { color: string; dash?: string }> = {
    RAW: { color: c.accent },
    WAR: { color: c.secondary, dash: '6 4' },
    WAW: { color: c.warning, dash: '2 3' },
  };
  const y = (i: number) => top + (i - 0.5) * rowH;
  const lanes = [...deps].sort((a, b) => a.to - a.from - (b.to - b.from) || a.from - b.from);
  return (
    <Svg width={width} height={height}>
      <G>
        {lines.map((l, i) => (
          <SvgText key={i} x={4} y={y(i + 1) + 4} fontSize={12} fill={c.text} fontFamily="monospace">
            {`${i + 1}. ${l}`}
          </SvgText>
        ))}
        {deps.map((d, k) => {
          // Each arc gets its own lane, short spans nearest the code, so arcs and labels never sit on top of each other.
          const lane = lanes.indexOf(d);
          const off = 18 + lane * Math.min(26, (room - 18) / Math.max(1, deps.length - 1));
          const s = style[d.kind];
          return (
            <G key={k}>
              <Path d={`M ${x0} ${y(d.from)} C ${x0 + off} ${y(d.from)}, ${x0 + off} ${y(d.to)}, ${x0} ${y(d.to)}`} stroke={s.color} strokeWidth={2} strokeDasharray={s.dash} fill="none" />
              <Path d={`M ${x0} ${y(d.to)} l 7 -4 l 0 8 z`} fill={s.color} />
              <SvgText x={x0 + off * 0.75 + 3} y={(y(d.from) + y(d.to)) / 2 + 4 + (lane % 2 ? 10 : -2)} fontSize={10} fill={c.text} fontWeight="bold">
                {d.reg}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function RenamingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [code, setCode] = useState(e0.code);
  const [after, setAfter] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseRenaming(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RenResult>(() => solveRenaming(parseRenaming(e0.code).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRenaming(parsed.values));
  const r = last;
  const shown = after ? r.deps.filter((d) => d.kind === 'RAW') : r.deps;

  return (
    <Screen title="Data dependences and register renaming" subtitle="Find the RAW, WAR and WAW dependences between instructions, then rename registers so only the true ones are left." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`rn-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Instructions, one per line (up to 12). The first register is the destination; stores and branches only read."
              value={code}
              onChangeText={setCode}
              multiline
              autoCapitalize="characters"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 140 }}
              testID="rn-code"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rn-map">
              {r.finalMap.length ? `At the end: ${r.finalMap.map((m) => `${m.reg} is in ${m.to}`).join(', ')}.` : 'The code writes no register.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Dependence arcs</T>
            <Row wrap gap={space.xs}>
              <Chip label="Before renaming" selected={!after} onPress={() => setAfter(false)} testID="rn-before" />
              <Chip label="After renaming" selected={after} onPress={() => setAfter(true)} testID="rn-after" />
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${after ? 'Renamed code' : 'Code'} with ${shown.length} dependences: ${shown.map((d) => `${d.kind} from ${d.from} to ${d.to} on ${d.reg}`).join(', ') || 'none'}.`}
            >
              <Arcs r={r} after={after} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="RAW (true)" />
              <LegendItem color={c.secondary} mark="╍" label="WAR (anti)" />
              <LegendItem color={c.warning} mark="┈" label="WAW (output)" />
            </Row>
            <T variant="small" tone="muted" testID="rn-chain">{`Longest chain: ${r.chainBefore} before renaming, ${r.chainAfter} after.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every dependence</T>
            <MonoTable label="Dependences" header={['Kind', 'From', 'To', 'Register']} rows={r.deps.map((d) => [d.kind, String(d.from), String(d.to), d.reg])} testID="rn-deps" />
            <T variant="h3">Renamed code</T>
            <MonoTable label="Original and renamed code" header={['#', 'Original', 'Renamed']} rows={r.input.instrs.map((x, i) => [String(i + 1), x.text, r.renamed[i]!])} testID="rn-renamed" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'RAW (read after write) is a true dependence: the value really flows from one instruction to the next, so the order must stay.'}</T>
            <T variant="small">{'WAR (write after read) and WAW (write after write) only reuse a register name. Give each result a fresh register and they vanish, so the instructions can run in any order the RAW arcs allow.'}</T>
            <T variant="small">{'In a pipeline RAW causes data hazards; WAR and WAW matter once instructions finish out of order. Tomasulo’s reservation stations and the physical register file of an out-of-order core do this renaming in hardware.'}</T>
            <T variant="caption" tone="faint">
              {'Only the nearest dependence for each register is listed: older ones follow through a chain. Memory addresses are not compared, so a load and a store to the same address are not linked, and R0 is treated like any other register.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="renaming" />
      </Stack>
    </Screen>
  );
}
