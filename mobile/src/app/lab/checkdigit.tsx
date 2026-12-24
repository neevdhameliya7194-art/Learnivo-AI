import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { CHECK_SCHEME_NAMES, parseCheckdigit, solveCheckdigit, type CheckResult, type CheckScheme } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SCHEMES: CheckScheme[] = ['luhn', 'isbn10', 'isbn13'];

const EXAMPLES: { label: string; scheme: CheckScheme; number: string }[] = [
  { label: 'Luhn, passes', scheme: 'luhn', number: '7992 7398 713' },
  { label: 'ISBN-13', scheme: 'isbn13', number: '978-0-306-40615-7' },
  { label: 'ISBN-10 with X', scheme: 'isbn10', number: '0-8044-2957-X' },
  { label: 'Luhn blind spot', scheme: 'luhn', number: '10900' },
];

const ROW_H = 66;

function Cells({ r, width }: { r: CheckResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const n = r.cells.length;
  const perRow = n <= 10 ? n : Math.ceil(n / 2);
  const cell = Math.min(40, Math.floor(w / perRow));
  const rows = Math.ceil(n / perRow);
  const left = (w - cell * perRow) / 2;
  return (
    <Svg width={w} height={rows * ROW_H}>
      {r.cells.map((x, i) => {
        const cx = left + (i % perRow) * cell;
        const cy = Math.floor(i / perRow) * ROW_H + 2;
        return (
          <G key={x.pos}>
            <Rect x={cx + 1.5} y={cy} width={cell - 3} height={26} rx={5} fill={c.accent} fillOpacity={x.weight > 1 ? 0.2 : 0} stroke={x.isCheck ? c.secondary : c.border} strokeWidth={x.isCheck ? 2.5 : 1} />
            <SvgText x={cx + cell / 2} y={cy + 18} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x.shown}
            </SvgText>
            <SvgText x={cx + cell / 2} y={cy + 39} fontSize={10} textAnchor="middle" fill={c.textMuted}>
              {`×${x.weight}`}
            </SvgText>
            <SvgText x={cx + cell / 2} y={cy + 55} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(x.term)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function CheckDigitLab() {
  const { c } = useTheme();
  const [scheme, setScheme] = useState<CheckScheme>(EXAMPLES[0]!.scheme);
  const [number, setNumber] = useState(EXAMPLES[0]!.number);
  const [width, setWidth] = useState(320);
  const parsed = parseCheckdigit(scheme, number);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CheckResult>(() => solveCheckdigit(parseCheckdigit(EXAMPLES[0]!.scheme, EXAMPLES[0]!.number).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCheckdigit(parsed.values));
  const r = last;
  const typed = r.cells[r.cells.length - 1]!.shown;

  return (
    <Screen title="Check digits" subtitle="One extra digit that catches typing mistakes: the Luhn rule and the two ISBN rules, with every weight shown." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={scheme === e.scheme && number === e.number}
                  onPress={() => {
                    setScheme(e.scheme);
                    setNumber(e.number);
                  }}
                  testID={`cd-example-${i}`}
                />
              ))}
            </Row>
            <T variant="caption" tone="muted">
              Rule
            </T>
            <Row wrap gap={space.xs}>
              {SCHEMES.map((sc) => (
                <Chip key={sc} label={CHECK_SCHEME_NAMES[sc]} selected={scheme === sc} onPress={() => setScheme(sc)} testID={`cd-scheme-${sc}`} />
              ))}
            </Row>
            <Input label="Number, check digit last (spaces and hyphens are ignored)" value={number} onChangeText={setNumber} autoCapitalize="characters" autoCorrect={false} testID="cd-number" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Results"
              header={['Quantity', 'Value']}
              rows={[
                ['Rule', CHECK_SCHEME_NAMES[r.input.scheme]],
                ['Weighted sum', String(r.sum)],
                [`Remainder mod ${r.modulus}`, String(r.remainder)],
                ['Check digit typed', typed],
                ['Check digit needed', r.expectedShown],
                ['Neighbour swaps missed', `${r.missed.length} of ${r.swaps}`],
              ]}
              testID="cd-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Digit, weight and what it adds</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The digits of ${r.number} with weights ${r.cells.map((x) => x.weight).join(', ')}. They add ${r.cells.map((x) => x.term).join(', ')}, a total of ${r.sum}.`}
              style={{ alignItems: 'center' }}
            >
              <Cells r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="×" label={r.input.scheme === 'luhn' ? 'Doubled digit' : 'Weight above 1'} />
              <LegendItem color={c.secondary} mark="□" label="Check digit (outlined)" />
            </Row>
            <T variant="caption" tone="faint">
              Top: the digit. Middle: its weight. Bottom: what it adds to the sum.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Worked out</T>
            {r.steps.map((line, i) => (
              <T key={i} variant="small" testID={`cd-step-${i}`}>
                {`${i + 1}. ${line}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A check digit is chosen so that a weighted sum of all the digits is a multiple of the modulus. Change any one digit and the sum moves off that multiple, so all three rules catch every single wrong digit.'}</T>
            <T variant="small">{'Swapping two neighbours is harder. Luhn misses only 09 ↔ 90. ISBN-13 misses any pair that differs by 5 (such as 1 and 6). ISBN-10 works mod 11, a prime, with all weights different, so it catches every swap; the price is the extra symbol X for ten.'}</T>
            <T variant="caption" tone="faint">
              {'Passing the check only means the digits are consistent. It does not show that a card, an account or a book exists, and it gives no security: anyone can compute a check digit. Card length and prefix rules, ISBN hyphen positions and other schemes (Verhoeff, Damm, UPC, IBAN) are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="checkdigit" />
      </Stack>
    </Screen>
  );
}
