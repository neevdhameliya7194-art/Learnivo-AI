import { useState } from 'react';
import { parseAloha, parseCsma, showMac, solveAloha, solveCsma, type AlohaKind, type AlohaResult, type CsmaResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const LOADS = ['1000', '500', '250'] as const;
const CABLES = [
  { label: 'Classic Ethernet', mbps: '10', metres: '5120', frame: '512' },
  { label: 'Long frames', mbps: '10', metres: '2500', frame: '12000' },
  { label: 'Too fast for the cable', mbps: '100', metres: '2500', frame: '512' },
] as const;
const SPEED = '200000000';
type Tool = 'aloha' | 'csma';
const G_ROWS = [0.1, 0.25, 0.5, 1, 2, 3] as const;

export default function MacLab() {
  const [tool, setTool] = useState<Tool>('aloha');
  const [kind, setKind] = useState<AlohaKind>('pure');
  const [fps, setFps] = useState<string>(LOADS[0]);
  const [bits, setBits] = useState('200');
  const [kbps, setKbps] = useState('200');
  const [mbps, setMbps] = useState<string>(CABLES[0].mbps);
  const [metres, setMetres] = useState<string>(CABLES[0].metres);
  const [speed, setSpeed] = useState(SPEED);
  const [frame, setFrame] = useState<string>(CABLES[0].frame);

  const pa = parseAloha(fps, bits, kbps);
  // The last valid answers stay on screen while a mistake is being corrected.
  const [lastAloha, setLastAloha] = useState<AlohaResult>(() => solveAloha({ kind: 'pure', framesPerSecond: 1000, frameBits: 200, kbps: 200 }));
  const av = pa.values;
  if (av && (av.framesPerSecond !== lastAloha.framesPerSecond || av.frameBits !== lastAloha.frameBits || av.kbps !== lastAloha.kbps || kind !== lastAloha.kind)) setLastAloha(solveAloha({ ...av, kind }));
  const pc = parseCsma(mbps, metres, speed, frame);
  const [lastCsma, setLastCsma] = useState<CsmaResult>(() => solveCsma({ mbps: 10, metres: 5120, speed: 2e8, frameBits: 512 }));
  const cv = pc.values;
  if (cv && (cv.mbps !== lastCsma.mbps || cv.metres !== lastCsma.metres || cv.speed !== lastCsma.speed || cv.frameBits !== lastCsma.frameBits)) setLastCsma(solveCsma(cv));
  const a = lastAloha;
  const c = lastCsma;

  return (
    <Screen title="Medium access" subtitle="Throughput of pure and slotted ALOHA, and the minimum frame size and efficiency of CSMA/CD." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="ALOHA" selected={tool === 'aloha'} onPress={() => setTool('aloha')} testID="mac-tool-aloha" />
          <Chip label="CSMA/CD" selected={tool === 'csma'} onPress={() => setTool('csma')} testID="mac-tool-csma" />
        </Row>

        {tool === 'aloha' ? (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  <Chip label="Pure ALOHA" selected={kind === 'pure'} onPress={() => setKind('pure')} testID="mac-pure" />
                  <Chip label="Slotted ALOHA" selected={kind === 'slotted'} onPress={() => setKind('slotted')} testID="mac-slotted" />
                </Row>
                <Row wrap gap={space.xs}>
                  {LOADS.map((l) => (
                    <Chip key={l} label={`${l} frames/s`} selected={fps.trim() === l} onPress={() => setFps(l)} testID={`mac-load-${l}`} />
                  ))}
                </Row>
                <Input label="Frames per second, all stations together" value={fps} onChangeText={setFps} keyboardType="decimal-pad" testID="mac-fps" />
                <Input label="Frame size (bits)" value={bits} onChangeText={setBits} keyboardType="decimal-pad" testID="mac-bits" />
                <Input label="Channel bit rate (kbps)" value={kbps} onChangeText={setKbps} keyboardType="decimal-pad" testID="mac-kbps" />
                {pa.error ? (
                  <T variant="small" tone="danger" testID="mac-error" accessibilityLiveRegion="polite">
                    {pa.error} Showing the last answer that worked.
                  </T>
                ) : null}
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="mac-answer" accessibilityLiveRegion="polite">
                  {a.kind === 'pure' ? 'Pure' : 'Slotted'} ALOHA: throughput S = {showMac(a.s)} at G = {showMac(a.g)}
                </T>
                {a.lines.map((l) => (
                  <T key={l.id} variant="small" tone={l.id === 'max' ? 'muted' : undefined} testID={`mac-line-${l.id}`}>
                    {l.text}
                  </T>
                ))}
                <T variant="small" testID="mac-other">
                  {a.otherLine}
                </T>
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.sm}>
                <T variant="h3">Throughput against load</T>
                <MonoTable header={['G', 'Pure S', 'Slotted S']} rows={G_ROWS.map((g) => [String(g), (g * Math.exp(-2 * g)).toFixed(3), (g * Math.exp(-g)).toFixed(3)])} label="Throughput of pure and slotted ALOHA at six values of the offered load G" testID="mac-table" />
                <T variant="caption" tone="faint">
                  {'S counts successful frames per frame time, so successful frames per second = S ÷ Tfr. One well-known textbook example multiplies the frames per second by S instead; that agrees with this only when G = 1. The formulas assume a very large number of stations sending at random (a Poisson process).'}
                </T>
              </Stack>
            </Card>
          </>
        ) : (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  {CABLES.map((e, i) => (
                    <Chip
                      key={e.label}
                      label={e.label}
                      selected={mbps === e.mbps && metres === e.metres && frame === e.frame && speed === SPEED}
                      onPress={() => {
                        setMbps(e.mbps);
                        setMetres(e.metres);
                        setFrame(e.frame);
                        setSpeed(SPEED);
                      }}
                      testID={`mac-cable-${i}`}
                    />
                  ))}
                </Row>
                <Input label="Bit rate (Mbps)" value={mbps} onChangeText={setMbps} keyboardType="decimal-pad" testID="mac-mbps" />
                <Input label="Distance between the farthest stations (m)" value={metres} onChangeText={setMetres} keyboardType="decimal-pad" testID="mac-metres" />
                <Input label="Propagation speed (m/s)" value={speed} onChangeText={setSpeed} keyboardType="decimal-pad" testID="mac-speed" />
                <Input label="Frame size (bits)" value={frame} onChangeText={setFrame} keyboardType="decimal-pad" testID="mac-frame" />
                {pc.error ? (
                  <T variant="small" tone="danger" testID="mac-error" accessibilityLiveRegion="polite">
                    {pc.error} Showing the last answer that worked.
                  </T>
                ) : null}
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="mac-answer" accessibilityLiveRegion="polite">
                  Minimum frame {showMac(c.minBits)} bits, efficiency {showMac(c.efficiency * 100)}%
                </T>
                {c.lines.map((l) => (
                  <T key={l.id} variant="small" tone={l.id === 'detect' && !c.detects ? 'danger' : undefined} testID={`mac-line-${l.id}`}>
                    {l.text}
                  </T>
                ))}
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.xs}>
                <T variant="smallStrong">What to remember</T>
                <T variant="small">{'A station learns of a collision only while it is still sending. In the worst case the signal crosses the whole cable and the collision comes all the way back, which takes 2 × Tp.'}</T>
                <T variant="small">{'So a faster network or a longer cable needs a longer minimum frame. That is why faster Ethernet standards shortened the allowed cable length.'}</T>
                <T variant="caption" tone="faint">
                  {'The efficiency 1/(1 + 6.44a) is a standard estimate for a heavily loaded network; some books use 1/(1 + 5a) or 1/(1 + 5.44a). Repeater delays and the jam signal are ignored. A signal travels at about 2 × 10⁸ m/s in cable.'}
                </T>
              </Stack>
            </Card>
          </>
        )}
        <PractiseLink topics="aloha,csmacd" />
      </Stack>
    </Screen>
  );
}
