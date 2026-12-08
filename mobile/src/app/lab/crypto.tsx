import { useState } from 'react';
import { View } from 'react-native';
import { diffieHellman, modInverse, modPow, rsa, type CryptoResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'rsa' | 'dh' | 'power' | 'inverse';
type Out = CryptoResult | { error: string };
const num = (text: string) => {
  const t = text.trim().replace(/[−–]/g, '-');
  return /^-?\d+$/.test(t) ? Number(t) : NaN;
};

/** The answer card. A mistake keeps the last answer that worked on screen. */
function Answer({ out, first }: { out: Out; first: CryptoResult }) {
  const [last, setLast] = useState<CryptoResult>(first);
  if (!('error' in out) && (out.answer !== last.answer || out.steps.join() !== last.steps.join())) setLast(out);
  const r = 'error' in out ? last : out;
  return (
    <Card accent>
      <Stack gap={space.sm}>
        {'error' in out ? (
          <T variant="small" tone="danger" testID="crypto-error" accessibilityLiveRegion="polite">
            {out.error} Showing the last answer that worked.
          </T>
        ) : null}
        <T variant="h3" testID="crypto-answer" accessibilityLiveRegion="polite">
          {r.answer}
        </T>
        {r.steps.map((s, i) => (
          <T key={i} variant="small" testID="crypto-step">
            {i + 1}. {s}
          </T>
        ))}
        {r.notes.map((n) => (
          <T key={n} variant="small" tone="muted" testID="crypto-note">
            {n}
          </T>
        ))}
      </Stack>
    </Card>
  );
}

function Fields({ fields }: { fields: { label: string; value: string; set: (v: string) => void; id: string }[] }) {
  return (
    <Row wrap gap={space.sm}>
      {fields.map((f) => (
        <View key={f.id} style={{ flex: 1, minWidth: 120 }}>
          <Input label={f.label} value={f.value} onChangeText={f.set} keyboardType="numbers-and-punctuation" testID={f.id} />
        </View>
      ))}
    </Row>
  );
}

const ok = (r: Out) => r as CryptoResult;

function RsaTab() {
  const [p, setP] = useState('61');
  const [q, setQ] = useState('53');
  const [e, setE] = useState('17');
  const [m, setM] = useState('65');
  const examples = [
    { label: 'p = 61, q = 53', v: ['61', '53', '17', '65'] },
    { label: 'p = 3, q = 11', v: ['3', '11', '7', '2'] },
    { label: 'p = 17, q = 11', v: ['17', '11', '7', '88'] },
  ];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((x, i) => (
              <Chip
                key={x.label}
                label={x.label}
                selected={[p, q, e, m].join() === x.v.join()}
                onPress={() => {
                  setP(x.v[0]!);
                  setQ(x.v[1]!);
                  setE(x.v[2]!);
                  setM(x.v[3]!);
                }}
                testID={`rsa-example-${i}`}
              />
            ))}
          </Row>
          <Fields
            fields={[
              { label: 'Prime p', value: p, set: setP, id: 'rsa-p' },
              { label: 'Prime q', value: q, set: setQ, id: 'rsa-q' },
              { label: 'Public exponent e', value: e, set: setE, id: 'rsa-e' },
              { label: 'Message M (a number)', value: m, set: setM, id: 'rsa-m' },
            ]}
          />
        </Stack>
      </Card>
      <Answer out={rsa(num(p), num(q), num(e), num(m))} first={ok(rsa(61, 53, 17, 65))} />
    </>
  );
}

