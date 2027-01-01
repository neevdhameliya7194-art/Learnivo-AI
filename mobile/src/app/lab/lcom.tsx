import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { lcomSig, parseLcom, solveLcom, type LcomResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string }[] = [
  { label: 'Chidamber and Kemerer’s example', text: 'M1: a, b, c, d, e\nM2: a, b, e\nM3: x, y, z' },
  { label: 'Bank account', text: 'deposit: balance, history\nwithdraw: balance, history, limit\ngetBalance: balance\nsetLimit: limit\nprintStatement: history, owner' },
  { label: 'Person that also saves itself', text: 'getName: name\nsetName: name\ngetAge: age\nsetAge: age\nsave: dbConn\nload: dbConn' },
  { label: 'A chain of methods', text: 'm1: a, b\nm2: b, c\nm3: c, d\nm4: d, e\nm5: e, f' },
];

/** Methods on the left, attributes on the right, a line for every use, coloured by connected group. */
function Graph({ r, width, colors }: { r: LcomResult; width: number; colors: string[] }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const ms = r.input.methods;
  const rows = Math.max(ms.length, r.attributes.length);
  const gap = 30;
  const h = rows * gap + 16;
  const mx = w * 0.42;
  const ax = w * 0.78;
  const my = (i: number) => 16 + (rows - ms.length) * (gap / 2) + i * gap;
  const ay = (i: number) => 16 + (rows - r.attributes.length) * (gap / 2) + i * gap;
  const color = (g: number) => colors[g % colors.length]!;
  return (
    <Svg width={w} height={h}>
      <G>
        {ms.map((m, i) =>
          m.uses.map((u) => {
            const j = r.attributes.indexOf(u);
            return <Line key={`${m.name}-${u}`} x1={mx} y1={my(i)} x2={ax} y2={ay(j)} stroke={color(r.group[i]!)} strokeWidth={2} strokeOpacity={0.8} />;
          }),
        )}
        {ms.map((m, i) => (
          <G key={`m${m.name}`}>
            <Circle cx={mx} cy={my(i)} r={7} fill={color(r.group[i]!)} fillOpacity={0.45} stroke={c.text} strokeWidth={1.2} />
            <SvgText x={mx - 12} y={my(i) + 4} fontSize={12} textAnchor="end" fill={c.text}>
              {m.name.length > 16 ? `${m.name.slice(0, 15)}…` : m.name}
            </SvgText>
          </G>
        ))}
        {r.attributes.map((a, j) => (
          <G key={`a${a}`}>
            <Rect x={ax - 6} y={ay(j) - 6} width={12} height={12} fill={c.textMuted} fillOpacity={0.35} stroke={c.text} strokeWidth={1.2} />
            <SvgText x={ax + 12} y={ay(j) + 4} fontSize={12} fill={c.text}>
              {`${a.length > 10 ? `${a.slice(0, 9)}…` : a} (${r.usedBy[j]})`}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function LcomLab() {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning, c.danger, c.text];
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseLcom(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LcomResult>(() => solveLcom(parseLcom(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLcom(parsed.values));
  const r = last;

  return (
    <Screen title="Class cohesion (LCOM)" subtitle="How well the methods of a class belong together, from the attributes each one uses: CK LCOM, connected groups and Henderson-Sellers LCOM*." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`lcom-example-${i}`} />
              ))}
            </Row>
            <Input label="One method per line (or separated by semicolons) as method: attribute, attribute" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" multiline testID="lcom-input" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lcom-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lcom-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="lcom-summary">
              {`${r.groups.length} connected group${r.groups.length === 1 ? '' : 's'} (LCOM3); Henderson-Sellers LCOM* = ${lcomSig(r.hs)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Which method uses which attribute</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Methods on the left joined to the attributes they use. Groups: ${r.groups.map((g) => g.join(', ')).join('; ')}.`}
            >
              <Graph r={r} width={width} colors={colors} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="●" label="Method (colour = its group)" />
              <LegendItem color={c.textMuted} mark="■" label="Attribute (methods using it)" />
              {r.groups.slice(0, colors.length).map((g, i) => (
                <LegendItem key={i} color={colors[i]!} mark="━" label={`Group ${i + 1}: ${g.length} method${g.length === 1 ? '' : 's'}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`lcom-line-${i}`}>
                {l}
              </T>
            ))}
            <MonoTable
              label="Every pair of methods"
              header={['Pair', 'Shared attributes', 'Counts in']}
              rows={r.pairs.map((p) => [`${p.a}–${p.b}`, p.shared.length ? p.shared.join(', ') : 'none', p.shared.length ? 'Q' : 'P'])}
              testID="lcom-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'LCOM measures lack of cohesion, so lower is better. CK LCOM counts method pairs that share no attribute (P) against pairs that share one (Q); when Q ≥ P it is 0.'}</T>
            <T variant="small">{'The connected-groups view is often more useful: if the methods split into separate groups that never touch the same data, the class is doing more than one job and each group can become its own class.'}</T>
            <T variant="small">{'CK LCOM can be positive even for one connected group (a chain of methods), and it grows with the number of methods; Henderson-Sellers LCOM* is scaled to 0 (every method uses every attribute) to 1 (each attribute used by one method).'}</T>
            <T variant="caption" tone="faint">
              {'Names and formulas vary between books (LCOM1 to LCOM5). This lab counts only attribute use: method calls, constructors, getters and inherited attributes are not treated specially, though some definitions exclude or join them. LCOM* needs at least two methods.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lcom" />
      </Stack>
    </Screen>
  );
}
