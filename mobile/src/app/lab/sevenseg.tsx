import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseSevenSeg, sevenSegDigit, solveSevenSeg, SEVENSEG_NAMES, type SegName, type SevenSegInput, type SevenSegResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Options = Omit<SevenSegInput, 'code'>;

const STD: Options = { tail6: true, tail7: false, tail9: true, activeLow: false, dontCares: true };
const EXAMPLES: { label: string; opts: Options; code: string }[] = [
  { label: 'Textbook decoder', opts: STD, code: '0110' },
  { label: 'Common anode', opts: { ...STD, activeLow: true }, code: '0010' },
  { label: "No don't-cares", opts: { ...STD, dontCares: false }, code: '1001' },
  { label: 'Invalid code 1111', opts: STD, code: '1111' },
];

/** Where each segment sits in a 66 × 119 digit. */
const SEG_BOX: Record<SegName, [number, number, number, number]> = {
  a: [8, 0, 50, 9],
  b: [57, 8, 9, 48],
  c: [57, 63, 9, 48],
  d: [8, 110, 50, 9],
  e: [0, 63, 9, 48],
  f: [0, 8, 9, 48],
  g: [8, 55, 50, 9],
};

function Digit({ lit, x, y }: { lit: SegName[]; x: number; y: number }) {
  const { c } = useTheme();
  return (
    <G>
      {SEVENSEG_NAMES.map((s) => {
        const [sx, sy, w, h] = SEG_BOX[s];
        const on = lit.includes(s);
        return (
          <G key={s}>
            <Rect x={x + sx} y={y + sy} width={w} height={h} rx={3} fill={on ? c.accent : c.text} fillOpacity={on ? 1 : 0.08} stroke={on ? c.accent : c.border} strokeWidth={1} />
            {on ? null : (
              <SvgText x={x + sx + w / 2} y={y + sy + h / 2 + 3.5} fontSize={9} textAnchor="middle" fill={c.text}>
                {s}
              </SvgText>
            )}
          </G>
        );
      })}
    </G>
  );
}

/** The display for the chosen code, and the ten digits as this decoder draws them. */
function Display({ r, width }: { r: SevenSegResult; width: number }) {
  const { c } = useTheme();
  const small = Math.min(1, (width - 20) / (10 * 40));
  return (
    <Svg width={width} height={210}>
      <Digit lit={r.shown} x={20} y={10} />
      <SvgText x={100} y={40} fontSize={12} fontWeight="700" fill={c.text}>
        {`Input ${r.input.code.toString(2).padStart(4, '0')}`}
      </SvgText>
      <SvgText x={100} y={58} fontSize={11} fill={c.text}>
        {r.shown.length ? `lit: ${r.shown.join(' ')}` : 'blank'}
      </SvgText>
      <SvgText x={100} y={76} fontSize={11} fill={c.text}>
        {r.input.code <= 9 ? `digit ${r.input.code}` : r.shownDigit === null ? 'not a digit' : `looks like ${r.shownDigit}`}
      </SvgText>
      <G transform={`translate(10, 150) scale(${0.42 * small})`}>
        {Array.from({ length: 10 }, (_, d) => (
          <Digit key={d} lit={sevenSegDigit(d, r.input)} x={d * 95} y={0} />
        ))}
      </G>
    </Svg>
  );
}

