/**
 * Draws typeset maths with plain native views (no WebView, no HTML): stacked fractions,
 * raised powers, root signs and brackets that stretch to their contents (drawn with SVG),
 * and aligned matrices. Screen readers get a spoken form instead of the glyphs.
 * Anything the layout parser refuses falls back to readable Unicode text.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { latexToText, mathHeight, mathToSpeech, parseMath, type AccentMark, type MathNode } from '@learnivo/shared';
import { fonts } from '@/theme/tokens';

const MIN_SIZE = 10;
const LINE = 1.25; // line height in em

interface Ctx {
  size: number;
  color: string;
  /** Display style: big operators take limits above and below, fractions stay full size. */
  display: boolean;
}

const smaller = (ctx: Ctx, f: number): Ctx => ({
  ...ctx,
  size: Math.max(MIN_SIZE, ctx.size * f),
  display: false,
});

export function useParsedMath(tex: string): {
  node: MathNode | null;
  speech: string;
  text: string;
} {
  return useMemo(() => {
    try {
      const node = parseMath(tex);
      return { node, speech: mathToSpeech(node), text: safeText(tex) };
    } catch {
      const text = safeText(tex);
      return { node: null, speech: text, text };
    }
  }, [tex]);
}

function safeText(tex: string): string {
  try {
    return latexToText(tex);
  } catch {
    return tex;
  }
}

/** A formula. `display` for a formula on its own line; inline otherwise. */
export const MathFormula = memo(function MathFormula({ tex, display, size, color, testID }: { tex: string; display?: boolean; size: number; color: string; testID?: string }) {
  const { node, speech, text } = useParsedMath(tex);
  const a11y =
    Platform.OS === 'web'
      ? { role: 'img' as const, 'aria-label': speech }
      : {
          accessible: true,
          accessibilityLabel: speech,
          importantForAccessibility: 'yes' as const,
        };
  if (!node) {
    return (
      <Text testID={testID} style={{ fontSize: size, color, fontFamily: fonts.bodyMedium }} accessibilityLabel={speech}>
        {text}
      </Text>
    );
  }
  return (
    <View testID={testID} {...a11y} style={styles.formula}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.row}>
        <Node n={node} ctx={{ size, color, display: !!display }} />
      </View>
    </View>
  );
});

function Node({ n, ctx }: { n: MathNode; ctx: Ctx }) {
  switch (n.t) {
    case 'row':
      if (!n.items.length) return <View style={{ width: ctx.size * 0.3, height: ctx.size * LINE }} />;
      return (
        <View style={styles.row}>
          {n.items.map((x, i) => (
            <Node key={i} n={x} ctx={ctx} />
          ))}
        </View>
      );
    case 'sym':
      return <Sym n={n} ctx={ctx} />;
    case 'space':
      return <View style={{ width: n.em * ctx.size }} />;
    case 'frac':
    case 'binom': {
      const inner = ctx.display ? { ...ctx, display: false } : smaller(ctx, 0.85);
      const [top, bottom] = n.t === 'frac' ? [n.num, n.den] : [n.top, n.bottom];
      const stack = (
        <View style={[styles.stack, { marginHorizontal: ctx.size * 0.12 }]}>
          <Node n={top} ctx={inner} />
          {n.t === 'frac' ? (
            <View
              style={{
                alignSelf: 'stretch',
                height: Math.max(1, ctx.size / 15),
                backgroundColor: ctx.color,
                marginVertical: ctx.size * 0.1,
              }}
            />
          ) : (
            <View style={{ height: ctx.size * 0.25 }} />
          )}
          <Node n={bottom} ctx={inner} />
        </View>
      );
      if (n.t === 'frac') return stack;
      return (
        <View style={styles.stretchRow}>
          <Delim ch="(" ctx={ctx} />
          {stack}
          <Delim ch=")" ctx={ctx} />
        </View>
      );
    }
    case 'sqrt': {
      const stroke = Math.max(1, ctx.size / 15);
      return (
        <View style={[styles.stretchRow, { marginHorizontal: ctx.size * 0.05 }]}>
          {n.index ? (
            <View
              style={{
                justifyContent: 'flex-start',
                marginRight: -ctx.size * 0.25,
              }}>
              <Node n={n.index} ctx={smaller(ctx, 0.6)} />
            </View>
          ) : null}
          <View style={{ width: ctx.size * 0.6, minHeight: ctx.size * LINE }}>
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 10 20" preserveAspectRatio="none">
              <Path d="M0.5 12 L2.5 10.5 L5.5 19.5 L10 0.5" stroke={ctx.color} strokeWidth={stroke} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </Svg>
          </View>
          <View
            style={{
              borderTopWidth: stroke,
              borderTopColor: ctx.color,
              paddingTop: ctx.size * 0.08,
              paddingHorizontal: ctx.size * 0.08,
              justifyContent: 'center',
            }}>
            <Node n={n.body} ctx={{ ...ctx, display: false }} />
          </View>
        </View>
      );
    }
    case 'scripts':
      return <Scripts base={<Node n={n.base} ctx={ctx} />} sup={n.sup} sub={n.sub} ctx={ctx} />;
    case 'bigop': {
      const glyph = n.op.length === 1;
      const opStyle = {
        fontSize: glyph ? ctx.size * (ctx.display ? 1.5 : 1.2) : ctx.size,
        color: ctx.color,
        fontFamily: fonts.body,
        lineHeight: (glyph ? ctx.size * (ctx.display ? 1.5 : 1.2) : ctx.size) * LINE,
        includeFontPadding: false,
      };
      const op = <Text style={[opStyle, { marginHorizontal: ctx.size * 0.1 }]}>{n.op}</Text>;
      if (n.limits && ctx.display && (n.sub || n.sup)) {
        const lim = smaller(ctx, 0.7);
        return (
          <View style={[styles.stack, { marginHorizontal: ctx.size * 0.1 }]}>
            {n.sup ? <Node n={n.sup} ctx={lim} /> : null}
            {op}
            {n.sub ? <Node n={n.sub} ctx={lim} /> : null}
          </View>
        );
      }
      if (!n.sub && !n.sup) return op;
      return <Scripts base={op} sup={n.sup} sub={n.sub} ctx={ctx} />;
    }
    case 'fenced':
      return (
        <View style={styles.stretchRow}>
          {n.open ? <Delim ch={n.open} ctx={ctx} /> : null}
          <View style={styles.center}>
            <Node n={n.body} ctx={ctx} />
          </View>
          {n.close ? <Delim ch={n.close} ctx={ctx} /> : null}
        </View>
      );
    case 'accent':
      return <Accent mark={n.mark} body={n.body} ctx={ctx} />;
    case 'grid':
      return <Grid n={n} ctx={ctx} />;
  }
}

