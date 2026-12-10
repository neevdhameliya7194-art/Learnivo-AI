import { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { syntaxLang, tokenizeCode, type SyntaxKind } from '@learnivo/shared';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';

/**
 * Editor-style colours for code. Code always sits on the dark code background (both themes), and
 * every colour keeps at least 7:1 contrast on it, so each kind stands apart clearly.
 */
export const SYNTAX_COLORS: Record<SyntaxKind, string> = {
  plain: '#F1F5F9', // near-white: names and everything else
  keyword: '#D2A8FF', // violet: def, if, return, class
  function: '#FFD866', // gold: function names and calls
  type: '#4FE3C1', // teal: int, String, class names
  string: '#B4F28C', // lime green
  number: '#FF9E7A', // coral
  constant: '#FF9E7A', // true, null, MAX_SIZE
  comment: '#A3B1C6', // soft slate, italic
  meta: '#FF8FC8', // pink: #include, @Override
  operator: '#7FD7FF', // sky blue: = + == ->
  punctuation: '#C3CEDD', // brackets and commas
};

/** Coloured code spans, to put inside a <Text>. */
export function CodeSpans({ code, lang }: { code: string; lang?: string }) {
  const tokens = useMemo(() => tokenizeCode(code, syntaxLang(lang)), [code, lang]);
  return (
    <>
      {tokens.map((t, i) => (
        <Text key={i} style={{ color: SYNTAX_COLORS[t.kind], fontStyle: t.kind === 'comment' ? 'italic' : 'normal' }}>
          {t.text}
        </Text>
      ))}
    </>
  );
}

const CODE_TEXT: TextStyle = { fontFamily: fonts.mono, fontSize: 13, lineHeight: 20 };

/**
 * A code box that colours code as you type, like a code editor.
 * - Phones: the real text box draws its text in the background colour, and the coloured copy is
 *   drawn exactly on top (it ignores touches), so the cursor, selection and keyboard are the text
 *   box's own. (Colouring inside the text box itself, React Native's rich text input, sometimes
 *   laid lines out wrongly on Android while typing.)
 * - Web: a browser text area cannot hold colours, so it sits on top with see-through text and the
 *   coloured copy is drawn exactly underneath in the same font and spacing. That copy also sets
 *   the height, so the box grows with the code instead of scrolling.
 */
export function CodeEditor({ value, onChangeText, lang, style, ...rest }: Omit<TextInputProps, 'style' | 'multiline'> & { value: string; onChangeText: (v: string) => void; lang?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const web = Platform.OS === 'web';
  const common = {
    ...rest,
    onChangeText,
    multiline: true,
    autoCapitalize: 'none' as const,
    autoCorrect: false,
    spellCheck: false,
    onFocus: (e: Parameters<NonNullable<TextInputProps['onFocus']>>[0]) => {
      setFocused(true);
      rest.onFocus?.(e);
    },
    onBlur: (e: Parameters<NonNullable<TextInputProps['onBlur']>>[0]) => {
      setFocused(false);
      rest.onBlur?.(e);
    },
    cursorColor: c.accent,
    selectionColor: Platform.OS === 'ios' ? c.accent : `${c.accent}66`,
  };
  return (
    <View style={[styles.box, { backgroundColor: c.codeBg, borderColor: focused ? c.accent : c.border }, focused && { boxShadow: `0 0 0 3px ${c.accentSoft}` }, style]}>
      {web ? (
        <>
          <Text aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[CODE_TEXT, styles.layer]} selectable={false}>
            <CodeSpans code={value} lang={lang} />
            {/* A trailing line break keeps the coloured copy as tall as the text box when the code ends in one. */}
            {'\n'}
          </Text>
          <TextInput {...common} value={value} style={[CODE_TEXT, styles.layer, styles.over, { color: value ? 'transparent' : c.text }, { caretColor: c.accent, outlineStyle: 'none', resize: 'none', overflow: 'hidden' } as object]} />
        </>
      ) : (
        <>
          <TextInput {...common} value={value} textBreakStrategy="simple" style={[CODE_TEXT, styles.layer, { color: value ? c.codeBg : SYNTAX_COLORS.plain }]} />
          <Text pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" textBreakStrategy="simple" style={[CODE_TEXT, styles.layer, styles.over]}>
            <CodeSpans code={value} lang={lang} />
          </Text>
        </>
      )}
    </View>
  );
}

const PAD = space.md;
const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.lg, minHeight: 200, overflow: 'hidden' },
  layer: { padding: PAD, margin: 0, minHeight: 200, includeFontPadding: false, textAlignVertical: 'top', ...(Platform.OS === 'web' ? ({ whiteSpace: 'pre-wrap', overflowWrap: 'break-word', wordBreak: 'normal', tabSize: 4 } as object) : null) },
  // The coloured copy sets the box's height; the text box covers it exactly, so it never scrolls.
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});
