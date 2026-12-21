/**
 * Renders the safe Markdown AST from @learnivo/shared with native components.
 * No HTML/WebView — links are pre-sanitised to http(s)/mailto and opened
 * externally. Formulas are typeset with native views (MathView); a short inline formula
 * stays as readable Unicode text so it wraps with the sentence, while a tall one (fraction,
 * matrix, sum with limits) switches that paragraph to a word-by-word flow layout.
 */
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Check, Copy } from 'lucide-react-native';
import { createContext, memo, useContext, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { deceptiveLinkHost, inlineToPlain, isTallMath, latexToSpeech, latexToText, parseMarkdown, parseMath, type Block, type Inline } from '@learnivo/shared';
import { confirm } from './feedback';
import { CodeSpans } from './Code';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space, type } from '@/theme/tokens';
import { T } from './core';
import { MathFormula } from './MathView';

/** Formulas come from AI replies and other students' notes: never let one break the screen. */
function mathText(tex: string): string {
  try {
    return latexToText(tex);
  } catch {
    return tex;
  }
}

/** True when an inline formula needs more than one line of height. */
function tallInline(tex: string): boolean {
  try {
    return isTallMath(parseMath(tex));
  } catch {
    return false;
  }
}

function hasTall(nodes: Inline[]): boolean {
  return nodes.some((n) => (n.type === 'math' ? tallInline(n.text) : n.type === 'bold' || n.type === 'italic' || n.type === 'link' ? hasTall(n.children) : false));
}

/** The words a screen reader should hear for a run of inline content. */
function spoken(nodes: Inline[]): string {
  return nodes.map((n) => (n.type === 'math' ? latexToSpeech(n.text) : n.type === 'cite' ? `source page ${n.page}` : n.type === 'wiki' ? n.title : 'children' in n ? spoken(n.children) : n.text)).join('');
}

/** Tapping a [[Note title]] link (ADR-174); without a handler the title shows as plain text. */
const WikiPress = createContext<((title: string) => void) | undefined>(undefined);
/** Colour for maths inside this Markdown (e.g. white on a coloured flashcard); defaults to the theme's secondary. */
const MathInk = createContext<string | undefined>(undefined);

interface Props {
  source: string;
  onCitePress?: (page: number) => void;
  compact?: boolean;
  /** Checklist items become tappable; called with the item's source line (ADR-168). */
  onToggleCheck?: (line: number) => void;
  /** [[Note title]] links become tappable (ADR-174). */
  onWikiPress?: (title: string) => void;
  /** Colour for inline maths; defaults to the theme's secondary colour. */
  mathColor?: string;
}

export const Markdown = memo(function Markdown({ source, onCitePress, compact, onToggleCheck, onWikiPress, mathColor }: Props) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <WikiPress.Provider value={onWikiPress}>
      <MathInk.Provider value={mathColor}>
      <View style={{ gap: compact ? 6 : 10 }}>
        {blocks.map((b, i) => (
          <BlockView key={i} block={b} onCitePress={onCitePress} onToggleCheck={onToggleCheck} />
        ))}
      </View>
      </MathInk.Provider>
    </WikiPress.Provider>
  );
});