const SPACED: Record<string, number> = { rel: 0.28, op: 0.22 };

function Sym({ n, ctx }: { n: Extract<MathNode, { t: 'sym' }>; ctx: Ctx }) {
  if (!n.text) return null;
  const italic = n.kind === 'ident' && /^[a-zA-Z]$/.test(n.text);
  const gap = (SPACED[n.kind] ?? 0) * ctx.size * (ctx.size < 13 ? 0.5 : 1);
  return (
    <Text
      style={{
        fontSize: ctx.size,
        lineHeight: ctx.size * LINE,
        color: ctx.color,
        fontFamily: n.bold ? fonts.bodyBold : n.kind === 'text' || n.kind === 'fn' ? fonts.body : fonts.bodyMedium,
        fontStyle: italic ? 'italic' : 'normal',
        marginHorizontal: gap,
        marginRight: n.kind === 'punct' ? ctx.size * 0.2 : n.kind === 'fn' ? ctx.size * 0.12 : gap || (italic ? ctx.size * 0.04 : 0),
        includeFontPadding: false,
      }}>
      {n.text}
    </Text>
  );
}

function Scripts({ base, sup, sub, ctx }: { base: ReactNode; sup?: MathNode; sub?: MathNode; ctx: Ctx }) {
  const s = smaller(ctx, 0.7);
  const drop = ctx.size * 0.45;
  return (
    <View style={styles.row}>
      {base}
      <View style={{ alignItems: 'flex-start', marginLeft: ctx.size * 0.03 }}>
        {sup ? <Node n={sup} ctx={s} /> : <View style={{ height: drop }} />}
        {sup && sub ? <View style={{ height: ctx.size * 0.1 }} /> : null}
        {sub ? <Node n={sub} ctx={s} /> : <View style={{ height: drop }} />}
      </View>
    </View>
  );
}

const DELIM_PATHS: Record<string, string> = {
  '(': 'M8 0.5 Q1 10 8 19.5',
  ')': 'M2 0.5 Q9 10 2 19.5',
  '[': 'M8 0.5 L3 0.5 L3 19.5 L8 19.5',
  ']': 'M2 0.5 L7 0.5 L7 19.5 L2 19.5',
  '{': 'M8 0.5 Q4.5 0.5 4.5 4 L4.5 7.5 Q4.5 10 1.5 10 Q4.5 10 4.5 12.5 L4.5 16 Q4.5 19.5 8 19.5',
  '}': 'M2 0.5 Q5.5 0.5 5.5 4 L5.5 7.5 Q5.5 10 8.5 10 Q5.5 10 5.5 12.5 L5.5 16 Q5.5 19.5 2 19.5',
  '|': 'M5 0.5 L5 19.5',
  '‖': 'M3 0.5 L3 19.5 M7 0.5 L7 19.5',
  '⟨': 'M8 0.5 L2 10 L8 19.5',
  '⟩': 'M2 0.5 L8 10 L2 19.5',
  '⌊': 'M3 0.5 L3 19.5 L8 19.5',
  '⌋': 'M7 0.5 L7 19.5 L2 19.5',
  '⌈': 'M8 0.5 L3 0.5 L3 19.5',
  '⌉': 'M2 0.5 L7 0.5 L7 19.5',
};

