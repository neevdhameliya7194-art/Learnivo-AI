import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { debruijnWords, parseDebruijn, solveDebruijn, type DebruijnResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '3-bit words', k: '2', n: '3', own: '' },
  { label: '4-bit words', k: '2', n: '4', own: '' },
  { label: 'PIN of 2, keys 0–3', k: '4', n: '2', own: '' },
  { label: 'Check my ring', k: '2', n: '3', own: '00011011' },
];

const at = (cx: number, cy: number, r: number, turn: number) => ({ x: cx + r * Math.sin(2 * Math.PI * turn), y: cy - r * Math.cos(2 * Math.PI * turn) });

/** The ring of letters. The word just made is ringed; letters not written yet are dots. */
function Ring({ r, step, size }: { r: DebruijnResult; step: number; size: number }) {
  const { c } = useTheme();
  const { n } = r.input;
  const total = r.ring.length;
  const mid = size / 2;
  const radius = mid - 16;
  const written = step + n;
  const dot = Math.min(13, (Math.PI * radius) / total - 0.5);
  const now = new Set(Array.from({ length: n }, (_, i) => (step + i) % total));
  return (
    <Svg width={size} height={size}>
      {[...r.ring].map((d, i) => {
        const p = at(mid, mid, radius, i / total);
        return (
          <G key={i}>
            {now.has(i) ? <Circle cx={p.x} cy={p.y} r={dot} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={2} /> : null}
            {i < written ? (
              <SvgText x={p.x} y={p.y + 4.5} fontSize={total > 40 ? 11 : 14} fontWeight="700" fill={c.text} textAnchor="middle">
                {d}
              </SvgText>
            ) : (
              <Circle cx={p.x} cy={p.y} r={2} fill={c.textMuted} />
            )}
          </G>
        );
      })}
      <SvgText x={mid} y={mid + 2} fontSize={26} fontWeight="700" fill={c.text} textAnchor="middle">
        {r.steps[step]!.word}
      </SvgText>
      <SvgText x={mid} y={mid + 22} fontSize={12} fill={c.textMuted} textAnchor="middle">
        {`word ${step + 1} of ${r.words}`}
      </SvgText>
    </Svg>
  );
}

