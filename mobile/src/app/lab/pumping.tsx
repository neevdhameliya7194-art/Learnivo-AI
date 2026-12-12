import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePumping, PUMPING_LANGUAGES, showPumpString, solvePumping, type PumpLangId, type PumpResult, type PumpSplit } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { lang: PumpLangId; p: string; w: string }[] = [
  { lang: 'anbn', p: '3', w: 'aaabbb' },
  { lang: 'equal', p: '3', w: 'aaabbb' },
  { lang: 'palin', p: '3', w: 'aaabaaa' },
  { lang: 'ww', p: '2', w: 'aabaab' },
  { lang: 'square', p: '3', w: 'aaaaaaaaa' },
  { lang: 'prime', p: '3', w: 'aaaaa' },
  { lang: 'astarbstar', p: '3', w: 'aabb' },
  { lang: 'even', p: '2', w: 'abab' },
];

const MAX_BOXES = 30;

interface Colors {
  x: string;
  y: string;
  z: string;
}

/** One row of letter boxes; part[i] says whether letter i belongs to x, y or z. */
function Letters({ text, parts, top, label, width, colors, textColor }: { text: string; parts: ('x' | 'y' | 'z')[]; top: number; label: string; width: number; colors: Colors; textColor: string }) {
  const shown = text.slice(0, MAX_BOXES);
  const left = 34;
  const box = Math.max(9, Math.min(26, (width - left - 30) / Math.max(shown.length, 1) - 2));
  const pitch = box + 2;
  return (
    <G>
      <SvgText x={0} y={top + box / 2 + 4} fontSize={11} fill={textColor} fontWeight="bold">
        {label}
      </SvgText>
      {[...shown].map((ch, i) => {
        const color = colors[parts[i]!];
        return (
          <G key={i}>
            <Rect x={left + i * pitch} y={top} width={box} height={box} rx={4} fill={color} fillOpacity={parts[i] === 'y' ? 0.35 : 0.12} stroke={color} strokeWidth={parts[i] === 'y' ? 2 : 1} />
            <SvgText x={left + i * pitch + box / 2} y={top + box / 2 + 4} fontSize={Math.min(13, box * 0.6)} fill={textColor} textAnchor="middle" fontWeight="bold">
              {ch}
            </SvgText>
          </G>
        );
      })}
      {text.length > MAX_BOXES ? (
        <SvgText x={left + shown.length * pitch + 2} y={top + box / 2 + 4} fontSize={11} fill={textColor}>
          …
        </SvgText>
      ) : null}
      {!text.length ? (
        <SvgText x={left} y={top + box / 2 + 4} fontSize={12} fill={textColor}>
          ε (empty)
        </SvgText>
      ) : null}
    </G>
  );
}

function SplitPicture({ split, i, width, colors }: { split: PumpSplit; i: number; width: number; colors: Colors }) {
  const { c } = useTheme();
  const partsOf = (x: number, y: number, z: number) => [...Array<'x'>(x).fill('x'), ...Array<'y'>(y).fill('y'), ...Array<'z'>(z).fill('z')];
  const w = split.x + split.y + split.z;
  const pumped = split.x + split.y.repeat(i) + split.z;
  const rowH = 30;
  return (
    <Svg width={width} height={rowH * 2 + 26}>
      <Letters text={w} parts={partsOf(split.x.length, split.y.length, split.z.length)} top={4} label="w" width={width} colors={colors} textColor={c.text} />
      <Line x1={34} y1={rowH + 8} x2={width - 4} y2={rowH + 8} stroke={c.border} strokeWidth={1} />
      <Letters text={pumped} parts={partsOf(split.x.length, split.y.length * i, split.z.length)} top={rowH + 16} label={`i=${i}`} width={width} colors={colors} textColor={c.text} />
    </Svg>
  );
}

