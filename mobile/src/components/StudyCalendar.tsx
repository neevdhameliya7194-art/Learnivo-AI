import { ACTIVITY_LEVELS, activityGrid, type ActivityLevel } from '@learnivo/shared';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Card, Row, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { minutesLabel } from '@/utils/format';

const OPACITY: Record<ActivityLevel, number> = { 0: 1, 1: 0.3, 2: 0.5, 3: 0.75, 4: 1 };
const DAY_LETTERS = ['M', '', 'W', '', 'F', '', ''];

/** Study calendar (ADR-155): the last 12 weeks, one square per day, shaded by minutes studied. */
export function StudyCalendar({ sessions, today, timeZone }: { sessions: readonly { at: string; minutes: number }[]; today: string; timeZone?: string }) {
  const { c } = useTheme();
  const grid = useMemo(() => activityGrid(sessions, today, 12, timeZone), [sessions, today, timeZone]);
  const fill = (level: ActivityLevel) => (level === 0 ? c.cardAlt : c.accent);
  const summary = grid.activeDays
    ? `Studied on ${grid.activeDays} of the last ${grid.daysShown} days · ${minutesLabel(grid.totalMinutes)} · longest run ${grid.longestRun} day${grid.longestRun === 1 ? '' : 's'}`
    : 'No study time logged in the last 12 weeks yet. Sessions, reviews, quizzes and focus time all count.';

  return (
    <Card testID="study-calendar">
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 3 }} accessible accessibilityRole="image" accessibilityLabel={`Study calendar, last 12 weeks. ${summary}`}>
        <View style={{ gap: 3, marginRight: 2 }}>
          {DAY_LETTERS.map((l, i) => (
            <View key={i} style={{ flex: 1, minHeight: 12, justifyContent: 'center' }}>
              <T variant="caption" tone="faint" style={{ fontSize: 10, lineHeight: 12 }}>
                {l}
              </T>
            </View>
          ))}
        </View>
        {grid.weeks.map((week) => (
          <View key={week[0]!.day} style={{ flex: 1, gap: 3 }}>
            {week.map((d) => (
              <View
                key={d.day}
                testID={d.day === today ? 'study-calendar-today' : undefined}
                style={{
                  aspectRatio: 1,
                  borderRadius: 3,
                  backgroundColor: d.future ? 'transparent' : fill(d.level),
                  opacity: d.future ? 1 : OPACITY[d.level],
                  borderWidth: d.day === today ? 1.5 : d.future ? 1 : 0,
                  borderColor: d.day === today ? c.text : c.border,
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <T variant="small" tone="muted" testID="study-calendar-summary">
        {summary}
      </T>
      <Row wrap gap={space.sm}>
        {ACTIVITY_LEVELS.map((l) => (
          <Row key={l.level} gap={4}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: fill(l.level), opacity: OPACITY[l.level] }} />
            <T variant="caption" tone="faint">
              {l.label}
            </T>
          </Row>
        ))}
      </Row>
    </Card>
  );
}