/** The De Bruijn graph, drawn while it has at most 9 points. */
function Graph({ r, step, size }: { r: DebruijnResult; step: number; size: number }) {
  const { c } = useTheme();
  const { k, n } = r.input;
  const names = debruijnWords(k, n - 1);
  const mid = size / 2;
  const R = mid - 46;
  const node = 17;
  const place = (w: string) => at(mid, mid, R, names.indexOf(w) / names.length);
  const walked = new Map(r.steps.slice(0, step + 1).map((s, i) => [s.word, i]));
  return (
    <Svg width={size} height={size}>
      {debruijnWords(k, n).map((w) => {
        const [from, to] = [w.slice(0, -1), w.slice(1)];
        const a = place(from);
        const b = place(to);
        const current = walked.get(w) === step;
        const colour = current ? c.accent : walked.has(w) ? c.secondary : c.textMuted;
        const width = current ? 4 : walked.has(w) ? 2 : 1;
        let d: string;
        let tip: { x: number; y: number };
        let dir: { x: number; y: number };
        if (from === to) {
          // A loop on the outer side of its point.
          const o = { x: (a.x - mid) / R, y: (a.y - mid) / R };
          const s = { x: -o.y, y: o.x };
          const p = (out: number, side: number) => ({ x: a.x + o.x * out + s.x * side, y: a.y + o.y * out + s.y * side });
          const [p0, p1, p2, p3] = [p(13, -11), p(44, -20), p(44, 20), p(13, 11)];
          d = `M${p0.x} ${p0.y} C${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`;
          tip = p3;
          dir = { x: p3.x - p2.x, y: p3.y - p2.y };
        } else {
          // Bent to one side, so that arrows both ways between two points stay apart.
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          const m = { x: (a.x + b.x) / 2 + ((b.y - a.y) / len) * 16, y: (a.y + b.y) / 2 - ((b.x - a.x) / len) * 16 };
          const cut = (from2: { x: number; y: number }) => {
            const l = Math.hypot(m.x - from2.x, m.y - from2.y);
            return { x: from2.x + ((m.x - from2.x) / l) * node, y: from2.y + ((m.y - from2.y) / l) * node };
          };
          const s0 = cut(a);
          tip = cut(b);
          d = `M${s0.x} ${s0.y} Q${m.x} ${m.y} ${tip.x} ${tip.y}`;
          dir = { x: tip.x - m.x, y: tip.y - m.y };
        }
        const l = Math.hypot(dir.x, dir.y);
        const u = { x: dir.x / l, y: dir.y / l };
        const h = current ? 10 : 7;
        return (
          <G key={w}>
            <Path d={d} stroke={colour} strokeWidth={width} fill="none" />
            <Path d={`M${tip.x} ${tip.y} L${tip.x - u.x * h - u.y * h * 0.5} ${tip.y - u.y * h + u.x * h * 0.5} L${tip.x - u.x * h + u.y * h * 0.5} ${tip.y - u.y * h - u.x * h * 0.5} Z`} fill={colour} />
          </G>
        );
      })}
      {names.map((w) => {
        const p = place(w);
        const here = r.steps[step]!.word.slice(1) === w;
        return (
          <G key={w}>
            <Circle cx={p.x} cy={p.y} r={node} fill={c.bgElevated} />
            <Circle cx={p.x} cy={p.y} r={node} fill={c.accent} fillOpacity={here ? 0.25 : 0} stroke={here ? c.accent : c.textMuted} strokeWidth={here ? 3 : 1.5} />
            <SvgText x={p.x} y={p.y + 4.5} fontSize={13} fontWeight="700" fill={c.text} textAnchor="middle">
              {w}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function DebruijnLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ k: EXAMPLES[0]!.k, n: EXAMPLES[0]!.n, own: EXAMPLES[0]!.own });
  const [width, setWidth] = useState(320);
  const parsed = parseDebruijn(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DebruijnResult>(() => solveDebruijn(parseDebruijn(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDebruijn(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, `${r.input.k} ${r.input.n}`);
  const step = r.steps[s.index]!;
  const size = Math.min(width, 340);
  const used = new Set(r.steps.slice(0, s.index + 1).map((x) => x.word));

  return (
    <Screen title="De Bruijn sequences" subtitle="Every word of n letters, packed into the shortest possible ring." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.k === x.k && f.n === x.n && f.own === x.own} onPress={() => setF(x)} testID={`db-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Letters, k" value={f.k} onChangeText={(v) => setF({ ...f, k: v })} keyboardType="number-pad" testID="db-k" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Word length, n" value={f.n} onChangeText={(v) => setF({ ...f, n: v })} keyboardType="number-pad" testID="db-n" />
              </View>
            </Row>
            <Input label="Your own ring to check (optional)" value={f.own} onChangeText={(v) => setF({ ...f, own: v })} placeholder="e.g. 00010111" autoCorrect={false} testID="db-own" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="db-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="db-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.check ? (
              <T variant="body" testID="db-check">
                {r.check.text}
              </T>
            ) : null}
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Ring of ${r.words} letters: ${r.ring}. The word ${step.word} is marked.`}>
              <Ring r={r} step={s.index} size={size} />
            </View>
            <StepControls s={s} note={step.note} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="○" label="the word just made" />
              <LegendItem color={c.textMuted} mark="·" label="not written yet" />
            </Row>
          </Stack>
        </Card>

        {r.nodes <= 9 ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">The same walk on the De Bruijn graph</T>
              <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`De Bruijn graph with ${r.nodes} points and ${r.words} arrows. ${s.index + 1} arrows walked, now at ${step.word.slice(1)}.`}>
                <Graph r={r} step={s.index} size={size} />
              </View>
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="→" label="arrow walked now" />
                <LegendItem color={c.secondary} mark="→" label="walked before" />
                <LegendItem color={c.textMuted} mark="→" label="still to walk" />
              </Row>
              <T variant="small">Each point is the last {r.input.n - 1 === 1 ? 'letter' : `${r.input.n - 1} letters`}. Writing one more letter walks one arrow, and that arrow is a word of {r.input.n}.</T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="db-line">
                {line}
              </T>
            ))}
            <T variant="smallStrong" testID="db-left">
              Words still to come: {r.words - used.size}
            </T>
            <T variant="mono">{debruijnWords(r.input.k, r.input.n).filter((w) => !used.has(w)).join(' ') || 'none'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ring: k^n letters\nline: k^n + n − 1 letters'}
            </T>
            <T variant="small">Neighbouring words share n − 1 letters. That overlap is why one new letter is enough for one new word.</T>
            <T variant="small">Every point of the graph has as many arrows in as out, and all points are connected. So a walk using each arrow once and returning to the start, an Euler circuit, always exists.</T>
            <T variant="small">Uses: finding an absolute position from a few bits on a coded strip, testing shift registers, and joining short DNA reads into a long one.</T>
            <T variant="caption" tone="faint">
              This page starts from zeros and prefers the largest letter. Other rules give other rings of the same length, so a textbook may print a different one. Use the check box above to test it.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="debruijn" />
      </Stack>
    </Screen>
  );
}
