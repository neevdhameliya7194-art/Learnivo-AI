import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { KEYMATRIX_EXAMPLES, KEYMATRIX_PADS, keyMatrixName, keyMatrixPins, parseKeyMatrix, solveKeyMatrix, type KeyMatrixPad, type KeyMatrixFields, type KeyMatrixResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const PITCH = 62;
const LEFT = 48;
const TOP = 30;

/** Rows and columns as wires, keys at the crossings, the current of this step in colour. */
function Matrix({ r, at }: { r: KeyMatrixResult; at: number }) {
  const { c } = useTheme();
  const s = r.steps[at]!;
  const { pad, diodes, down } = r.input;
  const X = (k: number) => LEFT + (k + 0.5) * PITCH;
  const Y = (k: number) => TOP + (k + 0.5) * PITCH;
  const width = LEFT + r.cols * PITCH + 6;
  const height = TOP + r.rows * PITCH + 24;
  const liveRows = new Set([s.row, ...s.path.map((k) => Math.floor(k / r.cols))]);
  return (
    <Svg width={width} height={height}>
      <G>
        {Array.from({ length: r.cols }, (_, j) => {
          const low = s.low.includes(j);
          return (
            <G key={j}>
              <Line x1={X(j)} y1={TOP - 8} x2={X(j)} y2={TOP + r.rows * PITCH} stroke={low ? c.warning : c.textMuted} strokeWidth={low ? 4 : 1.5} />
              <SvgText x={X(j)} y={14} fontSize={12} textAnchor="middle" fill={c.text}>
                {`col ${j + 1}`}
              </SvgText>
              <SvgText x={X(j)} y={height - 6} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                {low ? '0' : '1'}
              </SvgText>
            </G>
          );
        })}
        {Array.from({ length: r.rows }, (_, i) => {
          const live = liveRows.has(i);
          return (
            <G key={i}>
              <Line x1={LEFT - 6} y1={Y(i) + 22} x2={width - 6} y2={Y(i) + 22} stroke={live ? c.warning : c.textMuted} strokeWidth={live ? 4 : 1.5} strokeDasharray={i === s.row ? undefined : '6 4'} />
              <SvgText x={2} y={Y(i) + 26} fontSize={12} fontWeight={i === s.row ? '700' : '400'} fill={c.text}>
                {i === s.row ? `row ${i + 1}=0` : `row ${i + 1}`}
              </SvgText>
            </G>
          );
        })}
        {Array.from({ length: r.rows * r.cols }, (_, k) => {
          const i = Math.floor(k / r.cols);
          const j = k % r.cols;
          const pressed = down.includes(k);
          const ghost = s.ghosts.includes(k);
          const tone = ghost ? c.danger : pressed ? c.accent : c.textMuted;
          return (
            <G key={k}>
              <Rect x={X(j) - 17} y={Y(i) - 21} width={34} height={32} rx={7} fill={c.card} />
              <Rect x={X(j) - 17} y={Y(i) - 21} width={34} height={32} rx={7} fill={tone} fillOpacity={pressed || ghost ? 0.25 : 0.05} stroke={tone} strokeWidth={pressed || ghost ? 2.5 : 1} strokeDasharray={ghost ? '4 3' : undefined} />
              <SvgText x={X(j)} y={Y(i)} fontSize={15} fontWeight="700" textAnchor="middle" fill={c.text}>
                {keyMatrixName(pad, k)}
              </SvgText>
              {pressed ? <Circle cx={X(j)} cy={Y(i) + 22} r={6} fill={c.accent} /> : null}
              {diodes ? <Path d={`M ${X(j) + 8} ${Y(i) + 12} l 10 0 l -5 8 Z`} fill={c.secondary} /> : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = KEYMATRIX_EXAMPLES[0]!.fields;

export default function KeyMatrixLab() {
  const { c } = useTheme();
  const [t, setT] = useState<KeyMatrixFields>(START);
  const parsed = parseKeyMatrix(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KeyMatrixResult>(() => solveKeyMatrix(parseKeyMatrix(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKeyMatrix(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const { rows } = KEYMATRIX_PADS[t.pad];
  const held = t.keys.toUpperCase();

  return (
    <Screen title="Keypad scanning" subtitle="Sixteen keys on eight wires, and the key that nobody pressed." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {KEYMATRIX_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`kmx-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {(Object.keys(KEYMATRIX_PADS) as KeyMatrixPad[]).map((p) => (
                <Chip key={p} label={KEYMATRIX_PADS[p].label} selected={t.pad === p} onPress={() => setT({ ...t, pad: p })} testID={`kmx-pad-${p}`} />
              ))}
              <Chip label="Diode at each key" selected={t.diodes} onPress={() => setT({ ...t, diodes: !t.diodes })} testID="kmx-diodes" />
            </Row>
            <Input label="Keys held down (type them, or tap below)" value={t.keys} onChangeText={(keys) => setT({ ...t, keys })} autoCorrect={false} testID="kmx-keys" />
            <Stack gap={space.xs}>
              {rows.map((row) => (
                <Row key={row} gap={space.xs}>
                  {[...row].map((k) => (
                    <Chip key={k} label={k} selected={held.includes(k)} onPress={() => setT({ ...t, keys: held.includes(k) ? held.split('').filter((q) => q !== k).join('').trim().replace(/\s+/g, ' ') : `${held.trim()} ${k}`.trim() })} testID={`kmx-key-${k}`} />
                  ))}
                </Row>
              ))}
            </Stack>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="kmx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="kmx-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One row at a time</T>
            <View accessible accessibilityRole="image" accessibilityLabel={now.note} style={{ alignItems: 'center' }}>
              <Matrix r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="pressed" />
              <LegendItem color={c.danger} mark="◌" label="ghost" />
              <LegendItem color={c.warning} mark="━" label="pulled low" />
              {r.input.diodes ? <LegendItem color={c.secondary} mark="▼" label="diode" /> : null}
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Why a matrix?</T>
            <T variant="small" testID="kmx-pins">{`${r.rows * r.cols} keys on ${r.rows} + ${r.cols} = ${r.rows + r.cols} pins. With a pin for every key it would take ${r.rows * r.cols}.`}</T>
            <MonoTable label="Fewest pins for a number of keys" header={['keys', 'matrix', 'pins']} rows={[12, 16, 30, 64, 104].map((k) => { const p = keyMatrixPins(k); return [String(k), `${p.rows} × ${p.cols}`, String(p.pins)]; })} testID="kmx-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"pins = rows + columns\nkeys = rows × columns"}
            </T>
            <T variant="small">{"The columns are held at 1 by pull-up resistors. A pressed key lets the low row pull its column down to 0."}</T>
            <T variant="small">{"Any two keys are always read correctly. With three keys on the corners of a rectangle, the fourth corner looks pressed as well."}</T>
            <T variant="small">{"A diode at each key stops current from going backwards through a key. Cheap keyboards leave the diodes out and ignore such combinations instead."}</T>
            <T variant="caption" tone="faint">
              {"Rows that are not scanned are left floating; driving them high instead could short two outputs through the keys. Contact bounce is a separate problem, with its own lab. The voltage lost across a diode is ignored."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="keymatrix" />
      </Stack>
    </Screen>
  );
}