function BlockView({ block, onCitePress, onToggleCheck }: { block: Block; onCitePress?: (page: number) => void; onToggleCheck?: (line: number) => void }) {
  const { c } = useTheme();
  switch (block.type) {
    case 'heading': {
      const v = block.level === 1 ? 'h1' : block.level === 2 ? 'h2' : 'h3';
      return (
        <T variant={v} accessibilityRole="header" style={{ marginTop: 4 }}>
          <Inlines nodes={block.children} onCitePress={onCitePress} />
        </T>
      );
    }
    case 'paragraph':
      if (hasTall(block.children)) return <Flow nodes={block.children} onCitePress={onCitePress} />;
      return (
        <T selectable>
          <Inlines nodes={block.children} onCitePress={onCitePress} />
        </T>
      );
    case 'list':
      return (
        <View style={{ gap: 6 }}>
          {block.items.map((item, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: block.checks?.[i] != null ? 'center' : undefined }}>
              {block.checks?.[i] != null ? (
                <CheckBox checked={block.checks[i]!} label={spoken(item)} onPress={onToggleCheck && block.lines ? () => onToggleCheck(block.lines![i]!) : undefined} />
              ) : (
                <T tone="accent" style={{ minWidth: 18 }}>
                  {block.ordered ? `${i + 1}.` : '•'}
                </T>
              )}
              {hasTall(item) ? (
                <Flow nodes={item} onCitePress={onCitePress} style={{ flex: 1 }} />
              ) : (
                <T selectable style={{ flex: 1 }}>
                  <Inlines nodes={item} onCitePress={onCitePress} />
                </T>
              )}
            </View>
          ))}
        </View>
      );
    case 'quote':
      return (
        <View style={[styles.quote, { borderLeftColor: c.accent, backgroundColor: c.accentSoft }]}>
          {hasTall(block.children) ? (
            <Flow nodes={block.children} onCitePress={onCitePress} muted />
          ) : (
            <T selectable tone="muted">
              <Inlines nodes={block.children} onCitePress={onCitePress} />
            </T>
          )}
        </View>
      );
    case 'code':
      return <CodeBlock lang={block.lang} code={block.text} />;
    case 'math':
      return (
        <View style={[styles.math, { backgroundColor: c.secondarySoft }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.mathScroll}>
            <MathFormula tex={block.text} display size={18} color={c.text} />
          </ScrollView>
        </View>
      );
    case 'table':
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={[styles.table, { borderColor: c.border }]}>
            {[block.header, ...block.rows].map((row, r) => (
              <View key={r} style={[styles.tr, { borderColor: c.border, backgroundColor: r === 0 ? c.cardAlt : 'transparent' }]}>
                {row.map((cell, ci) => (
                  <View key={ci} style={[styles.td, { borderColor: c.border }]}>
                    <T variant={r === 0 ? 'smallStrong' : 'small'}>
                      <Inlines nodes={cell} onCitePress={onCitePress} />
                    </T>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    case 'hr':
      return <View style={{ height: 1, backgroundColor: c.border, marginVertical: 4 }} />;
  }
}

/**
 * Opens a link from notes, AI answers or shared group content. If its text names a different
 * website than the one it opens, ask first (security review 2026-12-10).
 */
async function openLink(text: string, href: string) {
  const real = deceptiveLinkHost(text, href);
  if (real && !(await confirm('Check this link', `The link text shows one website, but it opens ${real}. Only continue if you trust ${real}.`, `Open ${real}`))) return;
  await WebBrowser.openBrowserAsync(href);
}

function Inlines({ nodes, onCitePress, style }: { nodes: Inline[]; onCitePress?: (page: number) => void; style?: TextStyle }) {
  const { c } = useTheme();
  const onWiki = useContext(WikiPress);
  const ink = useContext(MathInk) ?? c.secondary;
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.type) {
          case 'text':
            return (
              <Text key={i} style={style}>
                {n.text}
              </Text>
            );
          case 'bold':
            return <Inlines key={i} nodes={n.children} onCitePress={onCitePress} style={{ ...style, fontFamily: fonts.bodyBold }} />;
          case 'italic':
            return <Inlines key={i} nodes={n.children} onCitePress={onCitePress} style={{ ...style, fontStyle: 'italic' }} />;
          case 'code':
            return (
              <Text key={i} style={{ fontFamily: fonts.mono, backgroundColor: c.cardAlt, color: c.accent, fontSize: 13 }}>
                {` ${n.text} `}
              </Text>
            );
          case 'math':
            return (
              <Text key={i} style={{ fontFamily: fonts.bodyMedium, color: ink }}>
                {mathText(n.text)}
              </Text>
            );
          case 'link':
            return (
              <Text key={i} accessibilityRole="link" style={{ color: c.accent, textDecorationLine: 'underline' }} onPress={() => void openLink(inlineToPlain(n.children), n.href)}>
                <Inlines nodes={n.children} />
              </Text>
            );
          case 'cite':
            return (
              <Text
                key={i}
                accessibilityRole={onCitePress ? 'link' : 'text'}
                accessibilityLabel={`p.${n.page}, source page ${n.page}`}
                onPress={onCitePress ? () => onCitePress(n.page) : undefined}
                style={{ color: c.accent, fontFamily: fonts.bodySemi, fontSize: 12, backgroundColor: c.accentSoft }}>
                {` p.${n.page} `}
              </Text>
            );
          case 'wiki':
            return onWiki ? (
              <Text key={i} accessibilityRole="link" accessibilityHint="Opens that note" onPress={() => onWiki(n.title)} style={{ ...style, color: c.accent, textDecorationLine: 'underline' }}>
                {n.title}
              </Text>
            ) : (
              <Text key={i} style={style}>
                {n.title}
              </Text>
            );
        }
      })}
    </>
  );
}