/** A bracket drawn to the full height of what it encloses. */
function Delim({ ch, ctx }: { ch: string; ctx: Ctx }) {
  const d = DELIM_PATHS[ch];
  if (!d) {
    return (
      <Text
        style={{
          fontSize: ctx.size,
          lineHeight: ctx.size * LINE,
          color: ctx.color,
          alignSelf: 'center',
        }}>
        {ch}
      </Text>
    );
  }
  return (
    <View
      style={{
        width: ctx.size * 0.42,
        minHeight: ctx.size * LINE,
        marginHorizontal: ctx.size * 0.03,
      }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 10 20" preserveAspectRatio="none">
        <Path d={d} stroke={ctx.color} strokeWidth={Math.max(1.1, ctx.size / 14)} fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const ACCENT_GLYPH: Partial<Record<AccentMark, string>> = {
  hat: '^',
  tilde: '~',
  dot: '˙',
  ddot: '¨',
};

function Accent({ mark, body, ctx }: { mark: AccentMark; body: MathNode; ctx: Ctx }) {
  const stroke = Math.max(1, ctx.size / 15);
  const line = (
    <View
      style={{
        alignSelf: 'stretch',
        height: stroke,
        backgroundColor: ctx.color,
      }}
    />
  );
  let over: ReactNode;
  if (mark === 'bar') over = line;
  else if (mark === 'vec')
    over = (
      <View
        style={{
          alignSelf: 'stretch',
          height: ctx.size * 0.35,
          minWidth: ctx.size * 0.6,
        }}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 20 6" preserveAspectRatio="none">
          <Path d="M0.5 3 L19.5 3 M15.5 0.5 L19.5 3 L15.5 5.5" stroke={ctx.color} strokeWidth={stroke} fill="none" vectorEffect="non-scaling-stroke" />
        </Svg>
      </View>
    );
  else if (mark !== 'underline')
    over = (
      <Text
        style={{
          fontSize: ctx.size * 0.7,
          lineHeight: ctx.size * 0.45,
          color: ctx.color,
          includeFontPadding: false,
        }}>
        {ACCENT_GLYPH[mark]}
      </Text>
    );
  return (
    <View style={[styles.stack, { marginHorizontal: ctx.size * 0.03 }]}>
      {over}
      <Node n={body} ctx={ctx} />
      {mark === 'underline' ? line : null}
    </View>
  );
}

function Grid({ n, ctx }: { n: Extract<MathNode, { t: 'grid' }>; ctx: Ctx }) {
  const cell = { ...ctx, display: false };
  const cols = Math.max(1, ...n.rows.map((r) => r.length));
  const heights = n.rows.map((r) => Math.max(1, ...r.map(mathHeight)) * ctx.size * LINE);
  const gap = n.kind === 'lines' ? 0 : ctx.size * (n.kind === 'cases' ? 1 : 0.7);
  const rowGap = ctx.size * 0.3;
  const body = (
    <View
      style={[
        styles.gridBody,
        {
          paddingHorizontal: n.kind === 'lines' ? 0 : ctx.size * 0.3,
          paddingVertical: n.kind === 'lines' ? 0 : ctx.size * 0.1,
        },
      ]}>
      {Array.from({ length: cols }, (_, j) => (
        <View
          key={j}
          style={{
            alignItems: ALIGN[n.align[j] ?? 'center'],
            marginLeft: j ? gap : 0,
          }}>
          {n.rows.map((r, i) => (
            <View
              key={i}
              style={{
                minHeight: heights[i],
                justifyContent: 'center',
                marginTop: i ? rowGap : 0,
              }}>
              {r[j] ? <Node n={r[j]!} ctx={cell} /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
  return (
    <View style={styles.stretchRow}>
      {n.open ? <Delim ch={n.open} ctx={ctx} /> : null}
      {body}
      {n.close ? <Delim ch={n.close} ctx={ctx} /> : null}
    </View>
  );
}

const ALIGN: Record<string, ViewStyle['alignItems']> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
};

const styles = StyleSheet.create({
  formula: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stretchRow: { flexDirection: 'row', alignItems: 'stretch' },
  stack: { alignItems: 'center', justifyContent: 'center' },
  center: { justifyContent: 'center' },
  gridBody: { flexDirection: 'row' },
});