/** The truth table the outputs are minimised from, with the chosen code's row marked. */
function Table({ r, width }: { r: SevenSegResult; width: number }) {
  const { c } = useTheme();
  const codeW = 46;
  const digW = 26;
  const segW = Math.max(22, Math.min(30, (width - codeW - digW - 4) / 7));
  const rowH = 17;
  const top = 18;
  return (
    <Svg width={width} height={top + 16 * rowH + 4}>
      <SvgText x={codeW / 2} y={12} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        ABCD
      </SvgText>
      <SvgText x={codeW + digW / 2} y={12} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        #
      </SvgText>
      {SEVENSEG_NAMES.map((s, j) => (
        <SvgText key={s} x={codeW + digW + j * segW + segW / 2} y={12} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          {r.input.activeLow ? `${s}'` : s}
        </SvgText>
      ))}
      {Array.from({ length: 16 }, (_, v) => {
        const y = top + v * rowH;
        return (
          <G key={v}>
            {v === r.input.code ? <Rect x={0} y={y} width={codeW + digW + 7 * segW} height={rowH} fill={c.accent} fillOpacity={0.18} /> : null}
            <SvgText x={codeW / 2} y={y + 12} fontSize={10} textAnchor="middle" fill={c.text}>
              {v.toString(2).padStart(4, '0')}
            </SvgText>
            <SvgText x={codeW + digW / 2} y={y + 12} fontSize={10} textAnchor="middle" fill={c.text}>
              {v <= 9 ? String(v) : '–'}
            </SvgText>
            {r.segs.map((s, j) => {
              const dc = s.dontCares.includes(v);
              const one = s.minterms.includes(v);
              const x = codeW + digW + j * segW;
              return (
                <G key={s.seg}>
                  {one ? <Rect x={x + 2} y={y + 1} width={segW - 4} height={rowH - 2} rx={2} fill={c.secondary} fillOpacity={0.2} /> : null}
                  <SvgText x={x + segW / 2} y={y + 12} fontSize={10} textAnchor="middle" fill={c.text}>
                    {dc ? 'X' : one ? '1' : '0'}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SevenSegLab() {
  const { c } = useTheme();
  const [opts, setOpts] = useState<Options>(STD);
  const [code, setCode] = useState('0110');
  const [width, setWidth] = useState(320);
  const parsed = parseSevenSeg(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SevenSegResult>(() => solveSevenSeg({ ...STD, code: 6 }));
  const want: SevenSegInput | null = parsed.values === undefined ? null : { ...opts, code: parsed.values };
  const optsChanged = JSON.stringify({ ...last.input, code: 0 }) !== JSON.stringify({ ...opts, code: 0 });
  if (want && JSON.stringify(want) !== JSON.stringify(last.input)) setLast(solveSevenSeg(want));
  else if (!want && optsChanged) setLast(solveSevenSeg({ ...opts, code: last.input.code }));
  const r = last;
  const toggle = (k: keyof Options) => setOpts({ ...opts, [k]: !opts[k] });

  return (
    <Screen title="Seven-segment decoder" subtitle="BCD in, segments a–g out: the truth table, each segment's minimal sum of products, and what invalid codes show." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={JSON.stringify(opts) === JSON.stringify(e.opts) && code === e.code}
                  onPress={() => {
                    setOpts(e.opts);
                    setCode(e.code);
                  }}
                  testID={`ss-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Common cathode (active-high)" selected={!opts.activeLow} onPress={() => setOpts({ ...opts, activeLow: false })} testID="ss-cathode" />
              <Chip label="Common anode (active-low)" selected={opts.activeLow} onPress={() => setOpts({ ...opts, activeLow: true })} testID="ss-anode" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="1010–1111 don't care" selected={opts.dontCares} onPress={() => setOpts({ ...opts, dontCares: true })} testID="ss-dc-on" />
              <Chip label="1010–1111 blank" selected={!opts.dontCares} onPress={() => setOpts({ ...opts, dontCares: false })} testID="ss-dc-off" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="6 with top bar" selected={opts.tail6} onPress={() => toggle('tail6')} testID="ss-tail6" />
              <Chip label="7 with side bar" selected={opts.tail7} onPress={() => toggle('tail7')} testID="ss-tail7" />
              <Chip label="9 with bottom bar" selected={opts.tail9} onPress={() => toggle('tail9')} testID="ss-tail9" />
            </Row>
            <Input label="Input code A B C D (or 0 to 15)" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} testID="ss-code" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ss-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ss-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ss-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The display</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Input ${r.input.code.toString(2).padStart(4, '0')}: ${r.shown.length ? `segments ${r.shown.join(' ')} lit` : 'display blank'}.`}
            >
              <Display r={r} width={width} />
            </View>
            <T variant="h3">Truth table</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Truth table of the ${r.input.activeLow ? 'active-low' : 'active-high'} outputs for codes 0000 to 1111.`}>
              <Table r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▬" label="Lit segment" />
              <LegendItem color={c.secondary} mark="▮" label="Output 1" />
              <LegendItem color={c.text} mark="X" label="Don't care" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each segment is its own 4-input function. Treating the six unused codes 1010–1111 as don\'t-cares gives much smaller equations (42 literals for the usual decoder).'}</T>
            <T variant="small">{'A common-anode display lights a segment when its output is 0, so each output is the complement: minimise the digits where the segment is dark.'}</T>
            <T variant="small">{'Don\'t-cares are a promise that the code never arrives. If it does, the minimised circuit lights whatever its equations give, often a meaningless shape.'}</T>
            <T variant="caption" tone="faint">
              {'Inputs in 8421 BCD with A the most significant bit; equations are minimal sums of products (fewest terms, then fewest literals) from the Quine–McCluskey method, one of possibly several equally small answers. Shared gates between outputs are not counted.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sevenseg" />
      </Stack>
    </Screen>
  );
}
