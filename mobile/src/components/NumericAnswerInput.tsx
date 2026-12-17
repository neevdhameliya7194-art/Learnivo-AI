import { Platform } from 'react-native';
import { Input } from '@/components/ui/core';

/**
 * Answer box for a numerical-value question (JEE Main "Section B" style). Phones get a number
 * keyboard that still has a minus sign and a decimal point; the screen's keyboard avoider keeps the
 * box visible above it. Parsing and checking happen in packages/shared/src/quiz.ts (checkNumeric).
 */
export function NumericAnswerInput({
  value,
  onChangeText,
  onSubmit,
  unit,
  error,
  hint,
  disabled,
  testID,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  unit?: string;
  error?: string | null;
  hint?: string;
  disabled?: boolean;
  testID?: string;
}) {
  const label = unit ? `Your answer (in ${unit})` : 'Your answer';
  return (
    <Input
      label={label}
      accessibilityLabel={`${label}. Numerical answer: type a number.`}
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmit}
      placeholder="Type a number, e.g. 12 or −2.5"
      // iOS's decimal pad has no minus sign, so it gets the numbers-and-punctuation keyboard.
      keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : Platform.OS === 'android' ? 'numeric' : 'default'}
      autoCorrect={false}
      autoCapitalize="none"
      autoComplete="off"
      returnKeyType="done"
      maxLength={40}
      editable={!disabled}
      error={error}
      hint={hint ?? 'Decimals and a minus sign are fine. Fractions like 3/4 work too.'}
      style={{ minHeight: 48 }}
      testID={testID}
    />
  );
}
