import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { BASE_NAME, convertBase, fromTwosComplement, ieee754Single, twosComplement, type Base } from '@learnivo/shared';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

type Mode = 'convert' | 'twos' | 'ieee';
const MODES: { value: Mode; label: string }[] = [
  { value: 'convert', label: 'Convert bases' },
  { value: 'twos', label: 'Two’s complement' },
  { value: 'ieee', label: 'IEEE 754 float' },
];
const BASES: Base[] = [2, 8, 10, 16];
const WIDTHS = [4, 8, 16, 32];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function Steps({ steps }: { steps: string[] }) {
  return (
    <Card>
      <Stack gap={space.xs}>
        <T variant="h3">Working</T>
        {steps.map((s, i) => (
          <T key={i} variant="small" testID="num-step">
            {s}
          </T>
        ))}
      </Stack>
    </Card>
  );
}

function Field({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={{ minWidth: 130, flexGrow: 1 }}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="mono" testID={testID} selectable>
        {value}
      </T>
    </View>
  );
}

function Convert() {
  const [text, setText] = useState('25.375');
  const [from, setFrom] = useState<Base>(10);
  const [to, setTo] = useState<Base>(2);
  const r = useMemo(() => convertBase(text, from, to), [text, from, to]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Input label={`Number in ${BASE_NAME[from]}`} value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} error={r.error} testID="num-input" />
          <T variant="caption" tone="muted">
            From
          </T>
          <Row wrap gap={space.xs}>
            {BASES.map((b) => (
              <Chip key={b} label={`${cap(BASE_NAME[b])} (${b})`} selected={from === b} onPress={() => setFrom(b)} testID={`num-from-${b}`} />
            ))}
          </Row>
          <T variant="caption" tone="muted">
            To
          </T>
          <Row wrap gap={space.xs}>
            {BASES.map((b) => (
              <Chip key={b} label={`${cap(BASE_NAME[b])} (${b})`} selected={to === b} onPress={() => setTo(b)} testID={`num-to-${b}`} />
            ))}
          </Row>
        </Stack>
      </Card>
      {r.result ? (
        <>
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="caption" tone="muted">
                In {BASE_NAME[to]}
              </T>
              <T variant="h2" testID="num-answer" selectable accessibilityLiveRegion="polite">
                {r.result.values[to]}
              </T>
              <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
                {BASES.filter((b) => b !== to).map((b) => (
                  <Field key={b} label={cap(BASE_NAME[b])} value={r.result!.values[b]} testID={`num-value-${b}`} />
                ))}
              </Row>
              {Object.values(r.result.values).some((v) => v.endsWith('…')) ? (
                <T variant="caption" tone="faint">
                  … means the fraction does not end in that base; 12 digits are shown.
                </T>
              ) : null}
            </Stack>
          </Card>
          <Steps steps={r.result.steps} />
        </>
      ) : null}
    </>
  );
}

function Twos() {
  const [text, setText] = useState('-37');
  const [width, setWidth] = useState(8);
  const [pattern, setPattern] = useState('1101 1011');
  const valid = /^\s*[-+−]?\d+\s*$/.test(text);
  const r = useMemo(() => (valid ? twosComplement(Number(text.replace('−', '-')), width) : { error: 'Write a whole number, such as -37.' }), [text, width, valid]);
  const back = useMemo(() => fromTwosComplement(pattern), [pattern]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Input label="Whole number (decimal)" value={text} onChangeText={setText} keyboardType="numbers-and-punctuation" error={r.error} testID="twos-input" />
          <Row wrap gap={space.xs}>
            {WIDTHS.map((w) => (
              <Chip key={w} label={`${w} bits`} selected={width === w} onPress={() => setWidth(w)} testID={`twos-width-${w}`} />
            ))}
          </Row>
        </Stack>
      </Card>
      {'result' in r && r.result ? (
        <>
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="caption" tone="muted">
                Two’s complement, {width} bits
              </T>
              <T variant="h2" testID="twos-bits" selectable accessibilityLiveRegion="polite">
                {r.result.bits}
              </T>
              <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
                <Field label="Hexadecimal" value={r.result.hex} testID="twos-hex" />
                <Field label="One’s complement" value={r.result.onesComplement ?? 'cannot hold this value'} />
                <Field label="Sign and magnitude" value={r.result.signMagnitude ?? 'cannot hold this value'} />
              </Row>
              <T variant="small" tone="muted">
                {width} bits hold {r.result.min.toLocaleString('en-US')} to {r.result.max.toLocaleString('en-US')} in two’s complement.
              </T>
            </Stack>
          </Card>
          <Steps steps={r.result.steps} />
        </>
      ) : null}
      <Card>
        <Stack gap={space.sm}>
          <T variant="h3">Read a bit pattern</T>
          <Input label="Two’s-complement bits" value={pattern} onChangeText={setPattern} keyboardType="number-pad" error={back.error} testID="twos-pattern" />
          {back.steps ? (
            <>
              <T variant="bodyStrong" testID="twos-value">
                Value: {back.value}
              </T>
              {back.steps.map((s, i) => (
                <T key={i} variant="small">
                  {s}
                </T>
              ))}
            </>
          ) : null}
        </Stack>
      </Card>
    </>
  );
}

function Ieee() {
  const { c } = useTheme();
  const [text, setText] = useState('-5.75');
  const valid = /^\s*[-+−]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(text);
  const r = useMemo(() => (valid ? ieee754Single(Number(text.replace('−', '-'))) : null), [text, valid]);
  const part = (label: string, bits: string, color: string, testID: string) => (
    <View style={{ borderLeftWidth: 3, borderLeftColor: color, paddingLeft: space.sm }}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="mono" testID={testID} selectable>
        {bits}
      </T>
    </View>
  );
  return (
    <>
      <Card>
        <Input label="Decimal number" value={text} onChangeText={setText} keyboardType="numbers-and-punctuation" error={valid ? null : 'Write a number such as -5.75 or 0.1.'} testID="ieee-input" />
      </Card>
      {r ? (
        <>
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="caption" tone="muted">
                Single precision (32 bits), in hexadecimal
              </T>
              <T variant="h2" testID="ieee-hex" selectable accessibilityLiveRegion="polite">
                0x{r.hex}
              </T>
              <Row wrap gap={space.md} style={{ alignItems: 'flex-start' }}>
                {part('Sign (1 bit)', r.sign, c.warning, 'ieee-sign')}
                {part('Exponent (8 bits)', r.exponent, c.secondary, 'ieee-exponent')}
                {part('Fraction (23 bits)', r.mantissa, c.accent, 'ieee-mantissa')}
              </Row>
              {r.exact ? null : (
                <T variant="small" tone="muted" testID="ieee-stored">
                  Stored value: {String(r.stored)} (the nearest number single precision can hold).
                </T>
              )}
            </Stack>
          </Card>
          <Steps steps={r.steps} />
        </>
      ) : null}
    </>
  );
}

export default function NumbersLab() {
  const [mode, setMode] = useState<Mode>('convert');
  return (
    <Screen title="Number systems" subtitle="Base conversion with the working, two’s complement and IEEE 754 floating point." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          {MODES.map((m) => (
            <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => setMode(m.value)} testID={`num-mode-${m.value}`} />
          ))}
        </Row>
        {mode === 'convert' ? <Convert /> : mode === 'twos' ? <Twos /> : <Ieee />}
        <PractiseLink topics="twos,base" />
      </Stack>
    </Screen>
  );
}
