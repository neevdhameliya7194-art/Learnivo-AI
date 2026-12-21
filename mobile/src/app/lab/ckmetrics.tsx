import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseCk, solveCk, type CkResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string }[] = [
  { label: 'Drawing program', text: 'Shape ; 2\nCircle : Shape ; 3 ; Point\nSquare : Shape ; 3 ; Point\nRoundedSquare : Square ; 4\nPoint ; 2\nCanvas ; 6 ; Shape, Point' },
  { label: 'Library system', text: 'Item ; 4\nBook : Item ; 5 ; Author\nEBook : Book ; 3\nDVD : Item ; 4\nAuthor ; 2\nMember ; 6 ; Loan\nLoan ; 5 ; Item, Member, Fine\nFine ; 2' },
  { label: 'Deep hierarchy', text: 'Base ; 1\nLevel1 : Base ; 2\nLevel2 : Level1 ; 2\nLevel3 : Level2 ; 3\nLevel4 : Level3 ; 3\nLevel5 : Level4 ; 4 ; Helper\nHelper ; 1' },
  { label: 'God class', text: 'Controller ; 40 ; View, Model, Db, Mailer, Logger, Cache\nView ; 5\nModel ; 6 ; Db\nDb ; 8\nMailer ; 3\nLogger ; 2 ; Db\nCache ; 4' },
];

/** The inheritance tree (solid) with coupling lines (dashed), each class labelled with DIT and CBO. */
function Design({ r, width }: { r: CkResult; width: number }) {
  const { c } = useTheme();
  const rows = r.rows;
  // Tidy layout: leaves take the next slot in depth-first order, parents sit over their children.
  const slot = new Map<string, number>();
  let next = 0;
  const place = (name: string): number => {
    const kids = rows.filter((x) => x.parent === name);
    const x = kids.length === 0 ? next++ : kids.map((k) => place(k.name)).reduce((a, b) => a + b, 0) / kids.length;
    slot.set(name, x);
    return x;
  };
  rows.filter((x) => x.parent === null).forEach((x) => place(x.name));
  const vbW = Math.max(width, next * 92);
  const levelH = 64;
  const top = 56;
  const vbH = top + 10 + (r.maxDit + 1) * levelH - 30;
  const step = vbW / Math.max(1, next);
  const pos = (name: string) => {
    const row = rows.find((x) => x.name === name)!;
    return { x: step * (slot.get(name)! + 0.5), y: top + row.dit * levelH };
  };
  const couplings: [string, string][] = [];
  for (const a of r.input.classes) for (const b of a.uses) if (!couplings.some(([p, q]) => (p === a.name && q === b) || (p === b && q === a.name))) couplings.push([a.name, b]);
  const heavy = r.maxCbo;
  return (
    <Svg width={vbW} height={vbH}>
      {couplings.map(([a, b]) => {
        const p = pos(a);
        const q = pos(b);
        // Arch each coupling above the boxes so it never runs through a class on the same level.
        const lift = Math.min(80, 22 + Math.abs(p.x - q.x) * 0.12);
        const mx = (p.x + q.x) / 2;
        const my = Math.min(p.y, q.y) - lift;
        return <Path key={`${a}-${b}`} d={`M${p.x},${p.y - 14} Q${mx},${my} ${q.x},${q.y - 14}`} fill="none" stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />;
      })}
      {rows
        .filter((x) => x.parent !== null)
        .map((x) => {
          const p = pos(x.name);
          const q = pos(x.parent!);
          return <Line key={`i-${x.name}`} x1={p.x} y1={p.y - 14} x2={q.x} y2={q.y + 14} stroke={c.secondary} strokeWidth={2} />;
        })}
      {rows.map((x) => {
        const p = pos(x.name);
        const hot = heavy > 0 && x.cbo === heavy;
        return (
          <G key={x.name}>
            <Rect x={p.x - 42} y={p.y - 14} width={84} height={28} rx={6} fill={hot ? c.warning : c.accent} fillOpacity={0.18} stroke={hot ? c.warning : c.accent} strokeWidth={1.5} />
            <SvgText x={p.x} y={p.y - 2} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x.name}
            </SvgText>
            <SvgText x={p.x} y={p.y + 10} fontSize={9} textAnchor="middle" fill={c.text}>
              {`DIT ${x.dit} · CBO ${x.cbo}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function CkMetricsLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseCk(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CkResult>(() => solveCk(parseCk(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCk(parsed.values));
  const r = last;

  return (
    <Screen title="Chidamber–Kemerer metrics" subtitle="Depth of inheritance, number of children, weighted methods and coupling for every class of a small design." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={text === x.text} onPress={() => setText(x.text)} testID={`ck-example-${i}`} />
              ))}
            </Row>
            <Input label="One class per line: Name : Parent ; WMC ; classes it uses" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" multiline testID="ck-input" />
            <T variant="caption" tone="faint">Leave out “: Parent” for a root class. WMC is the sum of the method complexities (or just the number of methods).</T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ck-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ck-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ck-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Inheritance and coupling</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Inheritance tree of ${r.rows.length} classes with coupling lines. ${r.rows.map((x) => `${x.name}${x.parent ? ` inherits from ${x.parent}` : ' is a root'}, depth ${x.dit}, coupled to ${x.cbo}`).join('; ')}.`}
            >
              <ScrollView horizontal focusable>
                <Design r={r} width={width} />
              </ScrollView>
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label="Inherits from (parent above)" />
              <LegendItem color={c.warning} mark="┅" label="Uses (coupling)" />
              <LegendItem color={c.warning} mark="▮" label="Most coupled class" />
            </Row>
            <MonoTable
              label="Metrics per class"
              header={['Class', 'DIT', 'NOC', 'WMC', 'CBO']}
              rows={r.rows.map((x) => [x.name, String(x.dit), String(x.noc), String(x.wmc), String(x.cbo)])}
              testID="ck-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'DIT: how far down the inheritance tree a class sits. Deeper classes inherit more behaviour, so they reuse more but are harder to predict and test.'}</T>
            <T variant="small">{'NOC: how many classes inherit directly from it. Many children means wide reuse, and also that a change to this class ripples into all of them.'}</T>
            <T variant="small">{'WMC and CBO: a class with many complex methods, or coupled to many other classes, is harder to understand, change and test on its own. A “god class” scores high on both.'}</T>
            <T variant="caption" tone="faint">
              {'Single inheritance only; WMC is taken as given; CBO here counts a link once whichever way the use goes and leaves out inheritance, though some tools count it differently. The other two CK metrics are RFC (response for a class) and LCOM (see the class cohesion lab). No fixed threshold makes a class good or bad.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ckmetrics" />
      </Stack>
    </Screen>
  );
}
