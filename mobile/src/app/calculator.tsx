import { CALC_CONSTANTS, CALC_FUNCTIONS, CalcError, calculate, engineering, formatNumber, type AngleMode } from '@learnivo/shared';
import { router } from 'expo-router';
import { Calculator as CalcIcon, Copy, Delete, Equal, Ruler, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { create } from 'zustand';
import { Button, Card, Chip, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import * as Clipboard from 'expo-clipboard';

interface Entry {
  expr: string;
  value: number;
  mode: AngleMode;
}

/** Kept while the app is open, so leaving the screen and coming back keeps the work. */
const useCalc = create<{ input: string; mode: AngleMode; history: Entry[] }>(() => ({ input: '', mode: 'deg', history: [] }));

const KEYS = ['7', '8', '9', '/', '(', ')', '4', '5', '6', '*', '^', '!', '1', '2', '3', '-', 'sqrt(', 'pi', '0', '.', ',', '+', 'ans', 'e'];
const FUNC_KEYS = ['sin(', 'cos(', 'tan(', 'asin(', 'acos(', 'atan(', 'ln(', 'log(', 'exp(', 'nCr(', 'nPr(', 'abs('];

const engText = (x: number) => {
  const eng = engineering(x);
  if (!eng || eng.exponent === 0) return null;
  return `${eng.mantissa} × 10^${eng.exponent}${eng.prefix ? ` (${eng.mantissa} ${eng.prefix})` : ''}`;
};

/** Scientific calculator (ADR-152): parsed, never evaluated as code; works offline. */
export default function CalculatorScreen() {
  const { c } = useTheme();
  const { input, mode, history } = useCalc();
  const set = (s: Partial<{ input: string; mode: AngleMode; history: Entry[] }>) => useCalc.setState(s);
  const ans = history[0]?.value;

  // Live preview; an unfinished expression simply shows nothing until "=".
  const preview = useMemo(() => {
    if (!input.trim()) return null;
    try {
      return calculate(input, { mode, ans });
    } catch {
      return null;
    }
  }, [input, mode, ans]);
  const [error, setError] = useState<string | null>(null);

  const insert = (k: string) => {
    setError(null);
    set({ input: input + k });
  };
  const submit = () => {
    try {
      const value = calculate(input, { mode, ans });
      set({ history: [{ expr: input.trim(), value, mode }, ...history].slice(0, 30), input: '' });
      setError(null);
    } catch (e) {
      setError(e instanceof CalcError ? e.message : 'That expression could not be worked out.');
    }
  };
  const copy = async (x: number) => {
    await Clipboard.setStringAsync(formatNumber(x).replace(' × 10^', 'e'));
    toast('Copied');
  };

  return (
    <Screen title="Calculator" subtitle="Scientific, with engineering notation and constants" back>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row>
            <Chip label="Degrees" selected={mode === 'deg'} onPress={() => set({ mode: 'deg' })} testID="calc-deg" />
            <Chip label="Radians" selected={mode === 'rad'} onPress={() => set({ mode: 'rad' })} testID="calc-rad" />
          </Row>
          <IconButton icon={Delete} label="Delete last character" onPress={() => set({ input: input.slice(0, -1) })} />
        </Row>
        <Input
          value={input}
          onChangeText={(t) => {
            setError(null);
            set({ input: t });
          }}
          onSubmitEditing={submit}
          placeholder="e.g. 2 sin(30) + sqrt(16)"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          accessibilityLabel="Expression"
          error={error}
          testID="calc-input"
          style={{ fontFamily: 'monospace', fontSize: 18 }}
        />
        <View accessibilityLiveRegion="polite">
          <T variant="h2" testID="calc-preview" style={{ textAlign: 'right', minHeight: 30 }}>
            {preview !== null ? `= ${formatNumber(preview)}` : ' '}
          </T>
          {preview !== null && engText(preview) ? (
            <T variant="small" tone="muted" style={{ textAlign: 'right' }}>
              {engText(preview)}
            </T>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {FUNC_KEYS.map((k) => (
            <Key key={k} label={k.replace('(', '')} onPress={() => insert(k)} small />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {KEYS.map((k) => (
            <Key key={k} label={k === 'sqrt(' ? '√' : k === 'pi' ? 'π' : k === '*' ? '×' : k === '/' ? '÷' : k} onPress={() => insert(k)} />
          ))}
        </View>
        <Row>
          <Button title="Clear" icon={Trash2} variant="secondary" onPress={() => { set({ input: '' }); setError(null); }} style={{ flex: 1 }} />
          <Button title="Equals" icon={Equal} onPress={submit} disabled={!input.trim()} style={{ flex: 2 }} testID="calc-equals" />
        </Row>
      </Card>

      {history.length ? (
        <>
          <SectionHeader title="History" action="Clear" onAction={() => set({ history: [] })} />
          <Stack gap={space.sm} testID="calc-history">
            {history.map((h, i) => (
              <Card key={`${i}-${h.expr}`} testID="calc-entry">
                <Pressable accessibilityRole="button" accessibilityLabel={`Use ${h.expr} again`} onPress={() => set({ input: h.expr })} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T variant="small" tone="muted" style={{ fontFamily: 'monospace' }}>
                    {h.expr} {h.mode === 'rad' ? '(radians)' : ''}
                  </T>
                </Pressable>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">= {formatNumber(h.value)}</T>
                    {engText(h.value) ? (
                      <T variant="caption" tone="muted">
                        {engText(h.value)}
                      </T>
                    ) : null}
                  </View>
                  <IconButton icon={Copy} label="Copy answer" size={17} onPress={() => void copy(h.value)} />
                </Row>
              </Card>
            ))}
          </Stack>
          <T variant="caption" tone="faint">
            “ans” is the latest answer. History stays until you close the app.
          </T>
        </>
      ) : null}

      <Button title="Unit converter" icon={Ruler} variant="ghost" onPress={() => router.push('/units')} testID="open-units" style={{ alignSelf: 'flex-start' }} />
      <SectionHeader title="Constants (SI units)" />
      <Card>
        {CALC_CONSTANTS.map((k) => (
          <Pressable key={k.name} accessibilityRole="button" accessibilityLabel={`Insert ${k.label}`} onPress={() => insert(k.name)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="smallStrong" style={{ fontFamily: 'monospace' }}>
                {k.name}
              </T>
              <T variant="small" tone="muted" style={{ flex: 1, marginHorizontal: space.sm }}>
                {k.label}
              </T>
              <T variant="small">
                {formatNumber(k.value)} {k.unit}
              </T>
            </Row>
          </Pressable>
        ))}
      </Card>

      <SectionHeader title="Functions" />
      <Card>
        <Row style={{ marginBottom: space.xs }}>
          <CalcIcon size={16} color={c.textMuted} />
          <T variant="small" tone="muted">
            Also: 5! (factorial), 50% (= 0.5), 2pi (multiplies), 1.5e3, ×, ÷, √, ².
          </T>
        </Row>
        {CALC_FUNCTIONS.map((f) => (
          <T key={f.name} variant="small">
            <T variant="smallStrong" style={{ fontFamily: 'monospace' }}>
              {f.name}({f.args})
            </T>{' '}
            — {f.desc}
          </T>
        ))}
      </Card>
    </Screen>
  );
}

function Key({ label, onPress, small }: { label: string; onPress: () => void; small?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Insert ${label}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexBasis: small ? '23%' : '15%',
        flexGrow: 1,
        minHeight: 48,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? c.accentSoft : c.cardAlt,
        borderWidth: 1,
        borderColor: c.border,
      })}
    >
      <T variant={small ? 'smallStrong' : 'bodyStrong'}>{label}</T>
    </Pressable>
  );
}
