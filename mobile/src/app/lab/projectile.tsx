import { useState } from 'react';
import { parseProjectile, showSi, solveProjectile, type ProjectileResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '20 m/s at 30°', speed: '20', angle: '30', height: '0', g: '10' },
  { label: 'Level throw from a cliff', speed: '15', angle: '0', height: '45', g: '10' },
  { label: 'Upwards from a tower', speed: '20', angle: '30', height: '15', g: '10' },
  { label: 'Best angle, g = 9.81', speed: '25', angle: '45', height: '0', g: '9.81' },
  { label: 'Straight up', speed: '30', angle: '90', height: '0', g: '10' },
] as const;

export default function ProjectileLab() {
  const [speed, setSpeed] = useState<string>(EXAMPLES[0].speed);
  const [angle, setAngle] = useState<string>(EXAMPLES[0].angle);
  const [height, setHeight] = useState<string>(EXAMPLES[0].height);
  const [g, setG] = useState<string>(EXAMPLES[0].g);
  const p = parseProjectile(speed, angle, height, g);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ProjectileResult>(() => solveProjectile({ speed: 20, angle: 30, height: 0, g: 10 }));
  if (p.input && (p.input.speed !== last.speed || p.input.angle !== last.angle || p.input.height !== last.height || p.input.g !== last.g)) setLast(solveProjectile(p.input));
  const r = last;

  return (
    <Screen title="Projectile motion" subtitle="Time of flight, greatest height, range and landing velocity for a body thrown at an angle, without air resistance." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={speed === e.speed && angle === e.angle && height === e.height && g === e.g}
                  onPress={() => {
                    setSpeed(e.speed);
                    setAngle(e.angle);
                    setHeight(e.height);
                    setG(e.g);
                  }}
                  testID={`proj-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Launch speed u (m/s)" value={speed} onChangeText={setSpeed} keyboardType="decimal-pad" testID="proj-speed" />
            <Input label="Angle above the horizontal θ (degrees)" value={angle} onChangeText={setAngle} keyboardType="numbers-and-punctuation" testID="proj-angle" />
            <Input label="Launch height h (m)" value={height} onChangeText={setHeight} keyboardType="decimal-pad" testID="proj-height" />
            <Input label="Gravity g (m/s²)" value={g} onChangeText={setG} keyboardType="decimal-pad" testID="proj-g" />
            {p.error ? (
              <T variant="small" tone="danger" testID="proj-error" accessibilityLiveRegion="polite">
                {p.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="proj-answer" accessibilityLiveRegion="polite">
              Range {showSi(r.range)} m in {showSi(r.time)} s, greatest height {showSi(r.hMax)} m
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" tone={l.id === 'best' ? 'muted' : undefined} testID={`proj-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The path</T>
            <MonoTable header={['t (s)', 'x (m)', 'y (m)']} rows={r.samples.map((s) => [showSi(s.t), showSi(s.x), showSi(s.y)])} label="Horizontal distance and height above the ground at eleven equally spaced times from launch to landing" testID="proj-table" />
            <T variant="caption" tone="muted">
              {'x = ux·t and y = h + uy·t − ½g·t². The horizontal and vertical motions are independent; only the vertical one feels gravity.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'From level ground: T = 2u sin θ/g, H = u² sin² θ/(2g) and R = u² sin 2θ/g. The range is greatest at 45°, and angles θ and 90° − θ give the same range.'}</T>
            <T variant="small">{'From a height, solve the vertical motion for the time first, then multiply by the horizontal velocity. The landing speed follows from energy: v² = u² + 2gh.'}</T>
            <T variant="caption" tone="faint">
              {'Air resistance, wind, spin and the curvature of the Earth are ignored, so real ranges are shorter and the best angle is below 45°. Use g = 9.81 m/s² unless your question says 9.8 or 10.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="projectile" />
      </Stack>
    </Screen>
  );
}
