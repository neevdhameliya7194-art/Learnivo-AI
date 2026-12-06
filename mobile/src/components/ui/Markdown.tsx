/**
 * Renders the safe Markdown AST from @learnivo/shared with native components.
 * No HTML/WebView — links are pre-sanitised to http(s)/mailto and opened
 * externally; math is converted to readable Unicode.
 */
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Check, Copy } from 'lucide-react-native';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { latexToText, parseMarkdown, type Block, type Inline } from '@learnivo/shared';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space, type } from '@/theme/tokens';
import { T } from './core';

/** Formulas come from AI replies and other students' notes: never let one break the screen. */
function mathText(tex: string): string {
  try {
    return latexToText(tex);
  } catch {
    return tex;
  }
}

interface Props {
  source: string;
  onCitePress?: (page: number) => void;
  compact?: boolean;
}

export const Markdown = memo(function Markdown({ source, onCitePress, compact }: Props) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <View style={{ gap: compact ? 6 : 10 }}>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} onCitePress={onCitePress} />
      ))}
    </View>
  );
});

function BlockView({ block, onCitePress }: { block: Block; onCitePress?: (page: number) => void }) {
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
      return (
        <T selectable>
          <Inlines nodes={block.children} onCitePress={onCitePress} />
        </T>
      );
    case 'list':
      return (
        <View style={{ gap: 6 }}>
          {block.items.map((item, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <T tone="accent" style={{ minWidth: 18 }}>
                {block.ordered ? `${i + 1}.` : '•'}
              </T>
              <T selectable style={{ flex: 1 }}>
                <Inlines nodes={item} onCitePress={onCitePress} />
              </T>
            </View>
          ))}
        </View>
      );
    case 'quote':
      return (
        <View style={[styles.quote, { borderLeftColor: c.accent, backgroundColor: c.accentSoft }]}>
          <T selectable tone="muted">
            <Inlines nodes={block.children} onCitePress={onCitePress} />
          </T>
        </View>
      );
    case 'code':
      return <CodeBlock lang={block.lang} code={block.text} />;
    case 'math':
      return (
        <View style={[styles.math, { backgroundColor: c.secondarySoft }]} accessibilityLabel={`Formula: ${mathText(block.text)}`}>
          <Text selectable style={[type.body, { color: c.text, fontFamily: fonts.bodyMedium, fontSize: 17, textAlign: 'center' }]}>
            {mathText(block.text)}
          </Text>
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

function Inlines({ nodes, onCitePress, style }: { nodes: Inline[]; onCitePress?: (page: number) => void; style?: TextStyle }) {
  const { c } = useTheme();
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
              <Text key={i} style={{ fontFamily: fonts.bodyMedium, color: c.secondary }}>
                {mathText(n.text)}
              </Text>
            );
          case 'link':
            return (
              <Text key={i} accessibilityRole="link" style={{ color: c.accent, textDecorationLine: 'underline' }} onPress={() => void WebBrowser.openBrowserAsync(n.href)}>
                <Inlines nodes={n.children} />
              </Text>
            );
          case 'cite':
            return (
              <Text
                key={i}
                accessibilityRole={onCitePress ? 'button' : 'text'}
                accessibilityLabel={`Source page ${n.page}`}
                onPress={onCitePress ? () => onCitePress(n.page) : undefined}
                style={{ color: c.accent, fontFamily: fonts.bodySemi, fontSize: 12, backgroundColor: c.accentSoft }}>
                {` p.${n.page} `}
              </Text>
            );
        }
      })}
    </>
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
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 }}>
          {copied ? <Check size={14} color="#25E8C0" /> : <Copy size={14} color="#94A3B8" />}
          <Text style={[type.caption, { color: copied ? '#25E8C0' : '#94A3B8' }]}>{copied ? 'Copied' : 'Copy'}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <Text selectable style={{ fontFamily: fonts.mono, fontSize: 13, lineHeight: 20, color: '#E2E8F0' }}>
          {code}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  quote: { borderLeftWidth: 3, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.sm },
  math: { padding: space.md, borderRadius: radius.md },
  code: { borderRadius: radius.md, borderWidth: 1, padding: space.md, gap: 6 },
  codeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  table: { borderWidth: 1, borderRadius: radius.sm },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  td: { padding: 8, minWidth: 110, maxWidth: 260, borderRightWidth: StyleSheet.hairlineWidth },
});