function DhTab() {
  const [p, setP] = useState('23');
  const [g, setG] = useState('5');
  const [a, setA] = useState('6');
  const [b, setB] = useState('15');
  const examples = [
    { label: 'p = 23, g = 5', v: ['23', '5', '6', '15'] },
    { label: 'p = 353, g = 3', v: ['353', '3', '97', '233'] },
    { label: 'A weak g', v: ['7', '2', '3', '4'] },
  ];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((x, i) => (
              <Chip
                key={x.label}
                label={x.label}
                selected={[p, g, a, b].join() === x.v.join()}
                onPress={() => {
                  setP(x.v[0]!);
                  setG(x.v[1]!);
                  setA(x.v[2]!);
                  setB(x.v[3]!);
                }}
                testID={`dh-example-${i}`}
              />
            ))}
          </Row>
          <Fields
            fields={[
              { label: 'Prime p', value: p, set: setP, id: 'dh-p' },
              { label: 'Base g', value: g, set: setG, id: 'dh-g' },
              { label: 'Alice’s private number a', value: a, set: setA, id: 'dh-a' },
              { label: 'Bob’s private number b', value: b, set: setB, id: 'dh-b' },
            ]}
          />
        </Stack>
      </Card>
      <Answer out={diffieHellman(num(p), num(g), num(a), num(b))} first={ok(diffieHellman(23, 5, 6, 15))} />
    </>
  );
}

function PowerTab() {
  const [b, setB] = useState('7');
  const [e, setE] = useState('13');
  const [n, setN] = useState('33');
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Fields
            fields={[
              { label: 'Base', value: b, set: setB, id: 'pow-base' },
              { label: 'Exponent', value: e, set: setE, id: 'pow-exp' },
              { label: 'Modulus', value: n, set: setN, id: 'pow-mod' },
            ]}
          />
          <T variant="small" tone="muted">
            Square-and-multiply: the way RSA and Diffie–Hellman powers are worked out by hand and by computers.
          </T>
        </Stack>
      </Card>
      <Answer out={modPow(num(b), num(e), num(n))} first={ok(modPow(7, 13, 33))} />
    </>
  );
}

function InverseTab() {
  const [a, setA] = useState('17');
  const [m, setM] = useState('3120');
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Fields
            fields={[
              { label: 'Number a', value: a, set: setA, id: 'inv-a' },
              { label: 'Modulus m', value: m, set: setM, id: 'inv-m' },
            ]}
          />
          <T variant="small" tone="muted">
            The extended Euclidean algorithm: each line is a division, with the running value t that becomes the inverse.
          </T>
        </Stack>
      </Card>
      <Answer out={modInverse(num(a), num(m))} first={ok(modInverse(17, 3120))} />
    </>
  );
}

export default function CryptoLab() {
  const [tab, setTab] = useState<Tab>('rsa');
  return (
    <Screen title="RSA and Diffie–Hellman" subtitle="Public-key arithmetic with small numbers, every step shown." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="RSA" selected={tab === 'rsa'} onPress={() => setTab('rsa')} testID="crypto-tab-rsa" />
          <Chip label="Diffie–Hellman" selected={tab === 'dh'} onPress={() => setTab('dh')} testID="crypto-tab-dh" />
          <Chip label="Power mod n" selected={tab === 'power'} onPress={() => setTab('power')} testID="crypto-tab-power" />
          <Chip label="Inverse mod m" selected={tab === 'inverse'} onPress={() => setTab('inverse')} testID="crypto-tab-inverse" />
        </Row>
        {tab === 'rsa' ? <RsaTab /> : tab === 'dh' ? <DhTab /> : tab === 'power' ? <PowerTab /> : <InverseTab />}
        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">RSA: n = pq, φ = (p − 1)(q − 1), choose e with gcd(e, φ) = 1, d = e⁻¹ mod φ. Encrypt C = Mᵉ mod n, decrypt M = Cᵈ mod n. Its safety rests on factoring n being hard.</T>
            <T variant="small">Diffie–Hellman: both sides reach g^(ab) mod p without ever sending a or b. Its safety rests on the discrete logarithm being hard.</T>
            <T variant="caption" tone="faint">
              These numbers are for learning the arithmetic. Never use this screen, or numbers this small, to protect real information.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rsa" />
      </Stack>
    </Screen>
  );
}
