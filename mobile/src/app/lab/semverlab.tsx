import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { nextSv, parseSv, showSv, solveSv, type SvResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const LIST = '1.2.0, 1.3.5, 1.4.0, 1.4.2, 1.5.0, 2.0.0-beta.1, 2.0.0, 2.1.0';
const EXAMPLES: { label: string; versions: string; ranges: [string, string, string] }[] = [
  { label: 'Two libraries agree', versions: LIST, ranges: ['^1.2.0', '~1.4.0', ''] },
  { label: 'Conflict', versions: LIST, ranges: ['^1.4.0', '^2.0.0', ''] },
  { label: 'Before 1.0', versions: '0.1.0, 0.2.0, 0.2.7, 0.3.0, 1.0.0', ranges: ['^0.2.0', '', ''] },
  { label: 'Pre-release', versions: LIST, ranges: ['^2.0.0-beta.0', '<2.1.0', ''] },
];

/** One row for each version, the highest on top; one column for each requirement. */
function Grid({ r, width }: { r: SvResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.ranges.length;
  const left = Math.min(130, width * 0.34);
  const w = (width - left - 2) / n;
  const h = 30;
  const top = 26;
  return (
    <Svg width={width} height={top + r.rows.length * h + 4}>
      {r.input.ranges.map((x, j) => (
        <SvgText key={j} x={left + j * w + w / 2} y={16} fontSize={x.text.length * 7 > w ? 10 : 12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {x.text.length > 18 ? `${x.text.slice(0, 17)}…` : x.text}
        </SvgText>
      ))}
      {r.rows.map((row, i) => {
        const y = top + i * h;
        const chosen = row.text === r.chosen;
        return (
          <G key={row.text}>
            <SvgText x={left - 10} y={y + 20} fontSize={row.text.length > 12 ? 11 : 13} fontWeight={chosen ? '700' : '400'} textAnchor="end" fill={c.text}>
              {row.text}
            </SvgText>
            {row.fits.map((ok, j) => (
              <G key={j}>
                <Rect x={left + j * w + 2} y={y + 2} width={w - 4} height={h - 4} rx={6} fill={ok ? c.accent : c.textMuted} fillOpacity={ok ? 0.24 : 0.08} stroke={ok ? c.accent : c.textMuted} strokeWidth={ok ? 1.2 : 0.6} />
                <SvgText x={left + j * w + w / 2} y={y + 20} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {ok ? '✓' : '✗'}
                </SvgText>
              </G>
            ))}
            {chosen ? <Rect x={left - 2} y={y} width={width - left} height={h} rx={8} fill="none" stroke={c.warning} strokeWidth={3} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SemanticVersioningLab() {
  const { c } = useTheme();
  const [versions, setVersions] = useState(EXAMPLES[0]!.versions);
  const [ranges, setRanges] = useState(EXAMPLES[0]!.ranges);
  const [width, setWidth] = useState(320);
  const parsed = parseSv({ versions, ranges });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveSv(parseSv(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveSv(parsed.values));
  const newest = r.rows[0]!.version;

  return (
    <Screen title="Semantic versioning" subtitle="What ^1.2.0 and ~1.2.0 allow, and which version you get." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={x.versions === versions && x.ranges.join('|') === ranges.join('|')}
                  onPress={() => {
                    setVersions(x.versions);
                    setRanges(x.ranges);
                  }}
                  testID={`sv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Published versions" value={versions} onChangeText={setVersions} autoCapitalize="none" autoCorrect={false} testID="sv-versions" />
            {ranges.map((x, i) => (
              <Input key={i} label={i ? `Requirement ${i + 1} (may stay empty)` : 'Requirement 1'} value={x} onChangeText={(v) => setRanges(ranges.map((y, j) => (j === i ? v : y)) as [string, string, string])} autoCapitalize="none" autoCorrect={false} testID={`sv-range-${i}`} />
            ))}
            <T variant="caption" tone="faint">
              Each requirement comes from your program or from a library it uses. Write ^1.2.0, ~1.2.0, 1.x, an exact version, comparisons such as {'>=1.2.0 <2.0.0'}, or two choices with ||.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="sv-grid" accessible accessibilityRole="image" accessibilityLabel={r.rows.map((row) => `${row.text} fits ${r.input.ranges.filter((_, j) => row.fits[j]).map((x) => x.text).join(', ') || 'nothing'}.`).join(' ')}>
              <Grid r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="✓" label="allowed" />
              <LegendItem color={c.textMuted} mark="✗" label="not allowed" />
              <LegendItem color={c.warning} mark="▭" label="installed" />
            </Row>
            {[...r.meaning, ...r.notes].map((n, i) => (
              <T key={i} variant="small" testID="sv-line">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`What comes after ${showSv(newest)}?`}</T>
            <T variant="small" testID="sv-next">{`You fix an error and nothing else changes: ${showSv(nextSv(newest, 'patch'))}`}</T>
            <T variant="small" testID="sv-next">{`You add something and old programs still work: ${showSv(nextSv(newest, 'minor'))}`}</T>
            <T variant="small" testID="sv-next">{`You change something that breaks old programs: ${showSv(nextSv(newest, 'major'))}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'MAJOR . MINOR . PATCH\nbreaks  adds    fixes\n^1.2.3  ≥ 1.2.3 and < 2.0.0\n~1.2.3  ≥ 1.2.3 and < 1.3.0\n^0.2.3  ≥ 0.2.3 and < 0.3.0'}
            </T>
            <T variant="small">Versions are compared number by number, so 1.10.0 is newer than 1.9.0. A pre-release such as 2.0.0-beta comes before 2.0.0.</T>
            <T variant="small">Before 1.0.0 anything may change at any time, so ^ is more careful there.</T>
            <T variant="small">The numbers are a promise of the authors, not a proof. A lock file keeps the exact versions, so that everyone in the team gets the same ones.</T>
            <T variant="caption" tone="faint">
              The lab follows the range rules of npm. Other tools write ranges in another way, and some choose the lowest version that fits. Ranges with a hyphen and build numbers after + are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="semverlab" />
      </Stack>
    </Screen>
  );
}
