import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parsePca, pcaSig, solvePca, type PcaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; points: string; standardise: boolean }[] = [
  { label: 'Ten-point tutorial set', points: '2.5, 2.4; 0.5, 0.7; 2.2, 2.9; 1.9, 2.2; 3.1, 3.0; 2.3, 2.7; 2, 1.6; 1, 1.1; 1.5, 1.6; 1.1, 0.9', standardise: false },
  { label: 'Falling trend', points: '0, 4; 1, 3.2; 2, 2.1; 3, 0.8; 4, 0.1', standardise: false },
  { label: 'Height (cm) and mass (kg)', points: '150, 52; 158, 55; 165, 63; 172, 66; 180, 74; 188, 79', standardise: true },
  { label: 'Equal spread', points: '1, 1; -1, 1; 1, -1; -1, -1', standardise: false },
];

/** Centred (or scaled) points with both principal axes and each point's drop onto PC1, on equal axes. */
function Plot({ r, width }: { r: PcaResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 340);
  const l1 = 2 * Math.sqrt(r.lambda1);
  const l2 = 2 * Math.sqrt(r.lambda2);
  const reach = Math.max(l1, ...r.rows.map((p) => Math.max(Math.abs(p.u), Math.abs(p.v)))) * 1.18 || 1;
  const k = size / 2 / reach;
  const X = (u: number) => size / 2 + u * k;
  const Y = (v: number) => size / 2 - v * k;
  const [p1x, p1y] = r.pc1;
  const [p2x, p2y] = r.pc2;
  return (
    <Svg width={size} height={size}>
      <G>
        <Line x1={0} y1={size / 2} x2={size} y2={size / 2} stroke={c.text} strokeOpacity={0.2} />
        <Line x1={size / 2} y1={0} x2={size / 2} y2={size} stroke={c.text} strokeOpacity={0.2} />
        {r.rows.map((p, i) => (
          <Line key={`d${i}`} x1={X(p.u)} y1={Y(p.v)} x2={X(p.score1 * p1x)} y2={Y(p.score1 * p1y)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
        ))}
        <Line x1={X(-l1 * p1x)} y1={Y(-l1 * p1y)} x2={X(l1 * p1x)} y2={Y(l1 * p1y)} stroke={c.accent} strokeWidth={3} />
        <Line x1={X(-l2 * p2x)} y1={Y(-l2 * p2y)} x2={X(l2 * p2x)} y2={Y(l2 * p2y)} stroke={c.secondary} strokeWidth={3} />
        {r.rows.map((p, i) => (
          <Circle key={`f${i}`} cx={X(p.score1 * p1x)} cy={Y(p.score1 * p1y)} r={2.5} fill={c.accent} />
        ))}
        {r.rows.map((p, i) => (
          <Circle key={`p${i}`} cx={X(p.u)} cy={Y(p.v)} r={5} fill={c.warning} fillOpacity={0.55} stroke={c.text} strokeWidth={1.2} />
        ))}
        <SvgText x={X(l1 * p1x) + 4} y={Y(l1 * p1y) - 4} fontSize={12} fontWeight="bold" fill={c.text}>
          PC1
        </SvgText>
        <SvgText x={X(l2 * p2x) + 4} y={Y(l2 * p2y) + 14} fontSize={12} fontWeight="bold" fill={c.text}>
          PC2
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PcaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [points, setPoints] = useState(e0.points);
  const [standardise, setStandardise] = useState(e0.standardise);
  const [width, setWidth] = useState(320);
  const parsed = parsePca(points, standardise);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PcaResult>(() => solvePca(parsePca(e0.points, e0.standardise).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePca(parsed.values));
  const r = last;

  return (
    <Screen title="Principal component analysis" subtitle="Find the direction in which 2-D points spread the most: covariance matrix, eigenvalues, eigenvectors and projections." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && standardise === e.standardise}
                  onPress={() => {
                    setPoints(e.points);
                    setStandardise(e.standardise);
                  }}
                  testID={`pc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points as x, y separated by semicolons" value={points} onChangeText={setPoints} autoCorrect={false} multiline testID="pc-points" />
            <Row wrap gap={space.xs}>
              <Chip label="Covariance (raw units)" selected={!standardise} onPress={() => setStandardise(false)} testID="pc-scale-off" />
              <Chip label="Correlation (each axis scaled)" selected={standardise} onPress={() => setStandardise(true)} testID="pc-scale-on" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pc-angle">
              {r.tie ? 'Any direction could be called PC1 here; the lab draws the x axis.' : `PC1 is ${pcaSig(r.angle)}° above the x axis. Keeping PC1 alone turns each point into one number, its score.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.standardise ? 'Scaled points (z-scores)' : 'Points centred on their mean'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Scatter of ${r.rows.length} points with PC1 at ${pcaSig(r.angle)} degrees and each point projected onto it.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="●" label="Point" />
              <LegendItem color={c.accent} mark="━" label="PC1 (±2 standard deviations)" />
              <LegendItem color={c.secondary} mark="━" label="PC2" />
              <LegendItem color={c.textMuted} mark="┆" label="Drop onto PC1" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`pc-line-${i}`}>
                {l}
              </T>
            ))}
            <MonoTable
              label="Scores of each point"
              header={['#', 'x', 'y', 'PC1', 'PC2']}
              rows={r.rows.map((p, i) => [String(i + 1), pcaSig(p.x), pcaSig(p.y), pcaSig(p.score1), pcaSig(p.score2)])}
              testID="pc-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Centre the data first. The eigenvector of the covariance matrix with the largest eigenvalue is PC1: projecting onto it keeps more variance than any other direction, and that variance equals λ1.'}</T>
            <T variant="small">{'The eigenvalues add up to the total variance (the trace), so λ1 / (λ1 + λ2) is the share PC1 explains. PC2 is at right angles and carries the rest.'}</T>
            <T variant="small">{'When the axes are in different units (cm and kg), the raw covariance lets the larger-numbered unit dominate. Scaling each axis to unit variance (the correlation matrix) puts them on equal terms; in 2-D that always gives PC1 at 45° or 135°.'}</T>
            <T variant="caption" tone="faint">
              {'Two dimensions only, sample covariance (divide by n − 1), and an eigenvector sign chosen so its x part is positive; software may flip the signs. PCA finds straight-line structure only and is sensitive to outliers.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pca" />
      </Stack>
    </Screen>
  );
}
