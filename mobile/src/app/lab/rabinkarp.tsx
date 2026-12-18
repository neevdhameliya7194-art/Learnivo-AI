import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { RABINKARP_CODINGS, RABINKARP_EXAMPLES, parseRabinKarp, solveRabinKarp, type RabinKarpCoding, type RabinKarpResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const CELL = 22;

/** The text in boxes, wrapped into rows; under each start position, the hash of the window starting there. */
function Strip({ r, shown, width }: { r: RabinKarpResult; shown: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 640));
  const perRow = Math.max(4, Math.floor((w - 4) / CELL));
  const rows = Math.ceil(r.n / perRow);
  const block = 62;
  const h = rows * block + 4;
  const cur = r.windows[shown]!;
  const inWindow = (i: number) => i >= cur.shift && i < cur.shift + r.m;
  const done = r.windows.slice(0, shown + 1);
  const matched = (i: number) => done.some((x) => x.match && i >= x.shift && i < x.shift + r.m);
  const label = `Text ${r.input.text}. Window at shift ${cur.shift}: ${cur.window}, hash ${cur.hash}; pattern hash ${r.patternHash}. Hashes so far: ${done.map((x) => `${x.shift}:${x.hash}`).join(', ')}.`;
  return (
    <Svg width={w} height={h} accessibilityLabel={label}>
      <G>
        {[...r.input.text].map((ch, i) => {
          const x = 2 + (i % perRow) * CELL;
          const y = 2 + Math.floor(i / perRow) * block;
          const win = done[i];
          const fill = inWindow(i) ? (cur.match ? c.success : cur.hit ? c.warning : c.accent) : matched(i) ? c.success : c.card;
          const tinted = inWindow(i) || matched(i);
          return (
            <G key={i}>
              <SvgText x={x + CELL / 2} y={y + 9} fontSize={8} fill={c.text} textAnchor="middle">
                {String(i)}
              </SvgText>
              <Rect x={x + 1} y={y + 12} width={CELL - 2} height={22} rx={3} fill={fill} fillOpacity={tinted ? 0.3 : 1} stroke={inWindow(i) ? c.text : c.border} strokeWidth={inWindow(i) ? 1.5 : 1} />
              <SvgText x={x + CELL / 2} y={y + 27} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {ch === ' ' ? '␣' : ch}
              </SvgText>
              {win ? (
                <G>
                  <Rect x={x + 1} y={y + 37} width={CELL - 2} height={18} rx={3} fill={win.match ? c.success : win.hit ? c.warning : c.card} fillOpacity={win.hit ? 0.3 : 1} stroke={win.shift === cur.shift ? c.text : c.border} strokeWidth={win.shift === cur.shift ? 1.5 : 1} />
                  <SvgText x={x + CELL / 2} y={y + 50} fontSize={9} fill={c.text} textAnchor="middle">
                    {String(win.hash)}
                  </SvgText>
                </G>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (text: string, pattern: string, base: string, mod: string, coding: RabinKarpCoding) => {
  const p = parseRabinKarp(text, pattern, base, mod, coding);
  return p.values ? { r: solveRabinKarp(p.values) } : { error: p.error };
};

export default function RabinKarpLab() {
  const { c } = useTheme();
  const e0 = RABINKARP_EXAMPLES[0];
  const [text, setText] = useState<string>(e0.text);
  const [pattern, setPattern] = useState<string>(e0.pattern);
  const [base, setBase] = useState<string>(e0.base);
  const [mod, setMod] = useState<string>(e0.mod);
  const [coding, setCoding] = useState<RabinKarpCoding>(e0.coding);
  const [width, setWidth] = useState(320);
  const now = solve(text, pattern, base, mod, coding);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RabinKarpResult>(() => solve(e0.text, e0.pattern, e0.base, e0.mod, e0.coding).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.windows.length, JSON.stringify(r.input));
  const win = r.windows[s.index]!;
  const d = r.input.base;
  const q = r.input.mod;

  return (
    <Screen title="Rabin–Karp string matching" subtitle="Slide a window along the text with a rolling hash; compare characters only when the hash matches the pattern's." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RABINKARP_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && pattern === e.pattern && base === e.base && mod === e.mod && coding === e.coding}
                  onPress={() => {
                    setText(e.text);
                    setPattern(e.pattern);
                    setBase(e.base);
                    setMod(e.mod);
                    setCoding(e.coding);
                  }}
                  testID={`rk-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Character values</T>
            <Row wrap gap={space.xs}>
              {RABINKARP_CODINGS.map((k) => (
                <Chip key={k.id} label={k.label} selected={coding === k.id} onPress={() => setCoding(k.id)} testID={`rk-coding-${k.id}`} />
              ))}
            </Row>
            <Input label="Text (up to 40 characters)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="rk-text" />
            <Input label="Pattern (up to 10 characters)" value={pattern} onChangeText={setPattern} autoCapitalize="none" autoCorrect={false} testID="rk-pattern" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Base d" value={base} onChangeText={setBase} keyboardType="number-pad" testID="rk-base" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Modulus q (a prime)" value={mod} onChangeText={setMod} keyboardType="number-pad" testID="rk-mod" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="rk-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rk-hashes">
              {`Pattern hash p: ${r.patternFormula}. h = ${d}^${r.m - 1} mod ${q} = ${r.h}.`}
            </T>
            <T variant="small" testID="rk-cost">
              {`${r.windows.length} window hashes, ${r.comparisons} character comparison${r.comparisons === 1 ? '' : 's'}; the naive method makes ${r.naiveComparisons}. With hashes that look random, expect about (n − m + 1)/q = ${r.expectedSpurious} spurious hits.${r.modIsPrime ? '' : ` ${q} is not prime, so some hashes are more likely than others.`}`}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Strip r={r} shown={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="□" label="current window" />
              <LegendItem color={c.success} mark="✓" label="real match" />
              <LegendItem color={c.warning} mark="!" label="spurious hit" />
              <LegendItem color={c.border} mark="#" label="window hash, under its first character" />
            </Row>
            <T variant="small" tone="muted" testID="rk-formula">
              {win.formula}
            </T>
            <StepControls s={s} note={win.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every window</T>
            <MonoTable
              label="Window hashes"
              header={['Shift', 'Window', 'Hash', 'Result']}
              rows={r.windows.map((x) => [String(x.shift), x.window.replace(/ /g, '␣'), String(x.hash), x.match ? 'match' : x.hit ? 'spurious' : '—'])}
              testID="rk-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Read each window as a number in base d and keep it mod q. Rolling: t(s + 1) = (d·(t(s) − T[s]·h) + T[s + m]) mod q, with h = d^(m − 1) mod q, so each new hash costs O(1).'}</T>
            <T variant="small">{'Equal hashes do not prove equal strings: always compare the characters. A hit whose characters differ is a spurious hit.'}</T>
            <T variant="small">{'Expected time is O(n + m) when q is a large prime and spurious hits are rare; the worst case is O((n − m + 1)·m), when almost every window hits.'}</T>
            <T variant="caption" tone="faint">
              {'Shifts count from 0, as in CLRS. Up to 40 text and 10 pattern characters, q up to 997; real code uses a much larger prime, and a negative remainder is always brought back into 0 to q − 1.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rabinkarp" />
      </Stack>
    </Screen>
  );
}