/**
 * A paragraph that holds a tall formula: words and formulas laid out in a wrapping row so
 * fractions and matrices sit centred on the line. Text is not selectable here.
 */
function Flow({ nodes, onCitePress, style, muted }: { nodes: Inline[]; onCitePress?: (page: number) => void; style?: TextStyle; muted?: boolean }) {
  const { c } = useTheme();
  const mathInk = useContext(MathInk) ?? c.secondary;
  const color = muted ? c.textMuted : c.text;
  const pieces: ReactNode[] = [];
  const walk = (list: Inline[], st: TextStyle) => {
    list.forEach((n) => {
      switch (n.type) {
        case 'text':
          for (const word of n.text.match(/\S+\s*|\s+/g) ?? []) {
            pieces.push(
              <Text key={pieces.length} style={[type.body, { color }, st]}>
                {word}
              </Text>,
            );
          }
          break;
        case 'bold':
          walk(n.children, { ...st, fontFamily: fonts.bodyBold });
          break;
        case 'italic':
          walk(n.children, { ...st, fontStyle: 'italic' });
          break;
        case 'math':
          pieces.push(
            <View key={pieces.length} style={{ marginHorizontal: 2 }}>
              <MathFormula tex={n.text} size={15} color={mathInk} />
            </View>,
          );
          break;
        default:
          pieces.push(
            <Text key={pieces.length} style={[type.body, { color }, st]}>
              <Inlines nodes={[n]} onCitePress={onCitePress} style={st} />
            </Text>,
          );
      }
    });
  };
  walk(nodes, {});
  const a11y = Platform.OS === 'web' ? {} : { accessible: true, accessibilityLabel: spoken(nodes) };
  return (
    <View {...a11y} style={[styles.flow, style]}>
      {pieces}
    </View>
  );
}

/** A checklist box: tappable when the note can be edited, otherwise just shown. */
function CheckBox({ checked, label, onPress }: { checked: boolean; label: string; onPress?: () => void }) {
  const { c } = useTheme();
  const box = (
    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: c.accent, backgroundColor: checked ? c.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {checked ? <Check size={15} color={c.bg} strokeWidth={3} /> : null}
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityRole="checkbox" accessibilityState={{ checked, disabled: true }} aria-checked={checked} accessibilityLabel={label}>
        {box}
      </View>
    );
  }
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={label} hitSlop={11} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginHorizontal: -11 }} testID="note-check">
      {box}
    </Pressable>
  );
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const { c } = useTheme();
  const [copied, setCopied] = useState(false);
  return (
    <View style={[styles.code, { backgroundColor: c.codeBg, borderColor: c.border }]}>
      <View style={styles.codeHeader}>
        <Text style={[type.caption, { color: '#94A3B8' }]}>{lang || 'code'}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy code"
          hitSlop={8}
          onPress={async () => {
            await Clipboard.setStringAsync(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, minWidth: 44, marginVertical: -6 }}>
          {copied ? <Check size={14} color="#25E8C0" /> : <Copy size={14} color="#94A3B8" />}
          <Text style={[type.caption, { color: copied ? '#25E8C0' : '#94A3B8' }]}>{copied ? 'Copied' : 'Copy'}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <Text selectable style={{ fontFamily: fonts.mono, fontSize: 13, lineHeight: 20, color: '#E2E8F0' }}>
          <CodeSpans code={code} lang={lang} />
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 3, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.sm },
  math: { paddingVertical: space.md, borderRadius: radius.md },
  mathScroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.md },
  flow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  code: { borderRadius: radius.md, borderWidth: 1, padding: space.md, gap: 6 },
  codeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  table: { borderWidth: 1, borderRadius: radius.sm },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  td: { padding: 8, minWidth: 110, maxWidth: 260, borderRightWidth: StyleSheet.hairlineWidth },
});
