import { useState } from 'react';
import { View } from 'react-native';
import { fmtHz, fmtRate, nyquist, parseHz, pcm, shannon, type CommResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'shannon' | 'nyquist' | 'pcm';
type SnrUnit = 'ratio' | 'db';
const num = (text: string) => {
  const t = text.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

function Answer({ title, out, last }: { title: (r: CommResult) => string; out: CommResult | { error: string }; last: CommResult }) {
  const r = 'error' in out ? last : out;
  return (
    <Card accent>
      <Stack gap={space.sm}>
        {'error' in out ? (
          <T variant="small" tone="danger" testID="cap-error" accessibilityLiveRegion="polite">
            {out.error} Showing the last answer that worked.
          </T>
        ) : null}
        <T variant="h3" testID="cap-answer" accessibilityLiveRegion="polite">
          {title(r)}
        </T>
        {r.steps.map((s, i) => (
          <T key={i} variant="small" testID="cap-step">
            {i + 1}. {s}
          </T>
        ))}
        {r.notes.map((n) => (
          <T key={n} variant="small" tone="muted" testID="cap-note">
            {n}
          </T>
        ))}
      </Stack>
    </Card>
  );
}

/** Keeps the last result that was not an error, so a mistake does not blank the answer. */
function useLast<R extends CommResult>(out: R | { error: string }, first: R): R {
  const [last, setLast] = useState<R>(first);
  if (!('error' in out) && (out.rate !== last.rate || out.steps.join() !== last.steps.join())) setLast(out);
  return last;
}

const ok = <R extends CommResult>(r: R | { error: string }): R => r as R;

function ShannonTab() {
  const [b, setB] = useState('3 kHz');
  const [snr, setSnr] = useState('3162');
  const [unit, setUnit] = useState<SnrUnit>('ratio');
  const hz = parseHz(b);
  const out = hz.error ? { error: hz.error } : shannon(hz.value!, num(snr), unit === 'db');
  const last = useLast(out, ok(shannon(3000, 3162, false)));
  const examples = [
    { label: 'Telephone line', b: '3 kHz', snr: '3162', unit: 'ratio' as SnrUnit },
    { label: '1 MHz, S/N 63', b: '1 MHz', snr: '63', unit: 'ratio' as SnrUnit },
    { label: '4 kHz, 30 dB', b: '4 kHz', snr: '30', unit: 'db' as SnrUnit },
  ];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((e, i) => (
              <Chip
                key={e.label}
                label={e.label}
                selected={b === e.b && snr === e.snr && unit === e.unit}
                onPress={() => {
                  setB(e.b);
                  setSnr(e.snr);
                  setUnit(e.unit);
                }}
                testID={`cap-example-${i}`}
              />
            ))}
          </Row>
          <Input label="Bandwidth B" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" testID="cap-bandwidth" />
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Signal-to-noise ratio" value={snr} onChangeText={setSnr} keyboardType="numbers-and-punctuation" testID="cap-snr" />
            </View>
          </Row>
          <Segmented<SnrUnit>
            options={[
              { value: 'ratio', label: 'Power ratio' },
              { value: 'db', label: 'Decibels (dB)' },
            ]}
            value={unit}
            onChange={setUnit}
          />
        </Stack>
      </Card>
      <Answer title={(r) => `Capacity = ${fmtRate(r.rate)}`} out={out} last={last} />
    </>
  );
}

function NyquistTab() {
  const [b, setB] = useState('3 kHz');
  const [levels, setLevels] = useState('4');
  const hz = parseHz(b);
  const out = hz.error ? { error: hz.error } : nyquist(hz.value!, num(levels));
  const last = useLast(out, ok(nyquist(3000, 4)));
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Bandwidth B" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" testID="nyq-bandwidth" />
            </View>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Signal levels L" value={levels} onChangeText={setLevels} keyboardType="number-pad" testID="nyq-levels" />
            </View>
          </Row>
          <T variant="small" tone="muted">
            For a channel with no noise. With noise, the Shannon capacity is the limit, however many levels are used.
          </T>
        </Stack>
      </Card>
      <Answer title={(r) => `Maximum bit rate = ${fmtRate(r.rate)}`} out={out} last={last} />
    </>
  );
}

function PcmTab() {
  const [f, setF] = useState('4 kHz');
  const [levels, setLevels] = useState('256');
  const hz = parseHz(f);
  const out = hz.error ? { error: hz.error } : pcm(hz.value!, num(levels));
  const last = useLast(out, ok(pcm(4000, 256)));
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            <Chip
              label="Telephone voice"
              selected={f === '4 kHz' && levels === '256'}
              onPress={() => {
                setF('4 kHz');
                setLevels('256');
              }}
              testID="pcm-example-0"
            />
            <Chip
              label="CD audio, one channel"
              selected={f === '22.05 kHz' && levels === '65536'}
              onPress={() => {
                setF('22.05 kHz');
                setLevels('65536');
              }}
              testID="pcm-example-1"
            />
          </Row>
          <Row wrap gap={space.sm}>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Highest frequency f_max" value={f} onChangeText={setF} autoCorrect={false} autoCapitalize="none" testID="pcm-fmax" />
            </View>
            <View style={{ flex: 1, minWidth: 130 }}>
              <Input label="Quantisation levels" value={levels} onChangeText={setLevels} keyboardType="number-pad" testID="pcm-levels" />
            </View>
          </Row>
        </Stack>
      </Card>
      <Answer title={(r) => `Bit rate = ${fmtRate(r.rate)}${'sampleRate' in r ? `, sampled at ${fmtHz((r as { sampleRate: number }).sampleRate)}` : ''}`} out={out} last={last} />
    </>
  );
}

export default function CapacityLab() {
  const [tab, setTab] = useState<Tab>('shannon');
  return (
    <Screen title="Channel capacity and sampling" subtitle="Shannon capacity, the Nyquist bit rate and PCM bit rate, with the working." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Shannon (noisy)" selected={tab === 'shannon'} onPress={() => setTab('shannon')} testID="cap-tab-shannon" />
          <Chip label="Nyquist (noiseless)" selected={tab === 'nyquist'} onPress={() => setTab('nyquist')} testID="cap-tab-nyquist" />
          <Chip label="PCM" selected={tab === 'pcm'} onPress={() => setTab('pcm')} testID="cap-tab-pcm" />
        </Row>
        {tab === 'shannon' ? <ShannonTab /> : tab === 'nyquist' ? <NyquistTab /> : <PcmTab />}
        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Which formula?</T>
            <T variant="small">Shannon gives the most a noisy channel can ever carry. Nyquist tells you how many levels you need to reach a bit rate on a channel of that bandwidth. Use Shannon first, then Nyquist to choose the levels.</T>
            <T variant="caption" tone="faint">
              dB = 10 log₁₀(S/N) for a power ratio. 1 kHz = 1000 Hz, and kbps and Mbps are decimal.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="capacity" />
      </Stack>
    </Screen>
  );
}
