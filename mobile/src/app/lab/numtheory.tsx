import { useState } from 'react';
import { View } from 'react-native';
import { crt, euclid, factorise, parseCongruences, parseWhole, type CrtResult, type EuclidResult, type FactorResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const PAIRS = [
  { label: '252 and 198', a: '252', b: '198' },
  { label: '1071 and 462', a: '1071', b: '462' },
  { label: 'Coprime: 17 and 5', a: '17', b: '5' },
] as const;
const NUMBERS = ['360', '97', '1024', '2310'] as const;
const SYSTEMS = [
  { label: '2 mod 3, 3 mod 5, 2 mod 7', text: '2 mod 3, 3 mod 5, 2 mod 7' },
  { label: '1 mod 4, 2 mod 9', text: '1 mod 4, 2 mod 9' },
  { label: 'Moduli not coprime', text: '1 mod 4, 3 mod 6' },
] as const;

const solveEuclid = (aText: string, bText: string): { r?: EuclidResult; error?: string } => {
  const a = parseWhole(aText, 'a');
  if (a.value === undefined) return { error: a.error };
  const b = parseWhole(bText, 'b');
  if (b.value === undefined) return { error: b.error };
  return { r: euclid(a.value, b.value) };
};
const solveFactor = (text: string): { r?: FactorResult; error?: string } => {
  const n = parseWhole(text, 'n');
  return n.value === undefined ? { error: n.error } : { r: factorise(n.value) };
};
const solveCrt = (text: string): { r?: CrtResult; error?: string } => {
  const p = parseCongruences(text);
  if (!p.congruences) return { error: p.error };
  const out = crt(p.congruences);
  return out.result ? { r: out.result } : { error: out.error };
};

export default function NumberTheoryLab() {
  const [a, setA] = useState<string>(PAIRS[0].a);
  const [b, setB] = useState<string>(PAIRS[0].b);
  const [n, setN] = useState<string>(NUMBERS[0]);
  const [sys, setSys] = useState<string>(SYSTEMS[0].text);
  // Each part keeps its last valid answer on screen while a mistake is being corrected.
  const nowE = solveEuclid(a, b);
  const [e, setE] = useState<EuclidResult>(() => solveEuclid(PAIRS[0].a, PAIRS[0].b).r!);
  if (nowE.r && (nowE.r.a !== e.a || nowE.r.b !== e.b)) setE(nowE.r);
  const nowF = solveFactor(n);
  const [f, setF] = useState<FactorResult>(() => solveFactor(NUMBERS[0]).r!);
  if (nowF.r && nowF.r.n !== f.n) setF(nowF.r);
  const nowC = solveCrt(sys);
  const [c, setC] = useState<CrtResult>(() => solveCrt(SYSTEMS[0].text).r!);
  if (nowC.r && nowC.r.lines.join('|') !== c.lines.join('|')) setC(nowC.r);

  return (
    <Screen title="Primes and GCD" subtitle="The Euclidean algorithm, prime factors with the totient, and the Chinese remainder theorem." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Euclidean algorithm</T>
            <Row wrap gap={space.xs}>
              {PAIRS.map((p, i) => (
                <Chip
                  key={p.label}
                  label={p.label}
                  selected={a === p.a && b === p.b}
                  onPress={() => {
                    setA(p.a);
                    setB(p.b);
                  }}
                  testID={`nt-pair-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="a" value={a} onChangeText={setA} keyboardType="number-pad" testID="nt-a" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="b" value={b} onChangeText={setB} keyboardType="number-pad" testID="nt-b" />
              </View>
            </Row>
            {nowE.error ? (
              <T variant="small" tone="danger" testID="nt-euclid-error" accessibilityLiveRegion="polite">
                {nowE.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="h3" testID="nt-gcd" accessibilityLiveRegion="polite">
              gcd({e.a}, {e.b}) = {e.gcd}
            </T>
            <MonoTable
              header={['Step', 'Division']}
              rows={e.lines.map((line, i) => [String(i + 1), line])}
              label="Each division of the Euclidean algorithm: dividend = quotient × divisor + remainder"
              testID="nt-steps"
            />
            <T variant="small">The last remainder that is not zero is the gcd{e.steps.length === 1 ? ' (here the first division is already exact, so it is the smaller number)' : ''}.</T>
            <T variant="small" testID="nt-lcm">
              {e.lcmLine}
            </T>
            <T variant="small" testID="nt-bezout">
              Bézout: {e.bezout}
            </T>
            <T variant="caption" tone="faint" testID="nt-coprime">
              {e.coprime ? `gcd is 1, so ${e.a} and ${e.b} are coprime, and each has an inverse modulo the other.` : `gcd is not 1, so ${e.a} and ${e.b} are not coprime.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Prime factors</T>
            <Row wrap gap={space.xs}>
              {NUMBERS.map((x, i) => (
                <Chip key={x} label={x} selected={n.trim() === x} onPress={() => setN(x)} testID={`nt-number-${i}`} />
              ))}
            </Row>
            <Input label="n" value={n} onChangeText={setN} keyboardType="number-pad" testID="nt-n" />
            {nowF.error ? (
              <T variant="small" tone="danger" testID="nt-factor-error" accessibilityLiveRegion="polite">
                {nowF.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="h3" testID="nt-factors" accessibilityLiveRegion="polite">
              {f.text}
              {f.prime ? ' (prime)' : ''}
            </T>
            <T variant="small" testID="nt-divisor-count">
              {f.divisorCountLine}
            </T>
            <T variant="small" testID="nt-divisor-sum">
              {f.divisorSumLine}
            </T>
            <T variant="small" testID="nt-phi">
              {f.phiLine}
            </T>
            {f.divisors ? (
              <T variant="small" tone="muted" testID="nt-divisors">
                Divisors: {f.divisors.join(', ')}
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              φ(n), the Euler totient, counts the numbers from 1 to n that share no factor with n.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Chinese remainder theorem</T>
            <Row wrap gap={space.xs}>
              {SYSTEMS.map((s, i) => (
                <Chip key={s.label} label={s.label} selected={sys === s.text} onPress={() => setSys(s.text)} testID={`nt-system-${i}`} />
              ))}
            </Row>
            <Input label="Congruences for x" value={sys} onChangeText={setSys} autoCorrect={false} autoCapitalize="none" testID="nt-system" />
            {nowC.error ? (
              <T variant="small" tone="danger" testID="nt-crt-error" accessibilityLiveRegion="polite">
                {nowC.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="h3" testID="nt-crt" accessibilityLiveRegion="polite">
              {c.answer}
            </T>
            {c.lines.map((line) => (
              <T key={line} variant="small" testID="nt-crt-line">
                {line}
              </T>
            ))}
            <T variant="small" tone="muted" testID="nt-crt-check">
              Check: {c.checks.join('; ')}
            </T>
            <T variant="caption" tone="faint">
              Two to four congruences, written like 2 mod 3. The moduli must have no common factor in pairs.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">gcd(a, b) = gcd(b, a mod b), and gcd × lcm = a × b. Working the divisions backwards writes the gcd as a × x + b × y.</T>
            <T variant="small">For n = p^a × q^b: divisors = (a + 1)(b + 1), and φ(n) = n(1 − 1/p)(1 − 1/q).</T>
            <T variant="caption" tone="faint">Numbers up to 1,000,000,000. The divisors are listed only when there are at most 48. Bézout coefficients are not unique; these are the ones the extended algorithm gives.</T>
          </Stack>
        </Card>
        <PractiseLink topics="gcd,totient" />
      </Stack>
    </Screen>
  );
}
