import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseGc, solveGc, type GcBlock, type GcInput, type GcMode, type GcStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'A lost circle', objects: 'A 2: B D; B 1: E; C 3: F; D 2: B; E 1; F 2: C; G 1: E', roots: 'A' },
  { label: 'A chain falls', objects: 'A 3: B; B 2; C 1: D; D 4: E; E 2: B', roots: 'A' },
  { label: 'Two roots', objects: 'A 1: C; B 4; C 2: E; D 3: D; E 1: A; F 2: H; G 5; H 1: F', roots: 'E H' },
  { label: 'Nothing to free', objects: 'A 2: B; B 2: C; C 3: A', roots: 'B' },
];

const MODES: { id: GcMode; label: string }[] = [
  { id: 'mark', label: 'Mark–sweep' },
  { id: 'copy', label: 'Copying' },
  { id: 'count', label: 'Reference counting' },
];

/** The objects on a ring, with an arrow for every pointer. */
function Graph({ input, step, width }: { input: GcInput; step: GcStep; width: number }) {
  const { c } = useTheme();
  const height = 250;
  const [cx, cy, rx, ry] = [width / 2, height / 2, Math.min(width / 2 - 40, 150), height / 2 - 36];
  const n = input.objects.length;
  const R = 16;
  const place = new Map(input.objects.map((o, i) => [o.name, { x: cx + (n === 1 ? 0 : rx * Math.sin((2 * Math.PI * i) / n)), y: cy - (n === 1 ? 0 : ry * Math.cos((2 * Math.PI * i) / n)) }]));
  return (
    <Svg width={width} height={height}>
      {input.objects.flatMap((o) =>
        o.refs.map((to) => {
          const a = place.get(o.name)!;
          const b = place.get(to)!;
          const color = step.alive.includes(o.name) ? c.accent : c.textMuted;
          if (o.name === to) return <Path key={o.name + to} d={`M${a.x + 10},${a.y - 13} a10,10 0 1 1 6,8`} stroke={color} strokeWidth={2} fill="none" />;
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
          // Bent to one side, so that two opposite pointers do not lie on each other.
          const [mx, my] = [(a.x + b.x) / 2 - uy * 12, (a.y + b.y) / 2 + ux * 12];
          const back = Math.hypot(b.x - mx, b.y - my);
          const [vx, vy] = [(b.x - mx) / back, (b.y - my) / back];
          const [tx, ty] = [b.x - vx * (R + 2), b.y - vy * (R + 2)];
          return (
            <G key={o.name + to}>
              <Path d={`M${a.x + ux * R},${a.y + uy * R} Q${mx},${my} ${tx - vx * 6},${ty - vy * 6}`} stroke={color} strokeWidth={2} fill="none" />
              <Polygon points={`${tx},${ty} ${tx - vx * 9 - vy * 5},${ty - vy * 9 + vx * 5} ${tx - vx * 9 + vy * 5},${ty - vy * 9 - vx * 5}`} fill={color} />
            </G>
          );
        }),
      )}
      {input.objects.map((o) => {
        const p = place.get(o.name)!;
        const alive = step.alive.includes(o.name);
        const count = step.counts[o.name];
        return (
          <G key={o.name}>
            {input.roots.includes(o.name) ? <Circle cx={p.x} cy={p.y} r={R + 5} fill="none" stroke={c.secondary} strokeWidth={2.5} /> : null}
            <Circle cx={p.x} cy={p.y} r={R} fill={c.cardAlt} />
            <Circle cx={p.x} cy={p.y} r={R} fill={alive ? c.accent : c.textMuted} fillOpacity={alive ? 0.24 : 0.08} stroke={step.now === o.name ? c.warning : alive ? c.accent : c.textMuted} strokeWidth={step.now === o.name ? 4 : 2} strokeDasharray={alive || step.now === o.name ? undefined : '4,3'} />
            <SvgText x={p.x} y={p.y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {o.name}
            </SvgText>
            {count !== undefined ? (
              <SvgText x={p.x + (p.x >= cx ? 26 : -26)} y={p.y + 5} fontSize={14} fontWeight="700" textAnchor={p.x >= cx ? 'start' : 'end'} fill={c.text}>
                {String(count)}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

/** One stretch of memory. Free words are left open. */
function Strip({ blocks, total, alive, now, width }: { blocks: GcBlock[]; total: number; alive: string[]; now: string; width: number }) {
  const { c } = useTheme();
  const w = (width - 4) / total;
  return (
    <Svg width={width} height={50}>
      <Rect x={2} y={2} width={width - 4} height={30} fill={c.cardAlt} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4,3" />
      {blocks.map((b) => {
        const x = 2 + b.start * w;
        const live = alive.includes(b.name);
        return (
          <G key={b.start}>
            {b.name ? <Rect x={x} y={2} width={b.size * w} height={30} fill={live ? c.accent : c.textMuted} fillOpacity={live ? 0.24 : 0.12} stroke={b.name === now ? c.warning : live ? c.accent : c.textMuted} strokeWidth={b.name === now ? 3 : 1.5} /> : null}
            {b.name && b.size * w >= 10 ? (
              <SvgText x={x + (b.size * w) / 2} y={22} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {b.name}
              </SvgText>
            ) : null}
            {b.size * w >= 16 || b.start === 0 ? (
              <SvgText x={x + 1} y={46} fontSize={11} fill={c.text}>
                {String(b.start)}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function GarbageCollectionLab() {
  const { c } = useTheme();
  const [objects, setObjects] = useState(EXAMPLES[0]!.objects);
  const [roots, setRoots] = useState(EXAMPLES[0]!.roots);
  const [mode, setMode] = useState<GcMode>('mark');
  const [width, setWidth] = useState(320);
  const parsed = parseGc(objects, roots, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveGc(parseGc(EXAMPLES[0]!.objects, EXAMPLES[0]!.roots, 'mark').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveGc(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const copying = r.input.mode === 'copy';

  return (
    <Screen title="Garbage collection" subtitle="Which objects can the program still reach? Free the rest in three different ways." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={objects === e.objects && roots === e.roots}
                  onPress={() => {
                    setObjects(e.objects);
                    setRoots(e.roots);
                  }}
                  testID={`gc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Objects: letter, size, then what it points to" value={objects} onChangeText={setObjects} autoCapitalize="characters" autoCorrect={false} testID="gc-objects" />
            <Input label="Roots (variables of the program point to these)" value={roots} onChangeText={setRoots} autoCapitalize="characters" autoCorrect={false} testID="gc-roots" />
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`gc-mode-${m.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.objects.length} objects with arrows for their pointers. Alive so far: ${step.alive.join(', ') || 'none'}.`}
            >
              <Graph input={r.input} step={step} width={width} />
              <T variant="caption" tone="muted">
                {copying ? 'The half in use' : 'The heap, by address'}
              </T>
              <Strip blocks={step.heap} total={r.total} alive={step.alive} now={step.now} width={width} />
              {copying ? (
                <>
                  <T variant="caption" tone="muted">
                    The other half
                  </T>
                  <Strip blocks={step.to} total={r.total} alive={step.alive} now={step.now} width={width} />
                </>
              ) : null}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="○" label="root" />
              <LegendItem color={c.accent} mark="A" label={r.input.mode === 'mark' ? 'marked' : copying ? 'copied' : 'not freed'} />
              <LegendItem color={c.warning} mark="A" label="this step" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Garbage is what the roots cannot reach. A pointer from another piece of garbage does not save an object.</T>
            <T variant="small">Mark–sweep walks over the live objects and then over the whole heap. Nothing moves, so holes stay between the objects and a large object may not fit.</T>
            <T variant="small">Copying does work only for live objects and leaves no holes, but half of the memory is always kept empty, and every pointer must be changed.</T>
            <T variant="small">Reference counting frees an object at once, without a long pause. It cannot free a circle of objects that point to each other. Python therefore has a second collector for circles.</T>
            <T variant="caption" tone="faint">
              Mark–sweep here uses a stack, copying is Cheney’s method. The program stands still during the collection. Collectors by age (generations) and collectors that run beside the program are not covered. Words for headers and marks are left out.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gccollect" />
      </Stack>
    </Screen>
  );
}
