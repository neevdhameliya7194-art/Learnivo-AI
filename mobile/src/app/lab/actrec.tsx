import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseActRec, solveActRec, type ActFrame, type ActRecResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Sibling call', nest: 'p in main, q in p, r in main', calls: 'main p q r' },
  { label: 'Recursion', nest: 'p in main, q in p', calls: 'main p q p q q' },
  { label: 'Deep nesting', nest: 'a in main, b in a, c in b, d in main', calls: 'main a b c c d a' },
];

const ROW = 40;
const BOX = 30;

function FrameStack({ frames, width }: { frames: ActFrame[]; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 420));
  const bw = 130;
  const x0 = (w - bw) / 2;
  const h = frames.length * ROW + 10;
  const y = (n: number) => 5 + (frames.length - n) * ROW + BOX / 2;
  const top = frames.length;
  return (
    <Svg width={w} height={h}>
      <G>
        {frames.map((f) => (
          <G key={f.n}>
            <Rect x={x0} y={y(f.n) - BOX / 2} width={bw} height={BOX} rx={6} fill={f.n === top ? c.accent : c.card} fillOpacity={f.n === top ? 0.18 : 1} stroke={f.n === top ? c.accent : c.border} strokeWidth={f.n === top ? 2 : 1} />
            <SvgText x={x0 + bw / 2} y={y(f.n) + 4.5} fontSize={12.5} fontWeight="700" fill={c.text} textAnchor="middle">
              {`${f.n}. ${f.proc} (depth ${f.depth})`}
            </SvgText>
          </G>
        ))}
        {frames.map((f) => {
          if (f.control === null) return null;
          const [ya, yb] = [y(f.n), y(f.control)];
          const d = 14 + 9 * (f.n - f.control);
          return (
            <G key={`c${f.n}`}>
              <Path d={`M ${x0} ${ya} C ${x0 - d} ${ya}, ${x0 - d} ${yb}, ${x0} ${yb}`} stroke={c.secondary} strokeWidth={2} fill="none" strokeDasharray="5 3" />
              <Circle cx={x0} cy={yb} r={3.5} fill={c.secondary} />
            </G>
          );
        })}
        {frames.map((f) => {
          if (f.access === null) return null;
          const [ya, yb] = [y(f.n), y(f.access)];
          const xr = x0 + bw;
          const d = 14 + 9 * (f.n - f.access);
          return (
            <G key={`a${f.n}`}>
              <Path d={`M ${xr} ${ya} C ${xr + d} ${ya}, ${xr + d} ${yb}, ${xr} ${yb}`} stroke={c.accent} strokeWidth={2.5} fill="none" />
              <Circle cx={xr} cy={yb} r={3.5} fill={c.accent} />
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ActRecLab() {
  const { c } = useTheme();
  const [nest, setNest] = useState(EXAMPLES[0]!.nest);
  const [calls, setCalls] = useState(EXAMPLES[0]!.calls);
  const [width, setWidth] = useState(320);
  const parsed = parseActRec(nest, calls);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ActRecResult>(() => solveActRec(parseActRec(EXAMPLES[0]!.nest, EXAMPLES[0]!.calls).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveActRec(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const shown = r.frames.slice(0, s.index + 1);
  const frame = r.frames[s.index]!;

  return (
    <Screen title="Activation records: access links" subtitle="Nested procedures on the run-time stack: each call's control (dynamic) link to its caller and access (static) link to the frame of the procedure it is declared in." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={nest === e.nest && calls === e.calls}
                  onPress={() => {
                    setNest(e.nest);
                    setCalls(e.calls);
                  }}
                  testID={`ar-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Nesting: q in p means q is declared inside p" value={nest} onChangeText={setNest} autoCapitalize="none" autoCorrect={false} testID="ar-nest" />
            <Input label="Calls in order, starting with the main program" value={calls} onChangeText={setCalls} autoCapitalize="none" autoCorrect={false} testID="ar-calls" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ar-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ar-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ar-reach">
              {`From the top frame: ${r.reach.map((x) => `${x.proc} in frame ${x.frame} (${x.hops} hop${x.hops === 1 ? '' : 's'})`).join(', ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The stack, call by call</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stack after call ${frame.n}: ${shown.map((f) => `frame ${f.n} ${f.proc}${f.access ? `, access link to ${f.access}, control link to ${f.control}` : ''}`).join('; ')}.`}
            >
              <FrameStack frames={shown} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="- -" label="Control (dynamic) link: to the caller" />
              <LegendItem color={c.accent} mark="━" label="Access (static) link: to the enclosing procedure" />
            </Row>
            <StepControls s={s} note={`${frame.n}. ${frame.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every frame</T>
            <MonoTable
              label="Each frame with its depth, control link, access link and hops followed"
              header={['#', 'Proc', 'Depth', 'Control', 'Access', 'Hops']}
              rows={r.frames.map((f) => [String(f.n), f.proc, String(f.depth), f.control === null ? '—' : String(f.control), f.access === null ? '—' : String(f.access), f.control === null ? '—' : String(f.hops)])}
              testID="ar-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'control link  → the caller’s frame\naccess link   → newest frame of the enclosing procedure\nsetting it up : follow d(caller) − d(callee) + 1 links\nvariable at depth d, used at depth u: u − d hops'}
            </T>
            <T variant="small">{'The control link rebuilds the caller’s environment on return; the access link finds non-local variables by lexical (static) scope. With dynamic scope you would search back along control links instead.'}</T>
            <T variant="small">{'A display keeps one pointer per nesting depth, so a non-local variable takes one memory access instead of a chain of hops.'}</T>
            <T variant="caption" tone="faint">
              {'Procedures here are called by name only. Procedures passed as parameters carry their own access link with them, which this lab does not model, and frames are shown without locals, saved registers or return addresses.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="actrec" />
      </Stack>
    </Screen>
  );
}
