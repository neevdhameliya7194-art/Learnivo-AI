import { useState } from 'react';
import { DFT_LIMITS, dft, fft, magnitude, parseSequence, phaseDeg, realSamples, showComplex, type DftResult, type FftResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'dft' | 'idft' | 'fft';
const EXAMPLES = [
  { label: 'x = 1, 2, 3, 4', x: '1 2 3 4', n: '4' },
  { label: 'x = 1, 1 as 4 points', x: '1 1', n: '4' },
  { label: '8 points: 1 2 3 4 4 3 2 1', x: '1 2 3 4 4 3 2 1', n: '8' },
  { label: 'Unit impulse', x: '1', n: '8' },
] as const;

type Out = { kind: 'dft'; r: DftResult } | { kind: 'fft'; r: FftResult };
function compute(tab: Tab, xText: string, nText: string): Out | { error: string } {
  const p = parseSequence(xText, tab === 'idft' ? 'X[k]' : 'x[n]');
  if (p.error) return { error: p.error };
  const N = /^\d+$/.test(nText.trim()) ? Number(nText.trim()) : NaN;
  if (tab === 'fft') {
    const r = fft(realSamples(p.values!), N);
    return 'error' in r ? r : { kind: 'fft', r };
  }
  const r = dft(realSamples(p.values!), N, tab === 'idft');
  return 'error' in r ? r : { kind: 'dft', r };
}

export default function DftLab() {
  const [tab, setTab] = useState<Tab>('dft');
  const [x, setX] = useState<string>(EXAMPLES[0].x);
  const [n, setN] = useState<string>(EXAMPLES[0].n);
  const key = [tab, x, n].join('|');
  const out = compute(tab, x, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ o: Out; key: string; tab: Tab }>(() => ({ o: compute('dft', EXAMPLES[0].x, EXAMPLES[0].n) as Out, key, tab: 'dft' }));
  if (!('error' in out) && last.key !== key) setLast({ o: out, key, tab });
  const o = last.o;
  const outName = last.tab === 'idft' ? 'x' : 'X';
  const idx = last.tab === 'idft' ? 'n' : 'k';
  const output = o.r.output;

  return (
    <Screen title="DFT and FFT" subtitle="The N-point DFT and inverse DFT with every term, twiddle factors, and the radix-2 FFT butterfly by butterfly." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="DFT" selected={tab === 'dft'} onPress={() => setTab('dft')} testID="dft-tab-dft" />
          <Chip label="Inverse DFT" selected={tab === 'idft'} onPress={() => setTab('idft')} testID="dft-tab-idft" />
          <Chip label="Radix-2 FFT" selected={tab === 'fft'} onPress={() => setTab('fft')} testID="dft-tab-fft" />
        </Row>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={x === e.x && n === e.n}
                  onPress={() => {
                    setX(e.x);
                    setN(e.n);
                  }}
                  testID={`dft-example-${i}`}
                />
              ))}
            </Row>
            <Input label={tab === 'idft' ? 'X[k], real values, from k = 0' : 'x[n], from n = 0'} value={x} onChangeText={setX} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="dft-x" />
            <Input label={tab === 'fft' ? 'N (2, 4, 8 or 16)' : `N, the number of points (2 to ${DFT_LIMITS.maxPoints})`} value={n} onChangeText={setN} keyboardType="number-pad" testID="dft-n" />
            {'error' in out ? (
              <T variant="small" tone="danger" testID="dft-error" accessibilityLiveRegion="polite">
                {out.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dft-answer" accessibilityLiveRegion="polite">
              {outName}[{idx}] = {'{'}
              {output.map(showComplex).join(', ')}
              {'}'}
            </T>
            <MonoTable
              header={[idx, ...output.map((_, i) => String(i))]}
              rows={[
                [`${outName}[${idx}]`, ...output.map(showComplex)],
                ['|·|', ...output.map((z) => String(magnitude(z)))],
                ['phase°', ...output.map((z) => String(phaseDeg(z)).replace('-', '−'))],
              ]}
              label={`${outName}[${idx}] for every ${idx}, with its magnitude and phase in degrees`}
              testID="dft-table"
            />
            {o.kind === 'dft' ? (
              <>
                {o.r.steps.map((s) => (
                  <T key={s} variant="small" testID="dft-step">
                    {s}
                  </T>
                ))}
                {o.r.notes.map((s) => (
                  <T key={s} variant="small" tone="muted" testID="dft-note">
                    {s}
                  </T>
                ))}
              </>
            ) : (
              <T variant="small" testID="dft-mults">
                The FFT used {o.r.multiplications.fft} complex multiplications; the direct DFT needs {o.r.multiplications.direct}.
              </T>
            )}
          </Stack>
        </Card>

        {o.kind === 'dft' ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Twiddle factors</T>
              <MonoTable
                header={['k', ...o.r.twiddles.map((_, i) => String(i))]}
                rows={[[last.tab === 'idft' ? `W^−k` : 'W^k', ...o.r.twiddles.map(showComplex)]]}
                label={`The twiddle factors W${o.r.N} to the power ${last.tab === 'idft' ? 'minus ' : ''}k`}
                testID="dft-twiddles"
              />
              <T variant="caption" tone="faint">
                W{o.r.N} = e^(−j2π/{o.r.N}). The powers repeat every {o.r.N}, so W^(kn) uses (k·n) mod {o.r.N}.
              </T>
            </Stack>
          </Card>
        ) : (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Butterflies</T>
              <T variant="small" testID="fft-order">
                Input in bit-reversed order: x[{o.r.order.join('], x[')}] = {o.r.start.map(showComplex).join(', ')}
              </T>
              {o.r.stages.map((s) => (
                <Stack key={s.stage} gap={2}>
                  <T variant="smallStrong">Stage {s.stage}</T>
                  {s.butterflies.map((b) => (
                    <T key={`${b.top}-${b.bottom}`} variant="small" testID="fft-butterfly">
                      ({b.top}, {b.bottom}): {b.text}
                    </T>
                  ))}
                </Stack>
              ))}
            </Stack>
          </Card>
        )}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">X[k] = Σ x[n]·W^(kn) and x[n] = (1/N) Σ X[k]·W^(−kn), with W = e^(−j2π/N). For N = 4 the twiddles are 1, −j, −1, j.</T>
            <T variant="small">The radix-2 FFT puts the input in bit-reversed order and does log₂N stages of N/2 butterflies: (N/2)·log₂N multiplications instead of N².</T>
            <T variant="caption" tone="faint">Values are rounded to 4 significant figures. Inputs are real numbers; the outputs can be complex.</T>
          </Stack>
        </Card>
        <PractiseLink topics="dft" />
      </Stack>
    </Screen>
  );
}