export default function PumpingLab() {
  const { c } = useTheme();
  const [lang, setLang] = useState<PumpLangId>(EXAMPLES[0]!.lang);
  const [p, setP] = useState(EXAMPLES[0]!.p);
  const [w, setW] = useState(EXAMPLES[0]!.w);
  const [width, setWidth] = useState(320);
  const parsed = parsePumping(lang, p, w);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PumpResult>(() => solvePumping(parsePumping('anbn', '3', 'aaabbb').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePumping(parsed.values));
  const r = last;
  const s = useStepper(r.splits.length, JSON.stringify(r.input));
  const split = r.splits[s.index]!;
  const shownI = split.breakI ?? 2;
  const colors: Colors = { x: c.secondary, y: c.accent, z: c.warning };
  const language = PUMPING_LANGUAGES.find((l) => l.id === lang)!;

  return (
    <Screen title="Pumping lemma" subtitle="Play the pumping lemma for regular languages: pick a language, a pumping length p and a string, and see whether every split xyz can be pumped out." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <T variant="smallStrong">Language</T>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => {
                const l = PUMPING_LANGUAGES.find((x) => x.id === e.lang)!;
                return (
                  <Chip
                    key={e.lang}
                    label={l.name}
                    selected={lang === e.lang}
                    onPress={() => {
                      setLang(e.lang);
                      setP(e.p);
                      setW(e.w);
                    }}
                    testID={`pl-example-${i}`}
                  />
                );
              })}
            </Row>
            <T variant="small" tone="muted" testID="pl-desc">
              {`L = ${language.desc}.`}
            </T>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 110 }}>
                <Input label="Pumping length p (1 to 8)" value={p} onChangeText={setP} keyboardType="number-pad" testID="pl-p" />
              </View>
              <View style={{ flexGrow: 3, flexBasis: 180 }}>
                <Input label={`String w in L (${language.alphabet === 'a' ? 'only a' : 'a and b'}, up to 24 letters)`} value={w} onChangeText={setW} autoCapitalize="none" autoCorrect={false} testID="pl-w" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID="pl-line">
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every split, one at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`w = ${showPumpString(split.x + split.y + split.z)} split as x = ${showPumpString(split.x)}, y = ${showPumpString(split.y)}, z = ${showPumpString(split.z)}. Pumped with i = ${shownI}: ${showPumpString(split.x + split.y.repeat(shownI) + split.z)}.`}
            >
              <SplitPicture split={split} i={shownI} width={width} colors={colors} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={colors.x} mark="▢" label="x" />
              <LegendItem color={colors.y} mark="▢" label="y (repeated i times)" />
              <LegendItem color={colors.z} mark="▢" label="z" />
            </Row>
            <StepControls s={s} note={`Split ${s.index + 1}: ${split.note}`} />
            <MonoTable
              label="All splits and the i that breaks each one"
              header={['x', 'y', 'z', 'Breaks at']}
              rows={r.splits.map((x) => [showPumpString(x.x), showPumpString(x.y), showPumpString(x.z), x.breakI === null ? 'never' : `i = ${x.breakI}`])}
              testID="pl-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'If L is regular, some p works: every w in L with |w| ≥ p splits as xyz with |xy| ≤ p and |y| ≥ 1, and xyⁱz is in L for every i ≥ 0.'}</T>
            <T variant="small">{'To prove L is not regular you must beat EVERY p and EVERY split: choose w in terms of p, and for each allowed split find one i (often 0 or 2) that leaves L.'}</T>
            <T variant="small">{'The lemma only proves languages are NOT regular. A language that passes it may still be non-regular; regular ones always pass once p is large enough.'}</T>
            <T variant="caption" tone="faint">
              {`This lab checks one p and one w at a time and tries i = 0, 2, 3, … up to |w| + 1, which is enough for these languages. A real proof argues for all p at once. Strings are limited to 24 letters.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pumping" />
      </Stack>
    </Screen>
  );
}
