import { UNIT_CATEGORIES, convertUnit, formatNumber, temperatureProblem } from '@learnivo/shared';
import * as Clipboard from 'expo-clipboard';
import { Calculator, Copy } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Card, Chip, IconButton, Input, Row, Screen, SectionHeader, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Unit converter (ADR-153): one value shown in every unit of a category; offline. */
export default function UnitsScreen() {
  const { c } = useTheme();
  const [catId, setCatId] = useState('length');
  const cat = UNIT_CATEGORIES.find((x) => x.id === catId) ?? UNIT_CATEGORIES[0]!;
  const [fromId, setFromId] = useState(cat.units[0]!.id);
  const [text, setText] = useState('1');

  const from = cat.units.find((x) => x.id === fromId) ?? cat.units[0]!;
  const cleaned = text.replace(/,/g, '').replace(/\s/g, '').replace('−', '-');
  const value = cleaned === '' ? null : Number(cleaned);
  const valid = value !== null && Number.isFinite(value);
  const problem = valid && cat.id === 'temperature' ? temperatureProblem(value, from.id) : null;

  const pickCategory = (id: string) => {
    const next = UNIT_CATEGORIES.find((x) => x.id === id)!;
    setCatId(id);
    setFromId(next.units[0]!.id);
  };

  return (
    <Screen title="Unit converter" subtitle="Engineering units, worked out on your device" back>
      <Card>
        <T variant="smallStrong">Quantity</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {UNIT_CATEGORIES.map((x) => (
            <Chip key={x.id} label={x.label} selected={x.id === cat.id} onPress={() => pickCategory(x.id)} testID={`units-cat-${x.id}`} />
          ))}
        </View>
        <Input
          label="Value"
          value={text}
          onChangeText={setText}
          keyboardType="numbers-and-punctuation"
          inputMode="decimal"
          autoCorrect={false}
          error={text.trim() && !valid ? 'Type a number, such as 2.5 or 1e-3.' : problem}
          testID="units-value"
        />
        <T variant="smallStrong">From</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {cat.units.map((x) => (
            <Chip key={x.id} label={x.symbol} selected={x.id === from.id} onPress={() => setFromId(x.id)} testID={`units-from-${x.id}`} />
          ))}
        </View>
      </Card>

      <SectionHeader title={valid ? `${formatNumber(value)} ${from.symbol} is` : 'Results'} />
      <Card testID="units-results">
        {valid && !problem ? (
          cat.units
            .filter((x) => x.id !== from.id)
            .map((x) => {
              const out = convertUnit(value, cat.id, from.id, x.id)!;
              const shown = formatNumber(out);
              return (
                <Row key={x.id} style={{ justifyContent: 'space-between', minHeight: 44 }} testID={`units-row-${x.id}`}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" selectable>
                      {shown} {x.symbol}
                    </T>
                    <T variant="caption" tone="muted">
                      {x.label}
                    </T>
                  </View>
                  <IconButton
                    icon={Copy}
                    label={`Copy ${shown} ${x.symbol}`}
                    size={17}
                    tone="muted"
                    onPress={async () => {
                      await Clipboard.setStringAsync(`${shown.replace(' × 10^', 'e')} ${x.symbol}`);
                      toast('Copied');
                    }}
                  />
                </Row>
              );
            })
        ) : (
          <T variant="small" tone="muted">
            {problem ?? 'Type a value to see it in every unit.'}
          </T>
        )}
      </Card>
      {cat.id === 'data' ? (
        <T variant="caption" tone="muted">
          KB, MB and GB here are powers of 1000; KiB, MiB and GiB are powers of 1024. Operating systems and storage makers don’t always agree on which they mean.
        </T>
      ) : null}
      <Row>
        <Calculator size={16} color={c.textMuted} />
        <T variant="small" tone="accent" onPress={() => router.push('/calculator')} accessibilityRole="link" style={{ minHeight: 44, textAlignVertical: 'center', paddingVertical: 12 }}>
          Open the calculator
        </T>
      </Row>
    </Screen>
  );
}
