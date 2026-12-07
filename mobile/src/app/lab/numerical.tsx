import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { INTEGRAL_INFO, ODE_INFO, ROOT_INFO, evalExpr, findRoot, integrate, parseExpr, r6, solveOde, type IntegralMethod, type OdeMethod, type RootMethod } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Mode = 'roots' | 'integral' | 'ode';
const MODES: { value: Mode; label: string }[] = [
  { value: 'roots', label: 'Roots of f(x) = 0' },
  { value: 'integral', label: 'Integration' },
  { value: 'ode', label: 'Differential equation' },
];
const SYNTAX = 'Write 2x for 2·x and x^2 for powers. Functions: sin, cos, tan, exp, ln (natural), log (base 10), sqrt, abs. Constants: pi, e. Angles are in radians.';

/** A number field may hold a small expression such as pi/2 or 1/3. */
function numOf(text: string): number {
  const p = parseExpr(text);
  return p.expr ? evalExpr(p.expr, NaN) : NaN;
}

function Field({ label, value, onChangeText, testID }: { label: string; value: string; onChangeText: (t: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 120 }}>
      <Input label={label} value={value} onChangeText={onChangeText} autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="nm-error">
      {children}
    </T>
  );
}

function Roots() {
  const [fText, setFText] = useState('x^3 - 2x - 5');
  const [method, setMethod] = useState<RootMethod>('newton');
  const [a, setA] = useState('2');
  const [b, setB] = useState('3');
  const [tol, setTol] = useState('0.0001');
  const f = useMemo(() => parseExpr(fText), [fText]);
  const r = useMemo(() => (f.expr ? findRoot(f.expr, method, numOf(a), method === 'newton' ? 0 : numOf(b), numOf(tol)) : null), [f, method, a, b, tol]);
  const info = ROOT_INFO[method];
  const twoValues = method !== 'newton';
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Input label="f(x)" value={fText} onChangeText={setFText} autoCapitalize="none" autoCorrect={false} error={f.error} testID="nm-f" />
          <Row wrap gap={space.xs}>
            {(Object.keys(ROOT_INFO) as RootMethod[]).map((m) => (
              <Chip key={m} label={ROOT_INFO[m].name} selected={method === m} onPress={() => setMethod(m)} testID={`nm-root-${m}`} />
            ))}
          </Row>
          <T variant="caption" tone="muted">
            Needs: {info.needs}. {info.formula}
          </T>
          <Row wrap gap={space.sm}>
            <Field label={method === 'newton' ? 'x₀' : method === 'secant' ? 'x₀' : 'a'} value={a} onChangeText={setA} testID="nm-a" />
            {twoValues ? <Field label={method === 'secant' ? 'x₁' : 'b'} value={b} onChangeText={setB} testID="nm-b" /> : null}
            <Field label="Tolerance" value={tol} onChangeText={setTol} testID="nm-tol" />
          </Row>
          {r?.error ? <Problem>{r.error}</Problem> : null}
          <T variant="caption" tone="faint">
            {SYNTAX}
          </T>
        </Stack>
      </Card>
      {r?.result ? (
        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h2" style={{ flex: 1 }} testID="nm-root" selectable accessibilityLiveRegion="polite">
                Root ≈ {r6(r.result.root)}
              </T>
              <Badge label={r.result.converged ? `${r.result.iterations} step${r.result.iterations === 1 ? '' : 's'}` : 'Did not settle'} tone={r.result.converged ? 'accent' : 'warning'} />
            </Row>
            {r.result.derivative ? (
              <T variant="bodyStrong" testID="nm-derivative">
                f′(x) = {r.result.derivative}
              </T>
            ) : null}
            <MonoTable header={r.result.header} rows={r.result.rows} label={`${info.name} iterations`} testID="nm-table" />
            <T variant="small" tone="muted" testID="nm-note">
              {r.result.note}
            </T>
          </Stack>
        </Card>
      ) : null}
    </>
  );
}

