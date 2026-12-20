import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { fmtBig, parseBurnside, solveBurnside, type BurnsideGroup, type BurnsideResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { n: string; k: string; group: BurnsideGroup };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: '6 beads, 2 colours', f: { n: '6', k: '2', group: 'rotations' } },
  { label: 'Same, flips allowed', f: { n: '6', k: '2', group: 'dihedral' } },
  { label: '4 beads, 3 colours', f: { n: '4', k: '3', group: 'rotations' } },
  { label: '5 beads, 3 colours, flips', f: { n: '5', k: '3', group: 'dihedral' } },
];

const LETTERS = 'ABCDEFGHIJ';
const SHOW = 48;

/** Every distinct necklace (or the first SHOW), each a ring of lettered beads. */
function NecklaceGrid({ r, width }: { r: BurnsideResult; width: number }) {
  const { c } = useTheme();
  const palette = [c.accent, c.secondary, c.warning, c.danger, c.success, c.textMuted, c.accent, c.secondary, c.warning, c.danger];
  const list = (r.listed ?? []).slice(0, SHOW);
  const w = Math.min(Math.max(width, 280), 460);
  const n = r.input.n;
  const bead = n <= 6 ? 8 : n <= 9 ? 6.5 : 5;
  const ring = Math.max(14, (bead * 2.4 * n) / (2 * Math.PI));
  const cell = 2 * (ring + bead) + 8;
  const cols = Math.max(1, Math.floor(w / cell));
  const rows = Math.ceil(list.length / cols);
  return (
    <Svg width={w} height={Math.max(cell, rows * cell)}>
      {list.map((word, idx) => {
        const cx = (idx % cols) * cell + cell / 2;
        const cy = Math.floor(idx / cols) * cell + cell / 2;
        return (
          <G key={word.join('')}>
            <Circle cx={cx} cy={cy} r={ring} fill="none" stroke={c.textFaint} strokeWidth={1} />
            {word.map((col, i) => {
              const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
              const x = cx + ring * Math.cos(a);
              const y = cy + ring * Math.sin(a);
              return (
                <G key={i}>
                  <Circle cx={x} cy={y} r={bead} fill={palette[col]!} fillOpacity={col >= 5 ? 0.2 : 0.4} stroke={palette[col]!} strokeWidth={1.2} />
                  {bead >= 6 ? (
                    <SvgText x={x} y={y + 3.5} fontSize={bead >= 8 ? 10 : 8} fontWeight="bold" textAnchor="middle" fill={c.text}>
                      {LETTERS[col]}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function BurnsideLab() {
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBurnside(f.n, f.k, f.group);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BurnsideResult>(() => solveBurnside(parseBurnside(e0.f.n, e0.f.k, e0.f.group).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBurnside(parsed.values));
  const r = last;
  const count = r.listed?.length ?? 0;

  return (
    <Screen title="Necklaces and Burnside’s lemma" subtitle="Count colourings that are different up to symmetry: average, over every turn (and flip) of the circle, the number of colourings it leaves unchanged." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`bn-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Beads n (1 to 30)" value={f.n} onChangeText={(v) => setF({ ...f, n: v })} keyboardType="number-pad" testID="bn-n" />
              </View>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Colours k (1 to 10)" value={f.k} onChangeText={(v) => setF({ ...f, k: v })} keyboardType="number-pad" testID="bn-k" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Necklace: turns only" selected={f.group === 'rotations'} onPress={() => setF({ ...f, group: 'rotations' })} testID="bn-group-rotations" />
              <Chip label="Bracelet: turns and flips" selected={f.group === 'dihedral'} onPress={() => setF({ ...f, group: 'dihedral' })} testID="bn-group-dihedral" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bn-answer" accessibilityLiveRegion="polite">
            {r.sentence}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The ${r.order} symmetries`}</T>
            <MonoTable
              label="Symmetries, cycles and fixed colourings"
              header={['symmetry', '×', 'cycles', 'fixed']}
              rows={r.elements.map((e) => [e.label, String(e.count), String(e.cycles), fmtBig(e.fixed)])}
              testID="bn-table"
            />
            <T variant="small" testID="bn-total">{`Total fixed colourings ${fmtBig(r.total)}; divided by ${r.order} symmetries = ${fmtBig(r.answer)}.`}</T>
            <T variant="caption" tone="muted">{'“turn r” moves every bead r places round; “flip on beads” mirrors through two opposite beads, “flip on gaps” through two opposite gaps; × is how many symmetries share the row.'}</T>
            <T variant="caption" tone="muted">A symmetry leaves a colouring unchanged only when every cycle of beads it moves round is one colour, so it fixes k^(cycles) colourings.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.group === 'rotations' ? 'The different necklaces' : 'The different bracelets'}</T>
            {r.listed ? (
              <>
                <View
                  onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`${count} patterns${count > SHOW ? `, the first ${SHOW} drawn` : ''}: ${(r.listed ?? [])
                    .slice(0, 12)
                    .map((w) => w.map((x) => LETTERS[x]).join(''))
                    .join(', ')}${count > 12 ? ' and more' : ''}.`}
                  style={{ alignItems: 'center' }}
                >
                  <NecklaceGrid r={r} width={width} />
                </View>
                <T variant="caption" tone="muted" testID="bn-listed">
                  {count > SHOW
                    ? `Listing every pattern by brute force finds ${count}, the same as Burnside; the first ${SHOW} are drawn. Letters name the colours, read clockwise from the top.`
                    : `Listing every pattern by brute force finds ${count}, the same as Burnside. Letters name the colours, read clockwise from the top.`}
                </T>
              </>
            ) : (
              <T variant="small" tone="muted" testID="bn-listed">{`${fmtBig(r.all)} colourings are too many to list here; Burnside’s lemma counts them without listing.`}</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Burnside’s lemma: the number of orbits (things that are different up to symmetry) is the average number of colourings fixed by a symmetry, (1/|G|)·Σ k^(cycles of g).'}</T>
            <T variant="small">{'Turning n beads by r places splits them into gcd(n, r) cycles. A flip of an odd circle has (n + 1)/2 cycles; for even n, half the flips have n/2 + 1 cycles and half have n/2.'}</T>
            <T variant="small">{'Simply dividing kⁿ by n is wrong: symmetric patterns, such as all beads one colour, are counted fewer than n times among the kⁿ rows.'}</T>
            <T variant="caption" tone="faint">{'Any number of each colour may be used. Counting with a fixed number of beads of each colour needs Pólya’s theorem with a cycle index, which is not covered here.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="burnside" />
      </Stack>
    </Screen>
  );
}
