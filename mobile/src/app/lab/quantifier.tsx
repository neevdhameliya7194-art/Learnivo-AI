import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseQuantifier, QUANT_ORDERS, QUANT_PREDICATES, solveQuantifier, type QuantOrder, type QuantPredicate, type QuantResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; domain: string; predicate: QuantPredicate; order: QuantOrder }[] = [
  { label: 'Is there a bigger one?', domain: '1 2 3 4', predicate: 'lt', order: 'AxEy' },
  { label: 'A common multiple', domain: '1 2 3 6', predicate: 'divides', order: 'EyAx' },
  { label: 'Additive inverses', domain: '−2 −1 0 1 2', predicate: 'sumZero', order: 'AxEy' },
];

const PREDS = Object.keys(QUANT_PREDICATES) as QuantPredicate[];
const ORDERS = Object.keys(QUANT_ORDERS) as QuantOrder[];
const fmt = (n: number) => (n < 0 ? `−${-n}` : String(n));

function TruthGrid({ r, step }: { r: QuantResult; step: number }) {
  const { c } = useTheme();
  const d = r.input.domain;
  const O = QUANT_ORDERS[r.input.order];
  const cell = Math.min(34, Math.floor(280 / (d.length + 1)));
  const size = cell * (d.length + 1) + 2;
  const row = r.rows[step]!;
  const active = (i: number, j: number) => (O.outer === 'x' ? i === step : j === step);
  const marked = (i: number, j: number) => row.inner !== undefined && active(i, j) && (O.outer === 'x' ? d[j] === row.inner : d[i] === row.inner);
  return (
    <Svg width={size} height={size}>
      <SvgText x={cell / 2} y={cell / 2 + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.textMuted}>
        x\y
      </SvgText>
      {d.map((v, k) => (
        <G key={`h${k}`}>
          <SvgText x={cell * (k + 1.5)} y={cell / 2 + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={O.outer === 'y' && k === step ? c.text : c.textMuted}>
            {fmt(v)}
          </SvgText>
          <SvgText x={cell / 2} y={cell * (k + 1.5) + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={O.outer === 'x' && k === step ? c.text : c.textMuted}>
            {fmt(v)}
          </SvgText>
        </G>
      ))}
      {r.table.map((line, i) =>
        line.map((t, j) => (
          <G key={`${i}-${j}`}>
            <Rect x={cell * (j + 1) + 1} y={cell * (i + 1) + 1} width={cell - 2} height={cell - 2} rx={4} fill={t ? c.accent : c.cardAlt} fillOpacity={t ? (active(i, j) ? 0.45 : 0.2) : 1} stroke={marked(i, j) ? c.text : active(i, j) ? c.secondary : c.border} strokeWidth={marked(i, j) ? 2.5 : active(i, j) ? 1.5 : 1} />
            <SvgText x={cell * (j + 1.5)} y={cell * (i + 1.5) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {t ? 'T' : 'F'}
            </SvgText>
          </G>
        )),
      )}
    </Svg>
  );
}

export default function QuantifierLab() {
  const { c } = useTheme();
  const [domain, setDomain] = useState(EXAMPLES[0]!.domain);
  const [predicate, setPredicate] = useState<QuantPredicate>(EXAMPLES[0]!.predicate);
  const [order, setOrder] = useState<QuantOrder>(EXAMPLES[0]!.order);
  const parsed = parseQuantifier(domain, predicate, order);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QuantResult>(() => solveQuantifier(parseQuantifier(EXAMPLES[0]!.domain, EXAMPLES[0]!.predicate, EXAMPLES[0]!.order).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQuantifier(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const O = QUANT_ORDERS[r.input.order];

  return (
    <Screen title="Nested quantifiers" subtitle="Is ∀x ∃y P(x, y) true? Read it from the truth table of P over a small domain, one value of the outer variable at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={domain === e.domain && predicate === e.predicate && order === e.order}
                  onPress={() => {
                    setDomain(e.domain);
                    setPredicate(e.predicate);
                    setOrder(e.order);
                  }}
                  testID={`qf-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Domain of x and y (up to 8 whole numbers)" value={domain} onChangeText={setDomain} autoCorrect={false} testID="qf-domain" />
            <T variant="smallStrong">P(x, y)</T>
            <Row wrap gap={space.xs}>
              {PREDS.map((p) => (
                <Chip key={p} label={QUANT_PREDICATES[p].text} selected={predicate === p} onPress={() => setPredicate(p)} testID={`qf-pred-${p}`} />
              ))}
            </Row>
            <T variant="smallStrong">Quantifiers</T>
            <Row wrap gap={space.xs}>
              {ORDERS.map((o) => (
                <Chip key={o} label={QUANT_ORDERS[o].text} selected={order === o} onPress={() => setOrder(o)} testID={`qf-order-${o}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="qf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="qf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="qf-negation">
              {`Negation: ¬${r.formula} ≡ ${r.negation}, which is ${r.value ? 'false' : 'true'}.`}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Truth table of ${QUANT_PREDICATES[r.input.predicate].text}, rows x and columns y. ${O.outer === 'x' ? 'Row' : 'Column'} ${O.outer} = ${fmt(row.outer)} is highlighted.`} style={{ alignItems: 'center' }}>
              <TruthGrid r={r} step={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="T" label="P(x, y) true" />
              <LegendItem color={c.secondary} mark="□" label={`Checking ${O.outer} = ${fmt(row.outer)}`} />
              <LegendItem color={c.text} mark="□" label="Witness or counterexample" />
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Each value of {O.outer}</T>
            {r.rows.map((x, i) => (
              <T key={i} variant="small" tone={i === r.decider ? undefined : 'muted'} testID={`qf-row-${i}`}>
                {`${x.holds ? '✓' : '✗'} ${x.note}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Read from the outside in. ∀ needs every case to pass, so one counterexample makes it false; ∃ needs only one witness.'}</T>
            <T variant="small">{'Order matters for mixed quantifiers: in ∀x ∃y the y may change with x, but in ∃y ∀x one y must work for every x. So ∃y ∀x P implies ∀x ∃y P, never the other way round.'}</T>
            <T variant="small">{'Negate by flipping each quantifier and negating P: ¬∀x ∃y P ≡ ∃x ∀y ¬P.'}</T>
            <T variant="caption" tone="faint">
              {'Both variables range over the same small set of whole numbers here. On an infinite domain such as all integers the truth can change, and it cannot be checked case by case.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="quant" />
      </Stack>
    </Screen>
  );
}