function Integral() {
  const [fText, setFText] = useState('1/(1+x^2)');
  const [method, setMethod] = useState<IntegralMethod>('simpson13');
  const [a, setA] = useState('0');
  const [b, setB] = useState('6');
  const [n, setN] = useState('6');
  const f = useMemo(() => parseExpr(fText), [fText]);
  const r = useMemo(() => (f.expr ? integrate(f.expr, method, numOf(a), numOf(b), /^\d+$/.test(n.trim()) ? Number(n) : NaN) : null), [f, method, a, b, n]);
  const info = INTEGRAL_INFO[method];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Input label="f(x)" value={fText} onChangeText={setFText} autoCapitalize="none" autoCorrect={false} error={f.error} testID="nm-f" />
          <Row wrap gap={space.xs}>
            {(Object.keys(INTEGRAL_INFO) as IntegralMethod[]).map((m) => (
              <Chip key={m} label={INTEGRAL_INFO[m].name} selected={method === m} onPress={() => setMethod(m)} testID={`nm-int-${m}`} />
            ))}
          </Row>
          <T variant="caption" tone="muted">
            {info.formula}. Needs {info.needs}.
          </T>
          <Row wrap gap={space.sm}>
            <Field label="From a" value={a} onChangeText={setA} testID="nm-a" />
            <Field label="To b" value={b} onChangeText={setB} testID="nm-b" />
            <Field label="Intervals n" value={n} onChangeText={setN} testID="nm-n" />
          </Row>
          {r?.error ? <Problem>{r.error}</Problem> : null}
          <T variant="caption" tone="faint">
            {SYNTAX}
          </T>
        </Stack>
      </Card>
      {r?.result ? (
        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h2" testID="nm-integral" selectable accessibilityLiveRegion="polite">
              ∫ ≈ {r6(r.result.value)}
            </T>
            {r.result.steps.map((s, i) => (
              <T key={i} variant="small" testID="nm-step">
                {s}
              </T>
            ))}
            <MonoTable header={['i', 'xᵢ', 'yᵢ = f(xᵢ)']} rows={r.result.rows} label="Table of ordinates" testID="nm-table" />
            <T variant="small" tone="muted" testID="nm-reference">
              For comparison, a very fine grid gives {r6(r.result.reference)}, so the error here is about {r6(Math.abs(r.result.value - r.result.reference))}. More intervals make it smaller.
            </T>
          </Stack>
        </Card>
      ) : null}
    </>
  );
}

function Ode() {
  const [fText, setFText] = useState('x + y');
  const [method, setMethod] = useState<OdeMethod>('rk4');
  const [x0, setX0] = useState('0');
  const [y0, setY0] = useState('1');
  const [h, setH] = useState('0.1');
  const [xEnd, setXEnd] = useState('0.2');
  const f = useMemo(() => parseExpr(fText, true), [fText]);
  const r = useMemo(() => (f.expr ? solveOde(f.expr, method, numOf(x0), numOf(y0), numOf(h), numOf(xEnd)) : null), [f, method, x0, y0, h, xEnd]);
  const info = ODE_INFO[method];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Input label="dy/dx = f(x, y)" value={fText} onChangeText={setFText} autoCapitalize="none" autoCorrect={false} error={f.error} testID="nm-f" />
          <Row wrap gap={space.xs}>
            {(Object.keys(ODE_INFO) as OdeMethod[]).map((m) => (
              <Chip key={m} label={ODE_INFO[m].name} selected={method === m} onPress={() => setMethod(m)} testID={`nm-ode-${m}`} />
            ))}
          </Row>
          <T variant="caption" tone="muted">
            {info.formula}
          </T>
          <Row wrap gap={space.sm}>
            <Field label="x₀" value={x0} onChangeText={setX0} testID="nm-x0" />
            <Field label="y(x₀)" value={y0} onChangeText={setY0} testID="nm-y0" />
            <Field label="Step h" value={h} onChangeText={setH} testID="nm-h" />
            <Field label="Find y at x =" value={xEnd} onChangeText={setXEnd} testID="nm-xend" />
          </Row>
          {r?.error ? <Problem>{r.error}</Problem> : null}
          <T variant="caption" tone="faint">
            {SYNTAX}
          </T>
        </Stack>
      </Card>
      {r?.result ? (
        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h2" testID="nm-ode-result" selectable accessibilityLiveRegion="polite">
              y({r6(r.result.x)}) ≈ {r6(r.result.y)}
            </T>
            <MonoTable header={r.result.header} rows={r.result.rows} label={`${info.name} steps`} testID="nm-table" />
            <T variant="caption" tone="faint">
              Values are shown to 6 decimal places; the working keeps full precision. A smaller h gives a more accurate answer.
            </T>
          </Stack>
        </Card>
      ) : null}
    </>
  );
}

export default function NumericalLab() {
  const [mode, setMode] = useState<Mode>('roots');
  return (
    <Screen title="Numerical methods" subtitle="Roots, integration and differential equations for your own f(x), with the iteration table." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          {MODES.map((m) => (
            <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => setMode(m.value)} testID={`nm-mode-${m.value}`} />
          ))}
        </Row>
        {mode === 'roots' ? <Roots /> : mode === 'integral' ? <Integral /> : <Ode />}
      </Stack>
    </Screen>
  );
}
